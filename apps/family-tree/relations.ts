// Works out how one person is related to another from the map's parent and partner
// connections: "first cousin once removed", "half-sister", "father-in-law" and so on.
import type { Connection, FamilyMap, Gender, Member } from "./model";

export type Relationship = { label: string; common: string[]; path: string[] };

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const TIMES = ["once", "twice", "three times", "four times", "five times", "six times", "seven times", "eight times", "nine times"];
const word = (gender: Gender | undefined, female: string, male: string, neutral: string) => (gender === "female" ? female : gender === "male" ? male : neutral);
const greats = (count: number) => "great-".repeat(Math.max(0, count));

type Graph = { parents: Map<string, string[]>; partners: Map<string, string[]>; siblings: Map<string, string[]>; person: Map<string, Member> };

function graphOf(map: FamilyMap): Graph {
  const parents = new Map<string, string[]>(), partners = new Map<string, string[]>(), siblings = new Map<string, string[]>();
  const add = (into: Map<string, string[]>, key: string, value: string) => into.set(key, [...(into.get(key) ?? []), value]);
  for (const e of map.edges as Connection[]) {
    if (e.type === "parent") add(parents, e.target, e.source);
    if (e.type === "partner") { add(partners, e.source, e.target); add(partners, e.target, e.source); }
    if (e.type === "sibling") { add(siblings, e.source, e.target); add(siblings, e.target, e.source); }
  }
  return { parents, partners, siblings, person: new Map(map.people.map(p => [p.id, p])) };
}

// Every ancestor with how many generations up it is, and the child it was reached from.
function ancestors(graph: Graph, start: string) {
  const depth = new Map([[start, 0]]), via = new Map<string, string>();
  const queue = [start];
  while (queue.length) {
    const id = queue.shift()!;
    for (const parent of graph.parents.get(id) ?? []) {
      if (depth.has(parent)) continue;
      depth.set(parent, depth.get(id)! + 1);
      via.set(parent, id);
      queue.push(parent);
    }
  }
  return { depth, via };
}

function bloodLabel(graph: Graph, a: string, b: string, up: number, down: number) {
  const gender = graph.person.get(a)?.gender;
  if (up === 0 && down === 0) return "the same person";
  if (up === 0) {
    const base = word(gender, "mother", "father", "parent");
    return down === 1 ? base : `${greats(down - 2)}grand${base}`;
  }
  if (down === 0) {
    const base = word(gender, "daughter", "son", "child");
    return up === 1 ? base : `${greats(up - 2)}grand${base}`;
  }
  if (up === 1 && down === 1) {
    const shared = (graph.parents.get(a) ?? []).filter(id => (graph.parents.get(b) ?? []).includes(id)).length;
    const full = Math.max((graph.parents.get(a) ?? []).length, (graph.parents.get(b) ?? []).length);
    return `${shared < full ? "half-" : ""}${word(gender, "sister", "brother", "sibling")}`;
  }
  if (up === 1) return `${greats(down - 2)}${word(gender, "aunt", "uncle", "aunt or uncle")}`;
  if (down === 1) return `${greats(up - 2)}${word(gender, "niece", "nephew", "niece or nephew")}`;
  const degree = Math.min(up, down) - 1, removed = Math.abs(up - down);
  return `${ORDINALS[degree - 1] ?? `${degree}th`} cousin${removed ? ` ${TIMES[removed - 1] ?? `${removed} times`} removed` : ""}`;
}

function blood(graph: Graph, map: FamilyMap, a: string, b: string): Relationship | null {
  const fromA = ancestors(graph, a), fromB = ancestors(graph, b);
  let best = Infinity;
  for (const [id, up] of fromA.depth) { const down = fromB.depth.get(id); if (down !== undefined) best = Math.min(best, up + down); }
  if (best === Infinity) {
    // A sibling connection between people whose parents aren't on the map.
    if ((graph.siblings.get(a) ?? []).includes(b)) return { label: word(graph.person.get(a)?.gender, "sister", "brother", "sibling"), common: [], path: [a, b] };
    return null;
  }
  const order = map.people.map(p => p.id);
  const common = [...fromA.depth.keys()].filter(id => fromB.depth.has(id) && fromA.depth.get(id)! + fromB.depth.get(id)! === best).sort((x, y) => order.indexOf(x) - order.indexOf(y));
  const top = common[0], up = fromA.depth.get(top)!, down = fromB.depth.get(top)!;
  const climb = [top]; while (climb.at(-1) !== a) climb.push(fromA.via.get(climb.at(-1)!)!);
  const descend = [top]; while (descend.at(-1) !== b) descend.push(fromB.via.get(descend.at(-1)!)!);
  return { label: bloodLabel(graph, a, b, up, down), common: up === 0 || down === 0 ? [] : common, path: [...climb.reverse(), ...descend.slice(1)] };
}

/** What `a` is to `b`, or null when the map shows no link between them. */
export function relationship(map: FamilyMap, a: string, b: string): Relationship | null {
  const graph = graphOf(map);
  if (!graph.person.has(a) || !graph.person.has(b)) return null;
  const direct = blood(graph, map, a, b);
  if (direct) return direct;
  const gender = graph.person.get(a)?.gender;
  if ((graph.partners.get(a) ?? []).includes(b)) return { label: "partner", common: [], path: [a, b] };
  // Through a's partner: how the partner relates to b.
  for (const p of graph.partners.get(a) ?? []) {
    const via = blood(graph, map, p, b);
    if (!via) continue;
    const kind = via.label.replace(/^(half-|great-)+/, "");
    if (["daughter", "son", "child"].includes(kind) && !via.label.includes("grand")) return { label: `${word(gender, "daughter", "son", "child")}-in-law`, common: [], path: [a, ...via.path] };
    if (["sister", "brother", "sibling"].includes(kind)) return { label: `${word(gender, "sister", "brother", "sibling")}-in-law`, common: [], path: [a, ...via.path] };
    if (["mother", "father", "parent"].includes(kind) && !via.label.includes("grand")) return { label: `step${word(gender, "mother", "father", "parent")}`, common: [], path: [a, ...via.path] };
    if (/aunt|uncle/.test(kind)) return { label: `${via.label.replace(/aunt or uncle|aunt|uncle/, word(gender, "aunt", "uncle", "aunt or uncle"))} by marriage`, common: [], path: [a, ...via.path] };
  }
  // Through b's partner: how a relates to that partner.
  for (const q of graph.partners.get(b) ?? []) {
    const via = blood(graph, map, a, q);
    if (!via) continue;
    if (/^(mother|father|parent)$/.test(via.label)) return { label: `${via.label}-in-law`, common: [], path: [...via.path, b] };
    if (/^(half-)?(sister|brother|sibling)$/.test(via.label)) return { label: `${via.label.replace("half-", "")}-in-law`, common: [], path: [...via.path, b] };
    if (/^(daughter|son|child)$/.test(via.label)) return { label: `step${via.label}`, common: [], path: [...via.path, b] };
  }
  return null;
}
