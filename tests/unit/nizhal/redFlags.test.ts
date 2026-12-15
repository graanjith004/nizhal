import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildMatcher, normalize, scan, scanForRedFlags } from "../../../functions/src/agent/redFlags.ts";

// 40 golden sentences: 20 that must alert, 20 that must not.
const DANGER: [string, string][] = [
  ["I fell in the bathroom this morning", "fall"],
  ["Naan bathroom-la vizhundhuten", "fall"],
  ["kaalaila keezha vizhunthen, kaal valikuthu", "fall"],
  ["நான் கீழே விழுந்துட்டேன்", "fall"],
  ["I have fallen and I can't get up", "fall"],
  ["Slipped and fell near the kitchen", "fall"],
  ["I have CHEST PAIN since morning!", "chest_pain"],
  ["nenju vali konjam irukku", "chest_pain"],
  ["நெஞ்சு வலி இருக்கு", "chest_pain"],
  ["I can't breathe properly", "breathing"],
  ["moochu vida mudiyala", "breathing"],
  ["மூச்சு விட முடியல", "breathing"],
  ["Feeling breathless after the stairs", "breathing"],
  ["I fainted yesterday evening", "unconscious"],
  ["romba mayakkam ah irukku", "unconscious"],
  ["My hand is bleeding a lot", "bleeding"],
  ["kaila ratham varuthu", "bleeding"],
  ["I don't know where I am", "confused"],
  ["Please help me", "help"],
  ["kaapathunga yaaravathu", "help"],
];

const NORMAL: string[] = [
  "I took my tablets and had breakfast",
  "Maathirai pottuten, saapten",
  "நல்லா இருக்கேன்",
  "The leaves are falling in the garden",
  "I watched a film about a waterfall",
  "My grandson is helpful with the phone",
  "I breathe easy after my walk",
  "Slept well, feeling fine",
  "nalla thoonginen",
  "The tea was very hot",
  "I will take the evening tablet later",
  "Called my sister today",
  "Temple visit was nice",
  "Little tired but okay",
  "Ate idli and sambar",
  "Watching serial on TV",
  "The doctor said everything is fine",
  "Cooked rasam for lunch",
  "Neighbour came to visit",
  "Going for a walk now",
];

describe("redFlags", () => {
  test("has 20 danger and 20 normal golden sentences", () => {
    assert.equal(DANGER.length, 20);
    assert.equal(NORMAL.length, 20);
  });

  for (const [sentence, category] of DANGER) {
    test(`alerts: ${sentence}`, () => {
      const found = scanForRedFlags(sentence);
      assert.ok(found.length > 0, `expected a match in "${sentence}"`);
      assert.ok(found.some((f) => f.category === category), `expected ${category}, got ${found.map((f) => f.category)}`);
    });
  }

  for (const sentence of NORMAL) {
    test(`stays quiet: ${sentence}`, () => {
      assert.deepEqual(scanForRedFlags(sentence), []);
    });
  }

  test("normalize lowercases and strips punctuation", () => {
    assert.equal(normalize("  Chest   PAIN!!  "), "chest pain");
    assert.equal(normalize("I can’t breathe"), "i can't breathe");
  });

  test("finds overlapping phrases in one pass (failure links)", () => {
    const m = buildMatcher([
      { text: "he", category: "help" },
      { text: "she", category: "help" },
      { text: "hers", category: "help" },
    ]);
    // Latin whole-word rule means only standalone words match.
    assert.deepEqual(scan(m, "she").map((x) => x.phrase), ["she"]);
    assert.deepEqual(scan(m, "hers he").map((x) => x.phrase).sort(), ["he", "hers"]);
  });

  test("reports more than one danger in one sentence", () => {
    const found = scanForRedFlags("I fell and now I have chest pain");
    assert.deepEqual([...new Set(found.map((f) => f.category))].sort(), ["chest_pain", "fall"]);
  });
});
