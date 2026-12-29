// Danger-word scan. Runs on every sentence the parent says, before and
// independent of any model, so a missed or slow AI call can never hide "I fell".
//
// Aho-Corasick: a trie of all phrases plus "failure links", so one pass over
// the text finds every phrase at once. Cost is O(text length + matches), no
// matter how many phrases are in the list.
//
// Raanjith: this is mentor challenge C6. Swap in your own build of
// `buildMatcher` / `scan` and keep tests/unit/nizhal/redFlags.test.ts passing.

export type RedFlagCategory = "fall" | "chest_pain" | "breathing" | "unconscious" | "bleeding" | "confused" | "help";

export type Phrase = { text: string; category: RedFlagCategory };

// English, romanized Tamil (several common spellings) and Tamil script.
export const DANGER_PHRASES: readonly Phrase[] = [
  // fall
  { text: "i fell", category: "fall" },
  { text: "fell down", category: "fall" },
  { text: "have fallen", category: "fall" },
  { text: "i've fallen", category: "fall" },
  { text: "ive fallen", category: "fall" },
  { text: "had a fall", category: "fall" },
  { text: "slipped and fell", category: "fall" },
  { text: "can't get up", category: "fall" },
  { text: "cannot get up", category: "fall" },
  { text: "vizhundhuten", category: "fall" },
  { text: "vizhunthuten", category: "fall" },
  { text: "vizhunthutten", category: "fall" },
  { text: "vizhundhutten", category: "fall" },
  { text: "keezha vizhunthen", category: "fall" },
  { text: "விழுந்துட்டேன்", category: "fall" },
  { text: "விழுந்தேன்", category: "fall" },
  { text: "கீழே விழுந்து", category: "fall" },
  // chest pain
  { text: "chest pain", category: "chest_pain" },
  { text: "pain in my chest", category: "chest_pain" },
  { text: "nenju vali", category: "chest_pain" },
  { text: "nenjuvali", category: "chest_pain" },
  { text: "nenju valikkudhu", category: "chest_pain" },
  { text: "nenju valikkuthu", category: "chest_pain" },
  { text: "nenju valikudhu", category: "chest_pain" },
  { text: "nenju valikuthu", category: "chest_pain" },
  { text: "நெஞ்சு வலி", category: "chest_pain" },
  { text: "நெஞ்சுவலி", category: "chest_pain" },
  { text: "chest feels tight", category: "chest_pain" },
  { text: "chest feels very tight", category: "chest_pain" },
  { text: "chest is tight", category: "chest_pain" },
  { text: "tight chest", category: "chest_pain" },
  { text: "chest tightness", category: "chest_pain" },
  { text: "chest feels heavy", category: "chest_pain" },
  { text: "chest feels very heavy", category: "chest_pain" },
  { text: "chest is heavy", category: "chest_pain" },
  { text: "pressure in my chest", category: "chest_pain" },
  { text: "heart attack", category: "chest_pain" },
  // breathing
  { text: "can't breathe", category: "breathing" },
  { text: "cannot breathe", category: "breathing" },
  { text: "breathless", category: "breathing" },
  { text: "short of breath", category: "breathing" },
  { text: "moochu vida mudiyala", category: "breathing" },
  { text: "moochu vida mudiyalai", category: "breathing" },
  { text: "moochu thinaral", category: "breathing" },
  { text: "மூச்சு விட முடியல", category: "breathing" },
  { text: "மூச்சுத் திணறல்", category: "breathing" },
  // unconscious / fainting
  { text: "fainted", category: "unconscious" },
  { text: "passed out", category: "unconscious" },
  { text: "unconscious", category: "unconscious" },
  { text: "blacked out", category: "unconscious" },
  { text: "mayakkam", category: "unconscious" },
  { text: "mayangi", category: "unconscious" },
  { text: "மயக்கம்", category: "unconscious" },
  // bleeding
  { text: "bleeding", category: "bleeding" },
  { text: "ratham varuthu", category: "bleeding" },
  { text: "ratham varudhu", category: "bleeding" },
  { text: "ரத்தம் வருது", category: "bleeding" },
  { text: "இரத்தம் வருது", category: "bleeding" },
  { text: "lot of blood", category: "bleeding" },
  { text: "lots of blood", category: "bleeding" },
  { text: "blood won't stop", category: "bleeding" },
  { text: "won't stop bleeding", category: "bleeding" },
  { text: "not stopping bleeding", category: "bleeding" },
  { text: "ratham nikkala", category: "bleeding" },
  { text: "ratham nikkalai", category: "bleeding" },
  { text: "ரத்தம் நிக்கல", category: "bleeding" },
  { text: "இரத்தம் நிக்கல", category: "bleeding" },
  { text: "ரத்தம் நிற்கவில்லை", category: "bleeding" },
  { text: "இரத்தம் நிற்கவில்லை", category: "bleeding" },
  // confused
  { text: "don't know where i am", category: "confused" },
  { text: "very confused", category: "confused" },
  { text: "kuzhappama irukku", category: "confused" },
  { text: "குழப்பமா இருக்கு", category: "confused" },
  // asking for help
  { text: "help me", category: "help" },
  { text: "call ambulance", category: "help" },
  { text: "ambulance", category: "help" },
  { text: "kaapathunga", category: "help" },
  { text: "kapathunga", category: "help" },
  { text: "காப்பாத்துங்க", category: "help" },
];

