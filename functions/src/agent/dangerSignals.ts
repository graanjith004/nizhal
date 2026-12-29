// Context check on top of the danger-word scan (redFlags.ts).
//
// The scan finds danger phrases anywhere in a message. On its own it also
// fires on "No chest pain today" or "The leaves fell down". This file drops a
// match only when the words around it clearly say it isn't happening to the
// parent now. When in doubt it keeps the match: a false alarm costs the family
// a worried call, a missed alarm can cost far more.
//
// Rules, each checked inside one clause (split on . , ! ? ; : and "but"):
//   1. Negation just before the phrase: "no chest pain", "not bleeding".
//      Tamil negation just after it: "nenju vali illa".
//   2. Someone or something else fell or fainted: "the leaves fell down",
//      "she fainted", with no "I / my / me" anywhere in the clause.
//   3. "help me" followed by an everyday task: "help me remember", "help me
//      find". "help me get up" and "help me please" still alert.
//   4. Something seen on TV, in a film or on the news, with no "I / my / me"
//      in the clause: "the serial had a heart attack scene".
// And one rule over the whole message:
//   5. A fall, faint or bleed that is clearly over: a past-time word
//      ("last month", "yesterday") together with a recovery phrase ("but now
//      I am fine"). "I fainted yesterday" alone still alerts.

import { normalize, scanForRedFlags, type RedFlagCategory, type RedFlagMatch } from "./redFlags.ts";

const NEGATION_BEFORE = new Set(["no", "not", "never", "without", "didn't", "don't", "isn't", "wasn't", "haven't", "hasn't", "nothing"]);
const NEGATION_AFTER = new Set(["illa", "illai", "ille", "இல்லை", "இல்ல", "இல்லே"]);
const SELF_WORDS = new Set(["i", "i'm", "im", "i've", "ive", "my", "me", "myself", "naan", "nan", "enakku", "என்", "எனக்கு", "நான்"]);
const OTHER_SUBJECT = new Set(["the", "he", "she", "they", "it", "his", "her", "their", "its", "someone", "somebody"]);
const OTHER_SUBJECT_CATEGORIES: ReadonlySet<RedFlagCategory> = new Set(["fall", "unconscious"]);
const BENIGN_AFTER_HELP_ME = new Set([
  "remember", "find", "with", "understand", "choose", "decide", "write", "read", "set", "order",
  "book", "cook", "fix", "plan", "learn", "use", "check", "pay", "send", "pick", "buy", "sort",
]);
const SCREEN_WORDS = ["serial", "movie", "film", "tv", "news", "show", "scene", "drama", "story"];
const PAST_WORDS = ["yesterday", "last week", "last month", "last year", "years ago", "months ago", "weeks ago", "long ago", "nethu", "pona vaaram", "pona maasam", "நேத்து", "நேற்று"];
const RECOVERY_WORDS = [
  "now i am fine", "now i'm fine", "fine now", "okay now", "ok now", "better now", "completely fine",
  "now fine", "all good now", "recovered", "healed", "ippo paravala", "ippo nalla irukken", "இப்போ நல்லா", "சரியாயிடுச்சு",
];
const OVER_CATEGORIES: ReadonlySet<RedFlagCategory> = new Set(["fall", "unconscious", "bleeding"]);

// Clauses from the original text, so "No, I fell" splits into "No" and "I fell"
// before normalize() strips the comma.
function clauses(text: string): string[] {
  return text.split(/[.,!?;:\n]+|\bbut\b|\bbut$/iu).map((c) => c.trim()).filter(Boolean);
}

const words = (s: string) => s.split(" ").filter(Boolean);
const hasAny = (haystack: string, needles: readonly string[]) => needles.some((n) => haystack.includes(n));

function keepInClause(match: RedFlagMatch, clause: string): boolean {
  const norm = normalize(clause);
  const chars = Array.from(norm);
  const start = match.index;
  const end = start + Array.from(match.phrase).length;
  const before = words(chars.slice(0, start).join(""));
  const after = words(chars.slice(end).join(""));
  const all = words(norm);

  // 1. Negation right next to the phrase.
  if (before.slice(-2).some((w) => NEGATION_BEFORE.has(w))) return false;
  if (after.length > 0 && NEGATION_AFTER.has(after[0])) return false;

  // 2. Someone or something else fell or fainted, and the parent isn't in the
  // clause. Only for falls and faints: "the bleeding won't stop" must alert.
  if (OTHER_SUBJECT_CATEGORIES.has(match.category) && before.some((w) => OTHER_SUBJECT.has(w)) && !all.some((w) => SELF_WORDS.has(w))) return false;

  // 3. "help me" + an everyday task.
  if (match.phrase === "help me" && after.length > 0 && BENIGN_AFTER_HELP_ME.has(after[0])) return false;

  // 4. Something seen on a screen, and the parent isn't in the clause.
  if (SCREEN_WORDS.some((w) => all.includes(w)) && !all.some((w) => SELF_WORDS.has(w))) return false;

  return true;
}

export function findDangerSignals(text: string): RedFlagMatch[] {
  const whole = normalize(text);
  const over = hasAny(whole, PAST_WORDS) && hasAny(whole, RECOVERY_WORDS);
  const kept: RedFlagMatch[] = [];
  for (const clause of clauses(text)) {
    for (const match of scanForRedFlags(clause)) {
      if (!keepInClause(match, clause)) continue;
      // 5. Clearly over and recovered.
      if (over && OVER_CATEGORIES.has(match.category)) continue;
      kept.push(match);
    }
  }
  return kept;
}
