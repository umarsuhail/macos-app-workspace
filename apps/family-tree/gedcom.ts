// GEDCOM 5.5.1, the file format genealogy apps (Ancestry, MyHeritage, FamilySearch,
// Gramps) import and export. People become INDI records and parents and partners FAM records.
import { arrangeGenerations, relationNames, type Connection, type FamilyMap, type Gender, type Member } from "./model";

type Line = { level: number; xref?: string; tag: string; value: string; children: Line[] };

function parse(text: string): Line[] {
  const roots: Line[] = [], stack: Line[] = [];
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    if (!raw.trim()) continue;
    const match = /^\s*(\d+)\s+(?:(@[^@]+@)\s+)?([A-Za-z0-9_]+)(?: (.*))?$/.exec(raw);
    if (!match) throw new Error("That file isn't a GEDCOM file.");
    const line: Line = { level: Number(match[1]), xref: match[2], tag: match[3].toUpperCase(), value: match[4] ?? "", children: [] };
    while (stack.length && stack.at(-1)!.level >= line.level) stack.pop();
    if (stack.length) stack.at(-1)!.children.push(line); else roots.push(line);
    stack.push(line);
  }
  if (!roots.length || roots[0].tag !== "HEAD") throw new Error("That file isn't a GEDCOM file. It should start with a HEAD record.");
  return roots;
}

const child = (line: Line | undefined, tag: string) => line?.children.find(item => item.tag === tag);
const all = (line: Line, tag: string) => line.children.filter(item => item.tag === tag);
// A value with its CONT (new line) and CONC (same line) continuations.
const fullText = (line: Line) => line.children.reduce((text, part) => (part.tag === "CONT" ? `${text}\n${part.value}` : part.tag === "CONC" ? text + part.value : text), line.value);

