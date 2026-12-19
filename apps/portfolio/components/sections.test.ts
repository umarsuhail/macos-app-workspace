import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTIONS, activeSection, neighbor, sectionForKey, sectionFromHash } from "./sections";

test("the seven stops run in order from 0 and match the route map", () => {
  assert.deepEqual(SECTIONS.map((s) => s.id), ["home", "about", "skills", "projects", "experience", "opensource", "contact"]);
  assert.equal(SECTIONS[0].progress, 0);
  assert.ok(SECTIONS.every((s, i) => i === 0 || s.progress > SECTIONS[i - 1].progress));
});

test("activeSection is the last stop reached", () => {
  assert.equal(activeSection(0), "home");
  assert.equal(activeSection(0.15), "about");
  assert.equal(activeSection(0.56), "projects");
  assert.equal(activeSection(1), "contact");
});

test("neighbor steps and stops at the ends", () => {
  assert.equal(neighbor("home", 1), "about");
  assert.equal(neighbor("home", -1), "home");
  assert.equal(neighbor("contact", 1), "contact");
  assert.equal(neighbor("nope", 1), "home");
});

test("keys jump between sections like slides", () => {
  assert.equal(sectionForKey("ArrowDown", "about"), "skills");
  assert.equal(sectionForKey("PageUp", "about"), "home");
  assert.equal(sectionForKey("j", "home"), "about");
  assert.equal(sectionForKey("k", "skills"), "about");
  assert.equal(sectionForKey("End", "home"), "contact");
  assert.equal(sectionForKey("Home", "contact"), "home");
  assert.equal(sectionForKey("4", "home"), "projects");
  assert.equal(sectionForKey("9", "home"), null);
  assert.equal(sectionForKey("a", "home"), null);
});

test("sectionFromHash reads #projects and ignores anything else", () => {
  assert.equal(sectionFromHash("#projects"), "projects");
  assert.equal(sectionFromHash("#CONTACT"), "contact");
  assert.equal(sectionFromHash("#nothing"), null);
  assert.equal(sectionFromHash(""), null);
});
