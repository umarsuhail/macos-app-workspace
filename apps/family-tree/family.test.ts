import assert from "node:assert/strict";
import { test } from "node:test";
import { fromGedcom, toGedcom } from "./gedcom";
import { arrangeGenerations, lifespan, validateMap, type Connection, type FamilyMap, type Member } from "./model";
import { relationship } from "./relations";

const person = (id: string, extra: Partial<Member> = {}): Member => ({ id, name: id, family: "Stone", role: "", description: "", generation: 0, ...extra });
const parent = (source: string, target: string): Connection => ({ id: `${source}>${target}`, source, target, type: "parent", label: "Parent of" });
const partner = (source: string, target: string): Connection => ({ id: `${source}+${target}`, source, target, type: "partner", label: "Partner" });

// grandpa+grandma → mum, uncle; mum+dad → me, sister; uncle+aunt → cousin; cousin → cousinKid; me → kid; halfBro: dad + other
const people: Member[] = [
  person("grandpa", { gender: "male" }), person("grandma", { gender: "female" }), person("mum", { gender: "female" }), person("dad", { gender: "male", family: "Reed" }),
  person("uncle", { gender: "male" }), person("aunt", { gender: "female", family: "Vale" }), person("me"), person("sister", { gender: "female" }),
  person("cousin", { gender: "female" }), person("cousinKid", { gender: "male" }), person("kid", { gender: "female" }), person("other", { family: "Ash" }), person("halfBro", { gender: "male" }),
];
const edges: Connection[] = [
  partner("grandpa", "grandma"), parent("grandpa", "mum"), parent("grandma", "mum"), parent("grandpa", "uncle"), parent("grandma", "uncle"),
  partner("mum", "dad"), parent("mum", "me"), parent("dad", "me"), parent("mum", "sister"), parent("dad", "sister"),
  partner("uncle", "aunt"), parent("uncle", "cousin"), parent("aunt", "cousin"), parent("cousin", "cousinKid"), parent("me", "kid"),
  parent("dad", "halfBro"), parent("other", "halfBro"),
];
const map: FamilyMap = { version: 2, title: "Stones", people, edges, portraits: {} };
const label = (a: string, b: string) => relationship(map, a, b)?.label;

test("direct lines up and down, with gendered words where known", () => {
  assert.equal(label("mum", "me"), "mother");
  assert.equal(label("me", "mum"), "child");
  assert.equal(label("grandpa", "me"), "grandfather");
  assert.equal(label("grandma", "kid"), "great-grandmother");
  assert.equal(label("kid", "grandpa"), "great-granddaughter");
});

test("siblings, half-siblings, aunts, uncles, nieces and nephews", () => {
  assert.equal(label("sister", "me"), "sister");
  assert.equal(label("halfBro", "me"), "half-brother");
  assert.equal(label("uncle", "me"), "uncle");
  assert.equal(label("me", "uncle"), "niece or nephew");
  assert.equal(label("uncle", "kid"), "great-uncle");
});

test("cousins by degree and removal", () => {
  assert.equal(label("cousin", "me"), "first cousin");
  assert.equal(label("cousinKid", "me"), "first cousin once removed");
  assert.equal(label("kid", "cousin"), "first cousin once removed");
  assert.equal(label("cousinKid", "kid"), "second cousin");
});

test("partners and in-laws", () => {
  assert.equal(label("dad", "mum"), "partner");
  assert.equal(label("aunt", "me"), "aunt by marriage");
  assert.equal(label("grandpa", "dad"), "father-in-law");
  assert.equal(label("dad", "grandma"), "son-in-law");
  assert.equal(label("dad", "uncle"), "brother-in-law");
});

test("the result shows how they connect and through whom", () => {
  const result = relationship(map, "cousinKid", "me")!;
  assert.deepEqual(result.common, ["grandpa", "grandma"]);
  assert.deepEqual(result.path, ["cousinKid", "cousin", "uncle", "grandpa", "mum", "me"]);
  assert.equal(relationship(map, "me", "other"), null);
  assert.equal(relationship(map, "me", "me")?.label, "the same person");
});

