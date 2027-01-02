/** The search box: what it offers while a visitor types, and where Enter goes. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { suggest } from "../src/lib/suggest.ts";

const chapter = (exam, subject, name, topic = name.toLowerCase()) => ({ exam, subject, name, topic, href: `/${exam}/${name}` });
const DATA = {
  words: ["benzene", "electron", "bengal", "electric field", "benzene ring", "moment of inertia"],
  chapters: [
    chapter("main", "physics", "Electrostatics"),
    chapter("main", "physics", "Work, power and energy"),
    chapter("main", "mathematics", "Three dimensional geometry"),
    chapter("neet", "physics", "Electric charges and fields", "electrostatics"),
    chapter("neet", "botany", "Cell cycle and cell division"),
  ],
  papers: [
    { exam: "main", name: "JEE Main 2024", href: "/years/2024" },
    { exam: "neet", name: "NEET 2024", href: "/neet/neet-2024" },
  ],
};
const goes = (text, exam) => suggest(DATA, text, exam).enter;

test("the beginning of a word offers the whole word", () => {
  assert.deepEqual(suggest(DATA, "ben").words, ["benzene", "bengal", "benzene ring"]);
  assert.deepEqual(suggest(DATA, "Inertia").words, ["moment of inertia"]);
  assert.deepEqual(suggest(DATA, "b").words, []);
  assert.deepEqual(suggest(DATA, "  ").words, []);
});

test("a chapter is offered once, with every exam that has it", () => {
  const [first, ...more] = suggest(DATA, "elec").chapters;
  assert.deepEqual(first.places.map((p) => p.exam), ["main", "neet"]);
  assert.equal(more.length, 0);
});

test("the name of a chapter opens it", () => {
  assert.equal(goes("electrostatics"), "/main/Electrostatics");
  assert.equal(goes("Electrostatic"), "/main/Electrostatics");
  assert.equal(goes("neet electrostatics"), "/neet/Electric charges and fields");
  assert.equal(goes("electrostatics chapter", "neet"), "/neet/Electric charges and fields");
  assert.equal(goes("work power energy"), "/main/Work, power and energy");
  assert.equal(goes("cell cycle"), null);
  assert.equal(goes("energy"), null);
  assert.equal(goes("neet cell cycle"), "/neet/Cell cycle and cell division");
  assert.equal(goes("benzene"), null);
});

test("a year offers its papers", () => {
  assert.deepEqual(suggest(DATA, "2024").papers.length, 2);
  assert.deepEqual(suggest(DATA, "neet 2024").papers.map((p) => p.href), ["/neet/neet-2024"]);
  assert.equal(goes("neet 2024"), "/neet/neet-2024");
  assert.equal(goes("2024"), null);
  assert.equal(goes("neet"), null);
});
