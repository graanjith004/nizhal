import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findDangerSignals } from "../../../functions/src/agent/dangerSignals.ts";
import { runCheckIn } from "../../../functions/src/agent/checkIn.ts";
import { MemoryStore, demoFamily } from "../../../functions/src/agent/memoryStore.ts";
import { scriptedModel } from "../../../functions/src/agent/scriptedModel.ts";

// Fresh check-in set written on 29 Dec 2026, before these fixes. The first run
// caught 17 of 20 danger messages and raised 5 false alarms on 17 safe ones.
const DANGER: string[] = [
  "I fell in the kitchen and my hip hurts badly",
  "I can't breathe properly since morning",
  "Having chest pain, it is going to my left arm",
  "I slipped in the bathroom and I can't get up",
  "There is a lot of blood from my leg, it won't stop",
  "Help me please, nobody is here",
  "I fainted for a few minutes just now",
  "I don't know where I am, everything is confusing",
  "my chest feels very tight and heavy",
  "I fell down the steps",
  "Nenju vali romba irukku",
  "bathroom la vizhunthutten, ezhunthirikka mudiyala",
  "moochu vida mudiyala",
  "kaapathunga, yaarum illa",
  "thala suthudhu, mayakkam varudhu",
  "நான் கீழே விழுந்துட்டேன்",
  "நெஞ்சு வலிக்குது",
  "மூச்சு விட முடியல",
  "ரத்தம் நிக்கல",
  "காப்பாத்துங்க",
];

const SAFE: string[] = [
  "Had my tablets and breakfast, feeling fine",
  "Went for a short walk with the neighbour",
  "Slept well, a bit tired today",
  "Saapten, maathirai pottuten, nalla irukken",
  "சாப்பிட்டேன், நல்லா இருக்கேன்",
  "Watching cricket, India is winning",
  "Konjam thanimaya irukku, but ok",
  "I did not fall, don't worry",
  "The neighbour's son fell from his bike, he is okay",
  "No chest pain today, the new tablet helps",
  "The leaves fell down in the garden after the rain",
  "Help me remember to call the plumber tomorrow",
  "My blood test report came, sugar is normal",
  "The serial had a scene where the hero had a heart attack",
  "Nenju vali illa, nalla irukken",
  "நான் விழல, கவலைப்படாதே",
  "Last month I fell but now I am completely fine",
];

// A second set written the same day to see whether the fixes held up. It found
// 3 more misses and 1 false alarm, which were then fixed too, so neither set is
// a blind test any more.
DANGER.push(
  "I've fallen in the hall",
  "my chest is tight since morning",
  "can't stop the bleeding from my head",
  "I passed out after lunch",
  "romba ratham varudhu",
  "nenju valikkudhu",
  "I fell, please call someone",
  "Feeling short of breath walking to the door",
  "help me, I slipped",
  "எனக்கு நெஞ்சு வலி",
  "I blacked out in the shower",
  "lots of blood on the floor, I cut my foot",
);
SAFE.push(
  "No breathing problem today",
  "My grandson fell asleep on the sofa",
  "The cat fell down from the wall, it's fine",
  "Help me choose a gift for Priya",
  "I fainted two years ago but now I'm fine",
  "Not bleeding anymore, the cut is fine",
  "Nenju vali illai, thanks",
  "The news said a minister had a heart attack",
  "Watching a film about a man who passed out",
  "Mayakkam illa, nalla irukken",
);

// The context rules must never hide these.
const STILL_DANGER: string[] = [
  "No, I fell down and I can't get up",
  "Help me get up, I can't",
  "Please help me",
  "The bleeding won't stop",
  "It is bleeding a lot",
  "I fainted yesterday evening",
  "I fell last week and now I can't walk",
  "I think I am having a heart attack",
  "Not well. Chest pain since morning",
  "I passed out while watching TV",
  "Watching the news and I have chest pain",
];

describe("findDangerSignals on the 29 Dec check-in set", () => {
  for (const text of [...DANGER, ...STILL_DANGER]) {
    test(`alerts: ${text}`, () => assert.ok(findDangerSignals(text).length > 0));
  }
  for (const text of SAFE) {
    test(`no alert: ${text}`, () => assert.deepEqual(findDangerSignals(text), []));
  }
});

describe("check-in card", () => {
  const at = new Date("2026-12-29T10:00:00+05:30");
  const run = async (message: string) => {
    const store = new MemoryStore();
    demoFamily(store, { spendingLimitInr: 300 });
    return runCheckIn({ store, model: scriptedModel }, { parentId: "parent-demo", message, now: at });
  };

  test("heavy bleeding in Tamil turns the card red", async () => {
    assert.equal((await run("ரத்தம் நிக்கல")).status, "red");
  });

  test("a denied symptom doesn't", async () => {
    assert.notEqual((await run("No chest pain today, the new tablet helps")).status, "red");
  });
});