test("a sibling connection without parents still counts", () => {
  const plain: FamilyMap = { ...map, people: [person("a"), person("b")], edges: [{ id: "s", source: "a", target: "b", type: "sibling", label: "Sibling" }] };
  assert.equal(relationship(plain, "a", "b")?.label, "sibling");
});

test("generations are arranged from parent links, with partners on the same row", () => {
  const arranged = arrangeGenerations(people.map(p => ({ ...p, generation: 5 })), edges);
  const gen = (id: string) => arranged.find(p => p.id === id)!.generation;
  assert.deepEqual(["grandpa", "grandma", "mum", "dad", "uncle", "aunt", "me", "cousin", "cousinKid", "kid", "other"].map(gen), [0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 1]);
});

test("life details are optional, checked, and shown as a lifespan", () => {
  const saved = validateMap({ ...map, people: [person("a", { born: "12 MAR 1932", bornPlace: "Leeds", died: "ABT 2008", gender: "female" })], edges: [] });
  assert.equal(saved.people[0].bornPlace, "Leeds");
  assert.throws(() => validateMap({ ...map, people: [{ ...person("a"), gender: "robot" }], edges: [] }));
  assert.equal(lifespan(person("a", { born: "12 MAR 1932", died: "ABT 2008" })), "1932–2008");
  assert.equal(lifespan(person("a", { born: "1990" })), "b. 1990");
  assert.equal(lifespan(person("a", { died: "2001" })), "d. 2001");
  assert.equal(lifespan(person("a")), "");
});

const GEDCOM = `0 HEAD
1 GEDC
2 VERS 5.5.1
1 CHAR UTF-8
0 @I1@ INDI
1 NAME John /Stone/
1 SEX M
1 BIRT
2 DATE 4 JUL 1930
2 PLAC York, England
1 DEAT
2 DATE 1999
0 @I2@ INDI
1 NAME Mary Ann /Reed/
1 SEX F
1 NOTE Kept the farm
2 CONT going for forty years.
0 @I3@ INDI
1 NAME Tom /Stone/
1 SEX M
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I3@
0 TRLR`;

test("GEDCOM people, families, dates, places and notes come in", () => {
  const imported = fromGedcom(GEDCOM, "Stones");
  assert.deepEqual(imported.people.map(p => [p.name, p.family, p.gender, p.generation]), [["John Stone", "Stone", "male", 0], ["Mary Ann Reed", "Reed", "female", 0], ["Tom Stone", "Stone", "male", 1]]);
  const john = imported.people[0];
  assert.deepEqual([john.born, john.bornPlace, john.died], ["4 JUL 1930", "York, England", "1999"]);
  assert.equal(imported.people[1].description, "Kept the farm\ngoing for forty years.");
  const names = (id: string) => imported.people.find(p => p.id === id)!.name;
  assert.deepEqual(imported.edges.map(e => `${names(e.source)} ${e.type} ${names(e.target)}`).sort(), ["John Stone parent Tom Stone", "John Stone partner Mary Ann Reed", "Mary Ann Reed parent Tom Stone"]);
  assert.doesNotThrow(() => validateMap(imported));
});

test("a map written as GEDCOM reads back the same", () => {
  const text = toGedcom(map);
  assert.match(text, /^0 HEAD\n/);
  assert.match(text, /0 TRLR\n?$/);
  const back = fromGedcom(text, "Stones");
  assert.equal(back.people.length, people.length);
  const pairs = (m: FamilyMap) => m.edges.filter(e => e.type !== "custom").map(e => {
    const a = m.people.find(p => p.id === e.source)!.name, b = m.people.find(p => p.id === e.target)!.name;
    return e.type === "partner" ? `${[a, b].sort().join(" + ")}` : `${a} > ${b}`;
  }).sort();
  assert.deepEqual(pairs(back), pairs(map));
  assert.equal(back.people.find(p => p.name === "dad")!.family, "Reed");
});

test("a broken GEDCOM is turned down", () => {
  assert.throws(() => fromGedcom("hello", "x"), /GEDCOM/);
  assert.throws(() => fromGedcom("0 HEAD\n0 TRLR", "x"), /no people/);
});
