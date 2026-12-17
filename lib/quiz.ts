import { COUNTRIES, type Country } from "./countries";

export type Field = "country" | "capital" | "demonym" | "adjective";

/** Order matters: `--question 1` is the first entry, and so on. */
export const FIELDS: readonly Field[] = ["country", "capital", "demonym", "adjective"];

export interface Pair {
  from: Field;
  to: Field;
}

export interface Question extends Pair {
  country: Country;
  /**
   * For countries with several capitals, when the question involves them:
   * the index of the one it is about, "all" of them together, or "any" one
   * of them (the multiple-choice form of "all").
   */
  part?: number | "all" | "any";
  /** Multiple-choice options in display order; absent for written answers. */
  choices?: string[];
}

const isNationality = (f: Field) => f === "demonym" || f === "adjective";

/** Demonym and adjective are too close to each other to be a pair. */
export const validPair = ({ from, to }: Pair) =>
  from !== to && !(isNationality(from) && isNationality(to));

export const PAIRS: readonly Pair[] = FIELDS.flatMap((from) => FIELDS.map((to) => ({ from, to }))).filter(validPair);

export const theName = (c: Country) => (c.the ? `the ${c.name}` : c.name);
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Every question to ask about a country for one pair. South Africa gives four
 * when capitals are involved: one per capital, and one for all three.
 */
export function questionsFor(country: Country, pair: Pair): Question[] {
  const several = country.capitals.length > 1 && (pair.from === "capital" || pair.to === "capital");
  if (!several) return [{ country, ...pair }];
  return [...country.capitals.keys(), "all" as const].map((part) => ({ country, ...pair, part }));
}

const capitalNames = (c: Country) => c.capitals.map((x) => x.names[0]);

/** Whether the answer has to list several capitals. */
export const wantsAllCapitals = (q: Question) => q.to === "capital" && q.part === "all";

/** Accepted spellings of one field; the first one is canonical. */
function values(c: Country, field: Field, part?: Question["part"]): string[] {
  switch (field) {
    case "country":
      return [theName(c), ...c.aliases];
    case "capital":
      if (typeof part === "number") return c.capitals[part].names;
      if (part === "any") return c.capitals.flatMap((x) => x.names);
      return c.capitals.length > 1 ? [capitalNames(c).join(", ")] : c.capitals[0].names;
    case "demonym":
      return c.demonyms;
    case "adjective":
      return c.adjectives;
  }
}

/** What the question shows, e.g. "Paris" when asking from the capital. */
export const subject = (q: Question) => values(q.country, q.from, q.part)[0];

/**
 * Countries the question could be about. Usually one, but "Congolese" and
 * "Dominican" each fit two countries, and either is a correct answer.
 */
const candidates = (q: Question) => [
  q.country,
  ...COUNTRIES.filter((c) => c !== q.country && values(c, q.from).includes(subject(q))),
];

const valuesFor = (q: Question, c: Country) => values(c, q.to, c === q.country ? q.part : undefined);

/** Every accepted answer; the first one is canonical. */
export const accepted = (q: Question): string[] => [...new Set(candidates(q).flatMap((c) => valuesFor(q, c)))];

/** The answer to show: the correct option, or one spelling per matching country. */
export const canonical = (q: Question): string =>
  q.choices?.find((c) => check(q, c)) ??
  [...new Set(candidates(q).map((c) => valuesFor(q, c)[0]))].join(" or ");

/**
 * Answers are compared by letters and spaces only: case, accents and
 * punctuation are ignored. A hyphen counts as a space, so "port au prince"
 * matches "Port-au-Prince" but "portauprince" does not.
 */
const key = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[-‐‑–—,]/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** "the Netherlands" may be answered without its article. */
const spellings = (answer: string) =>
  answer.startsWith("the ") ? [answer, answer.slice(4)] : [answer];

/** Every order in which the parts can be listed, each part in any spelling. */
const orderings = (parts: string[][]): string[] =>
  parts.length === 0
    ? [""]
    : parts.flatMap((names, i) =>
        orderings(parts.filter((_, j) => j !== i)).flatMap((rest) => names.map((n) => `${n} ${rest}`)),
      );