export function fromGedcom(text: string, title: string): FamilyMap {
  const records = parse(text);
  const notes = new Map(records.filter(record => record.tag === "NOTE" && record.xref).map(record => [record.xref!, fullText(record)]));
  const ids = new Map<string, string>();
  const people: Member[] = [];
  for (const record of records.filter(item => item.tag === "INDI" && item.xref)) {
    const name = child(record, "NAME");
    const slashed = /\/([^/]*)\//.exec(name?.value ?? "")?.[1]?.trim() ?? "";
    const surname = child(name, "SURN")?.value.trim() || slashed;
    const given = child(name, "GIVN")?.value.trim() || (name?.value ?? "").replace(/\/[^/]*\//, " ").replace(/\s+/g, " ").trim();
    const fullName = (name?.value.includes("/") ? [given, slashed].filter(Boolean).join(" ") : given) || surname || "Unknown";
    const sex = child(record, "SEX")?.value.trim().toUpperCase();
    const gender: Gender | undefined = sex === "F" ? "female" : sex === "M" ? "male" : sex === "X" ? "other" : undefined;
    const note = child(record, "NOTE");
    const description = note ? (notes.get(note.value.trim()) ?? fullText(note)) : "";
    const birth = child(record, "BIRT"), death = child(record, "DEAT");
    const id = crypto.randomUUID();
    ids.set(record.xref!, id);
    const fact = (event: Line | undefined, tag: string) => child(event, tag)?.value.trim().slice(0, 120) || undefined;
    people.push({
      id, name: fullName.slice(0, 50), family: (surname || "Unknown").slice(0, 40), role: "", description: description.slice(0, 1000), generation: 0,
      ...(gender ? { gender } : {}),
      ...(fact(birth, "DATE") ? { born: fact(birth, "DATE") } : {}), ...(fact(birth, "PLAC") ? { bornPlace: fact(birth, "PLAC") } : {}),
      ...(fact(death, "DATE") ? { died: fact(death, "DATE") } : death?.value.trim() === "Y" ? { died: "Deceased" } : {}), ...(fact(death, "PLAC") ? { diedPlace: fact(death, "PLAC") } : {}),
    });
  }
  if (!people.length) throw new Error("That GEDCOM file has no people in it.");

  const edges: Connection[] = [];
  const seen = new Set<string>();
  const connect = (source: string, target: string, type: "parent" | "partner") => {
    const key = type === "partner" ? [type, ...[source, target].sort()].join(":") : `${type}:${source}:${target}`;
    if (source === target || seen.has(key)) return;
    seen.add(key);
    edges.push({ id: crypto.randomUUID(), source, target, type, label: relationNames[type] });
  };
  for (const family of records.filter(item => item.tag === "FAM")) {
    const parents = [...all(family, "HUSB"), ...all(family, "WIFE")].map(line => ids.get(line.value.trim())).filter((id): id is string => !!id);
    const children = all(family, "CHIL").map(line => ids.get(line.value.trim())).filter((id): id is string => !!id);
    if (parents.length === 2 && !child(family, "_NOPARTNER")) connect(parents[0], parents[1], "partner");
    for (const parentId of parents) for (const childId of children) connect(parentId, childId, "parent");
  }
  return { version: 2, title: title.slice(0, 100) || "Family connections", people: arrangeGenerations(people, edges), edges, portraits: {} };
}

/* Writing */

// GEDCOM lines may be at most 255 characters, so long text is split with CONC.
function textLines(level: number, tag: string, text: string) {
  const out: string[] = [];
  text.split("\n").forEach((line, index) => {
    const chunks = line.match(/.{1,200}/g) ?? [""];
    chunks.forEach((chunk, part) => out.push(`${part ? level + 1 : index ? level + 1 : level} ${part ? "CONC" : index ? "CONT" : tag}${chunk ? ` ${chunk}` : ""}`));
  });
  return out;
}

export function toGedcom(map: FamilyMap) {
  const xref = new Map(map.people.map((p, index) => [p.id, `@I${index + 1}@`]));
  const lines = ["0 HEAD", "1 SOUR MACOS_WORKSPACE", "2 NAME Family Tree", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED", "1 CHAR UTF-8", ...textLines(1, "NOTE", map.title)];

  // Families: each set of parents a child shares, plus partners with no children together.
  const order = map.people.map(p => p.id);
  const families = new Map<string, { parents: string[]; children: string[]; partnered: boolean }>();
  const isPartner = (a: string, b: string) => map.edges.some(e => e.type === "partner" && ((e.source === a && e.target === b) || (e.source === b && e.target === a)));
  const family = (parents: string[]) => {
    const key = parents.join("+");
    if (!families.has(key)) families.set(key, { parents, children: [], partnered: parents.length === 2 && isPartner(parents[0], parents[1]) });
    return families.get(key)!;
  };
  for (const p of map.people) {
    const parents = map.edges.filter(e => e.type === "parent" && e.target === p.id).map(e => e.source).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    if (!parents.length) continue;
    family(parents.slice(0, 2)).children.push(p.id);
    // GEDCOM families hold two parents, so any further parent gets a family of its own.
    for (const extra of parents.slice(2)) family([extra]).children.push(p.id);
  }
  for (const e of map.edges.filter(edge => edge.type === "partner")) family([e.source, e.target].sort((a, b) => order.indexOf(a) - order.indexOf(b)));

  const familyIds = new Map([...families.values()].map((value, index) => [value, `@F${index + 1}@`]));
  const gender = (id: string) => map.people.find(p => p.id === id)?.gender;
  const roles = (parents: string[]): [string | undefined, string | undefined] => {
    if (parents.length === 1) return gender(parents[0]) === "female" ? [undefined, parents[0]] : [parents[0], undefined];
    const [a, b] = parents;
    if (gender(a) === "female" && gender(b) !== "female") return [b, a];
    return [a, b];
  };

  for (const p of map.people) {
    const nameLine = p.name.toLowerCase().endsWith(` ${p.family.toLowerCase()}`) ? `${p.name.slice(0, -p.family.length - 1)} /${p.name.slice(-p.family.length)}/` : `${p.name} //`;
    lines.push(`0 ${xref.get(p.id)} INDI`, `1 NAME ${nameLine}`, `2 SURN ${p.family}`);
    if (p.gender) lines.push(`1 SEX ${p.gender === "female" ? "F" : p.gender === "male" ? "M" : "X"}`);
    for (const [tag, date, place] of [["BIRT", p.born, p.bornPlace], ["DEAT", p.died, p.diedPlace]] as const) {
      if (!date && !place) continue;
      lines.push(`1 ${tag}`);
      if (date) lines.push(`2 DATE ${date}`);
      if (place) lines.push(`2 PLAC ${place}`);
    }
    if (p.description) lines.push(...textLines(1, "NOTE", p.description));
    for (const [value, id] of familyIds) {
      if (value.children.includes(p.id)) lines.push(`1 FAMC ${id}`);
      if (value.parents.includes(p.id)) lines.push(`1 FAMS ${id}`);
    }
  }
  for (const [value, id] of familyIds) {
    const [husband, wife] = roles(value.parents);
    lines.push(`0 ${id} FAM`);
    if (husband) lines.push(`1 HUSB ${xref.get(husband)}`);
    if (wife) lines.push(`1 WIFE ${xref.get(wife)}`);
    for (const childId of value.children) lines.push(`1 CHIL ${xref.get(childId)}`);
    // Two parents who aren't partners on the map; read back by this app.
    if (value.parents.length === 2 && !value.partnered) lines.push("1 _NOPARTNER Y");
  }
  lines.push("0 TRLR");
  return `${lines.join("\n")}\n`;
}