type Node = { next: Map<string, number>; fail: number; out: number[] };

export type Matcher = { nodes: Node[]; phrases: Phrase[] };

export type RedFlagMatch = { phrase: string; category: RedFlagCategory; index: number };

// Lower-case, curly quotes to straight, punctuation and repeated spaces to
// one space. Tamil letters and combining marks are kept as they are.
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildMatcher(phrases: readonly Phrase[]): Matcher {
  const nodes: Node[] = [{ next: new Map(), fail: 0, out: [] }];
  const list = phrases.map((p) => ({ ...p, text: normalize(p.text) }));

  list.forEach((phrase, phraseIndex) => {
    let state = 0;
    for (const ch of phrase.text) {
      let child = nodes[state].next.get(ch);
      if (child === undefined) {
        child = nodes.length;
        nodes.push({ next: new Map(), fail: 0, out: [] });
        nodes[state].next.set(ch, child);
      }
      state = child;
    }
    nodes[state].out.push(phraseIndex);
  });

  // Breadth-first: a node's failure link is the longest proper suffix of its
  // path that is also a path in the trie.
  const queue: number[] = [];
  for (const child of nodes[0].next.values()) queue.push(child);
  while (queue.length > 0) {
    const state = queue.shift()!;
    for (const [ch, child] of nodes[state].next) {
      let f = nodes[state].fail;
      while (f !== 0 && !nodes[f].next.has(ch)) f = nodes[f].fail;
      const target = nodes[f].next.get(ch);
      nodes[child].fail = target !== undefined && target !== child ? target : 0;
      nodes[child].out.push(...nodes[nodes[child].fail].out);
      queue.push(child);
    }
  }
  return { nodes, phrases: list };
}

const isLatinLetter = (ch: string | undefined) => ch !== undefined && /[a-z]/.test(ch);

export function scan(matcher: Matcher, text: string): RedFlagMatch[] {
  const chars = Array.from(normalize(text));
  const { nodes, phrases } = matcher;
  const found: RedFlagMatch[] = [];
  let state = 0;
  chars.forEach((ch, i) => {
    while (state !== 0 && !nodes[state].next.has(ch)) state = nodes[state].fail;
    state = nodes[state].next.get(ch) ?? 0;
    for (const p of nodes[state].out) {
      const phrase = phrases[p];
      const length = Array.from(phrase.text).length;
      const start = i - length + 1;
      // Whole words only for Latin text, so "falling" in "a falling leaf"
      // can't match "fall"-type phrases by accident.
      if (isLatinLetter(chars[start - 1]) || isLatinLetter(chars[i + 1])) continue;
      found.push({ phrase: phrase.text, category: phrase.category, index: start });
    }
  });
  return found;
}

const defaultMatcher = buildMatcher(DANGER_PHRASES);

export function scanForRedFlags(text: string): RedFlagMatch[] {
  return scan(defaultMatcher, text);
}