export function check(q: Question, input: string): boolean {
  if (wantsAllCapitals(q)) {
    // "A, B, C", "A B C" and "A, B and C" are all fine, in any order.
    const list = key(input.replace(/[,;/&+]|\sand\s/gi, " "));
    return orderings(q.country.capitals.map((c) => c.names)).some((o) => key(o) === list);
  }
  const given = key(input);
  return accepted(q).flatMap(q.to === "country" ? spellings : (a) => [a]).some((a) => key(a) === given);
}

/** Turn a question into multiple choice with `n` options, one of them correct. */
export function withChoices(question: Question, n: number, random: () => number): Question {
  // Picking out one capital is enough here; naming them all is for typed answers.
  const q: Question = wantsAllCapitals(question) ? { ...question, part: "any" } : question;
  const names = capitalNames(q.country);
  const right = q.part === "any" ? names[Math.floor(random() * names.length)] : valuesFor(q, q.country)[0];

  // Asked for one specific capital, the country's others are the best wrong options.
  const siblings = q.to === "capital" && typeof q.part === "number" ? names : [];
  const others = shuffle(COUNTRIES, random)
    .filter((c) => !candidates(q).includes(c))
    .map((c) => (q.to === "capital" ? capitalNames(c)[0] : values(c, q.to)[0]));

  const taken = new Set(accepted(q).map(key));
  const choices = [right];
  for (const value of [...siblings, ...others]) {
    if (choices.length === n) break;
    if (taken.has(key(value))) continue;
    taken.add(key(value));
    choices.push(value);
  }
  return { ...q, choices: shuffle(choices, random) };
}

/** The option meant by "2" or by its text, or undefined if there is none. */
export const pickChoice = (choices: string[], input: string): string | undefined =>
  choices[Number(input) - 1] ?? choices.find((c) => key(c) === key(input));

export function questionText(q: Question): { text: string; hint?: string } {
  const s = subject(q);
  const n = q.country.capitals.length;
  const role = typeof q.part === "number" ? `${q.country.capitals[q.part].role} capital` : "capital";
  // "Pretoria is the executive capital", "A, B and C are the capitals"
  const list = q.part === "all" ? s.replace(/, ([^,]*)$/, " and $1") : s;
  const country = {
    country: s,
    capital: q.part === "all" ? `the country whose capitals are ${list}` : `the country whose ${role} is ${s}`,
    demonym: `the country where a person is called "${s}"`,
    adjective: `the country whose nationality adjective is "${s}"`,
  }[q.from];

  switch (q.to) {
    case "country":
      if (q.from === "capital") {
        return {
          text: q.part === "all" ? `${list} are the capitals of which country?` : `${s} is the ${role} of which country?`,
        };
      }
      if (q.from === "demonym") return { text: `A person from which country is called "${s}"?` };
      return { text: `"${s}" is the nationality adjective of which country?` };
    case "capital":
      if (q.part === "all") {
        return { text: `What are the ${n} capitals of ${country}?`, hint: `name all ${n}, in any order: ${Array(n).fill("___").join(", ")}` };
      }
      if (q.part === "any") return { text: `Which of these is a capital of ${country}?` };
      return { text: `What is the ${role} of ${country}?` };
    case "demonym":
      return { text: `What do you call a person from ${country}?`, hint: "noun: He/She is a(n) ___." };
    case "adjective":
      return { text: `What is the nationality adjective for ${country}?`, hint: "adjective: ___ food, ___ culture" };
  }
}

/** Looser key for `/lookup` and `/list` only; it also ignores spaces. */
export function searchKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the /, "")
    .replace(/\bst\b/g, "saint")
    .replace(/ /g, "");
}

/** A letter to type; unlike \p{L} this leaves out the ʻ in Nukuʻalofa. */
export const isLetter = (ch: string) => /[\p{Lu}\p{Ll}]/u.test(ch);

/** "Reykjavík" -> "R _ _ _ _ _ _ _ _" */
export function mask(answer: string): string {
  let first = true;
  return [...answer]
    .map((ch) => {
      if (!isLetter(ch)) return ch === " " ? "  " : ch;
      if (first) {
        first = false;
        return ch;
      }
      return "_";
    })
    .join(" ");
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
