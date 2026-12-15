// Scripted replies: used when no Claude API key is set, when the model call
// fails or times out, or when the circuit breaker is open. Simple keyword
// rules in English and romanized Tamil. It is deliberately cautious: anything
// it doesn't recognise is left as null ("not said"), never as yes.

import type { CheckInModel, ModelReply } from "./ports.ts";
import { normalize } from "./redFlags.ts";

const has = (text: string, words: string[]) => words.some((w) => new RegExp(`(^|\\s)${w}`).test(text));

const MED_YES = ["took my tablet", "took the tablet", "took my medicine", "took my tablets", "took tablets", "tablet pottuten", "maathirai pottuten", "mathirai pottuten", "maathirai saapten", "tablet saapten", "மாத்திரை போட்டேன்"];
const MED_NO = ["forgot my tablet", "forgot the tablet", "forgot my medicine", "didn't take", "did not take", "not taken", "maathirai podala", "mathirai podala", "tablet podala", "maranthuten", "மாத்திரை போடல"];
const MED_LATER = ["take it later", "will take later", "apram podren", "aprom podren", "later podren"];
const ATE_YES = ["had breakfast", "had lunch", "had dinner", "ate ", "i ate", "saapten", "sapten", "saaptachu", "சாப்பிட்டேன்"];
const ATE_NO = ["didn't eat", "did not eat", "skipped lunch", "skipped breakfast", "skipped dinner", "not hungry", "saapidala", "sapidala", "pasikala", "சாப்பிடல"];
const SLEPT_YES = ["slept well", "good sleep", "nalla thoonginen", "nalla thoongunen", "நல்லா தூங்கினேன்"];
const SLEPT_NO = ["couldn't sleep", "could not sleep", "didn't sleep", "no sleep", "thookam varala", "thoongala", "தூக்கம் வரல"];
const PAIN = ["pain", "vali", "வலி", "aching", "hurts"];
const MOOD_GOOD = ["happy", "fine", "good", "nalla irukken", "nallaa irukken", "santhosham", "நல்லா இருக்கேன்"];
const MOOD_LOW = ["sad", "lonely", "bored", "tired", "kashtama", "thanimaya", "sorvaa", "கஷ்டமா"];
const BUSY = ["call later", "call me later", "busy now", "apram pesalam", "aprom pesalam"];

export function scriptedReply(message: string): ModelReply {
  const t = ` ${normalize(message)} `;
  const tookMedicine = has(t, MED_NO) ? false : has(t, MED_YES) ? true : null;
  const ate = has(t, ATE_NO) ? false : has(t, ATE_YES) ? true : null;
  const slept = has(t, SLEPT_NO) ? false : has(t, SLEPT_YES) ? true : null;
  const pain = has(t, PAIN) ? 5 : null;
  const mood = has(t, MOOD_LOW) ? "low" : has(t, MOOD_GOOD) ? "good" : "unknown";

  const bits: string[] = [];
  if (tookMedicine === true) bits.push("took the medicines");
  if (tookMedicine === false) bits.push("missed the medicines");
  if (ate === true) bits.push("ate");
  if (ate === false) bits.push("did not eat");
  if (pain !== null) bits.push("mentioned some pain");
  const note = bits.length ? `Said they ${bits.join(", ")}.` : "Checked in.";

  const calls: ModelReply["calls"] = [{ name: "logCheckIn", input: { tookMedicine, ate, slept, pain, mood, note } }];
  let say = "Thank you. I will check in again later.";

  if (has(t, MED_LATER)) {
    calls.push({ name: "remindMedicine", input: { medicine: "your tablets", inMinutes: 60 } });
    say = "Okay, I will remind you in an hour.";
  } else if (has(t, BUSY)) {
    calls.push({ name: "scheduleCallback", input: { inMinutes: 60, reason: "Parent was busy" } });
    say = "No problem, I will call again in an hour.";
  } else if (tookMedicine === false || ate === false || mood === "low" || pain !== null) {
    calls.push({ name: "escalateToFamily", input: { reason: note, severity: "concern" } });
    say = "Thank you for telling me. I will let your family know.";
  }
  return { calls, say, model: "scripted" };
}

export const scriptedModel: CheckInModel = {
  async propose(input) {
    return scriptedReply(input.message);
  },
};
