import { COUNTRIES, type Country } from "./countries";
import {
  FIELDS,
  PAIRS,
  accepted,
  canonical,
  capitalize,
  check,
  isLetter,
  mask,
  pickChoice,
  questionText,
  questionsFor,
  searchKey,
  shuffle,
  subject,
  theName,
  wantsAllCapitals,
  withChoices,
  type Field,
  type Question,
} from "./quiz";

export type LineKind = "out" | "dim" | "ok" | "err" | "q" | "accent";
export interface Line {
  kind: LineKind;
  text: string;
}

export interface Miss {
  q: Question;
  given: string;
}

export interface QuizState {
  questions: Question[];
  i: number;
  score: number;
  hints: number;
  hinted: boolean;
  misses: Miss[];
  /** When time runs out (epoch ms), or null if the number of questions is the limit. */
  endsAt: number | null;
}

/** The step-by-step questions asked by a bare `/start`. */
export interface Setup {
  step: number;
  options: StartOptions;
}

export interface ShellState {
  quiz: QuizState | null;
  setup: Setup | null;
  lastMisses: Question[];
}

export const INITIAL_STATE: ShellState = {
  quiz: null,
  setup: null,
  lastMisses: [],
};

export interface Stats {
  /** Keyed by what had to be answered. */
  answers: Record<Field, { answered: number; correct: number }>;
  rounds: number;
  perfect: number;
}

export const emptyStats = (): Stats => ({
  answers: {
    country: { answered: 0, correct: 0 },
    capital: { answered: 0, correct: 0 },
    demonym: { answered: 0, correct: 0 },
    adjective: { answered: 0, correct: 0 },
  },
  rounds: 0,
  perfect: 0,
});

export interface Deps {
  random: () => number;
  now: () => number;
  loadStats: () => Stats;
  saveStats: (s: Stats) => void;
}

export interface Result {
  lines: Line[];
  state: ShellState;
  /** Wipe the screen before printing `lines`. */
  clear?: boolean;
}

const COMMANDS = [
  "help",
  "start",
  "retry",
  "lookup",
  "list",
  "stats",
  "clear",
  "about",
];
const QUIZ_COMMANDS = ["hint", "quit", "clear", "help"];
const SETUP_COMMANDS = ["quit", "clear", "help"];
const FLAGS = [
  "--question",
  "--answer",
  "--choice",
  "--options",
  "--noques",
  "--time",
];

interface Range {
  min: number;
  max: number;
  default: number;
}
const NOQUES: Range = { min: 10, max: 30, default: 20 };
const TIME: Range = { min: 30, max: 90, default: 60 };
const OPTIONS: Range = { min: 3, max: 6, default: 4 };

// ───────────────────────────── output helpers ─────────────────────────────

const out = (text = ""): Line => ({ kind: "out", text });
const dim = (text: string): Line => ({ kind: "dim", text });
const ok = (text: string): Line => ({ kind: "ok", text });
const err = (text: string): Line => ({ kind: "err", text });
const accent = (text: string): Line => ({ kind: "accent", text });

const pad = (s: string, n: number) =>
  s.length >= n ? s : s + " ".repeat(n - s.length);
const rule = (title: string) => {
  const t = ` ${title} `;
  const side = Math.max(2, Math.floor((48 - t.length) / 2));
  return "─".repeat(side) + t + "─".repeat(side);
};

export function promptFor({ quiz, setup }: ShellState): string {
  if (setup) return `  [${STEPS[setup.step].fallback}] >`;
  if (!quiz) return "guest@un-quiz:~$";
  return `[${quiz.i + 1}${quiz.endsAt === null ? `/${quiz.questions.length}` : ""}] answer>`;
}

const GLYPHS = {
  U: [" _   _ ", "| | | |", "| | | |", "| |_| |", String.raw` \___/ `],
  N: [
    " _   _ ",
    String.raw`| \ | |`,
    String.raw`|  \| |`,
    String.raw`| |\  |`,
    String.raw`|_| \_|`,
  ],
  Q: [
    "  ___  ",
    String.raw` / _ \ `,
    "| | | |",
    "| |_| |",
    String.raw` \__\_\ `,
  ],
  I: [" ___ ", "|_ _|", " | | ", " | | ", "|___|"],
  Z: [" _____", "|__  /", "  / / ", " / /_ ", "/____|"],
  " ": ["   ", "   ", "   ", "   ", "   "],
};

export function bannerLines(): Line[] {
  const word = "UN QUIZ".split("") as (keyof typeof GLYPHS)[];
  const art = [0, 1, 2, 3, 4].map((r) =>
    word.map((ch) => GLYPHS[ch][r]).join(" "),
  );
  return [
    ...art.map((t) => out(t)),
    out(),
    out("Capitals · Nationalities · Demonyms of the 193 UN member states"),
    dim("English practice in your terminal."),
    out(),
    out('Type "/help" to see the commands, or "/start" to set up a quiz.'),
    out(),
  ];
}

// ───────────────────────────── commands ─────────────────────────────

function help(): Line[] {
  return [
    accent("COMMANDS"),
    out("  /start             set up a quiz step by step"),
    out("  /start [flags]     start right away with the flags below"),
    out("  /retry             practise the questions you missed last round"),
    out(
      "  /lookup <text>     look up a country, capital, demonym or adjective",
    ),
    out('  /list [letter]     table of all countries (e.g. "/list s")'),
    out("  /stats [reset]     your all-time statistics"),
    out("  /clear             clear the screen  (Ctrl+L)"),
    out("  /about             about this quiz"),
    out(),
    accent("/START FLAGS"),
    out("  --question <1-4>   what you are shown"),
    out("  --answer <1-4>     what you have to answer"),
    out("  --choice <yes|no>  multiple choice or typed answers"),
    out(
      `  --options <n>      options per multiple-choice question (${OPTIONS.min}-${OPTIONS.max})`,
    ),
    out(
      `  --noques <n>       play a number of questions (${NOQUES.min}-${NOQUES.max})`,
    ),
    out(
      `  --time <seconds>   or play against the clock (${TIME.min}-${TIME.max})`,
    ),
    out(),
    out(`  ${FIELDS.map((f, i) => `${i + 1} = ${f}`).join("   ")}`),
    out(),
    dim(
      `  Defaults: random question and answer, typed answers, ${NOQUES.default} questions.`,
    ),
    dim("  Demonym and adjective (3 and 4) cannot be paired with each other."),
    dim("  --noques and --time cannot be used together."),
    out(),
    accent("EXAMPLES"),
    out("  /start --question 1 --answer 2 --time 60"),
    out("  /start --question 1 --answer 2 --noques 10"),
    out("  /start --choice yes --options 4"),
    out(),
    accent("DURING A QUIZ"),
    out(
      "  <answer>           type your answer (or the option number) and press Enter",
    ),
    out("  Enter              leave the question unanswered (counts as wrong)"),
    out("  /hint              show the first letter (typed answers only)"),
    out("  /quit              end the quiz early"),
    out(),
    dim(
      "Only letters and spaces are checked: case, accents and punctuation are ignored.",
    ),
    dim("Keys: ↑/↓ history · Tab autocomplete · Esc clear line"),
  ];
}

function about(): Line[] {
  return [
    out("UN Quiz — practise English names of the 193 UN member states:"),
    out("their capitals, nationality adjectives and demonyms."),
    out(),
    dim('Adjective: "Danish food".  Demonym (a person): "He is a Dane."'),
    dim(
      "Only letters and spaces are checked: case, accents and punctuation are ignored.",
    ),
    dim(
      "A country with several capitals, like South Africa, gets one question per",
    ),
    dim(
      "capital, plus one where you name them all (or, in multiple choice, spot one).",
    ),
    dim("Observer states (Vatican City, Palestine) are not included."),
  ];
}

function card(c: Country): Line[] {
  const lines = [
    accent(theName(c) === c.name ? c.name : `${c.name}  (the ${c.name})`),
    out(
      `  Capital      ${c.capitals.map((x) => x.names.join(" / ") + (x.role ? ` (${x.role})` : "")).join(", ")}`,
    ),
    out(`  Adjective    ${c.adjectives.join(", ")}`),
    out(`  Demonym      ${c.demonyms.join(", ")}`),
  ];
  if (c.aliases.length)
    lines.push(dim(`  Also called  ${c.aliases.join(", ")}`));
  for (const n of [c.note, c.tip])
    if (n) lines.push(dim(`  Note         ${n}`));
  return lines;
}

function lookup(query: string): Line[] {
  const key = searchKey(query);
  if (!key)
    return [err("Usage: /lookup <country | capital | nationality | demonym>")];
  const fields = (c: Country) => [
    c.name,
    ...c.aliases,
    ...c.capitals.flatMap((x) => x.names),
    ...c.adjectives,
    ...c.demonyms,
  ];
  const exact = COUNTRIES.filter((c) =>
    fields(c).some((f) => searchKey(f) === key),
  );
  const found = exact.length
    ? exact
    : COUNTRIES.filter((c) =>
        fields(c).some((f) => searchKey(f).includes(key)),
      );
  if (!found.length) return [err(`No match for "${query}".`)];
  const shown = found.slice(0, 8);
  const lines = shown.flatMap((c, i) => (i ? [out(), ...card(c)] : card(c)));
  if (found.length > shown.length) {
    lines.push(
      out(),
      dim(`…and ${found.length - shown.length} more. Try a longer search.`),
    );
  }
  return lines;
}

function list(arg: string): Line[] {
  const letter = searchKey(arg).charAt(0);
  const rows = COUNTRIES.filter(
    (c) => !letter || searchKey(c.name).startsWith(letter),
  );
  if (!rows.length) return [err(`No countries start with "${arg}".`)];
  const header = `${pad("COUNTRY", 34)}${pad("CAPITAL", 36)}${pad("ADJECTIVE", 22)}DEMONYM`;
  return [
    accent(header),
    ...rows.map((c) =>
      out(
        pad(c.name, 34) +
          pad(c.capitals.map((x) => x.names[0]).join(", "), 36) +
          pad(c.adjectives[0], 22) +
          c.demonyms.slice(0, 2).join(" / "),
      ),
    ),
    dim(`${rows.length} countr${rows.length === 1 ? "y" : "ies"}.`),
  ];
}

const pct = (c: number, n: number) =>
  n ? `${Math.round((c / n) * 100)}%` : "—";

function stats(arg: string, deps: Deps): Line[] {
  if (arg === "reset") {
    deps.saveStats(emptyStats());
    return [ok("Statistics reset.")];
  }
  const s = deps.loadStats();
  const row = (name: string, a: number, c: number) =>
    out(pad(name, 14) + pad(String(a), 11) + pad(String(c), 10) + pct(c, a));
  const all = FIELDS.map((f) => s.answers[f]);
  return [
    accent(
      `${pad("ANSWER", 14)}${pad("ANSWERED", 11)}${pad("CORRECT", 10)}ACCURACY`,
    ),
    ...FIELDS.map((f) => row(f, s.answers[f].answered, s.answers[f].correct)),
    row(
      "total",
      all.reduce((n, x) => n + x.answered, 0),
      all.reduce((n, x) => n + x.correct, 0),
    ),
    out(),
    dim(`Rounds finished: ${s.rounds} · Perfect rounds: ${s.perfect}`),
  ];
}

// ───────────────────────────── /start ─────────────────────────────

interface StartOptions {
  /** Undefined means a random field for every question. */
  question?: Field;
  answer?: Field;
  choice?: boolean;
  options?: number;
  /** At most one of these two is set. */
  noques?: number;
  time?: number;
}

// The parsers throw an Error whose message is shown to the player.

function parseField(name: string, value: string): Field | undefined {
  if (value === "random") return undefined;
  const field = FIELDS[Number(value) - 1] ?? FIELDS.find((f) => f === value);
  if (!field)
    throw new Error(
      `${name} must be ${FIELDS.map((f, i) => `${i + 1} (${f})`).join(", ")}.`,
    );
  return field;
}

function parseCount(name: string, value: string, { min, max }: Range): number {
  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!(n >= min && n <= max))
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  return n;
}

function parseYesNo(name: string, value: string): boolean {
  if (value === "yes" || value === "y") return true;
  if (value === "no" || value === "n") return false;
  throw new Error(`${name} must be yes or no.`);
}

const pairsFor = (o: StartOptions) =>
  PAIRS.filter(
    (p) =>
      (!o.question || p.from === o.question) &&
      (!o.answer || p.to === o.answer),
  );

function checkPair(o: StartOptions) {
  if (pairsFor(o).length) return;
  throw new Error(
    o.question === o.answer
      ? "The question and the answer must be different."
      : "Demonym and adjective cannot be paired with each other.",
  );
}

function parseFlags(args: string[]): StartOptions {
  const o: StartOptions = {};
  // Phones turn "--" into a dash; "--time=60" is the same as "--time 60".
  const tokens = args
    .flatMap((a) => a.replace(/^[—–]/, "--").split("="))
    .filter(Boolean);
  for (let i = 0; i < tokens.length; i += 2) {
    const flag = tokens[i];
    const value = tokens[i + 1];
    if (!FLAGS.includes(flag))
      throw new Error(
        `Unknown option "${flag}". Available: ${FLAGS.join(", ")}`,
      );
    if (value === undefined || value.startsWith("--"))
      throw new Error(`${flag} needs a value.`);
    if (flag === "--question") o.question = parseField(flag, value);
    else if (flag === "--answer") o.answer = parseField(flag, value);
    else if (flag === "--choice") o.choice = parseYesNo(flag, value);
    else if (flag === "--options") o.options = parseCount(flag, value, OPTIONS);
    else if (flag === "--noques") o.noques = parseCount(flag, value, NOQUES);
    else o.time = parseCount(flag, value, TIME);
  }
  checkPair(o);
  if (o.noques && o.time)
    throw new Error("Use either --noques or --time, not both.");
  if (o.options && o.choice === false)
    throw new Error("--options only works with --choice yes.");
  if (o.options) o.choice = true;
  return o;
}

function startQuiz(o: StartOptions, state: ShellState, deps: Deps): Result {
  const pairs = pairsFor(o);
  const options = o.choice ? (o.options ?? OPTIONS.default) : 0;
  const count = o.noques ?? NOQUES.default;
  const deal = () =>
    shuffle(
      COUNTRIES.flatMap((c) =>
        questionsFor(c, pairs[Math.floor(deps.random() * pairs.length)]),
      ),
      deps.random,
    );
  // Against the clock, deal more questions than anyone can answer in time.
  const deck = o.time
    ? [...deal(), ...deal(), ...deal()]
    : deal().slice(0, count);
  const questions = options
    ? deck.map((q) => withChoices(q, options, deps.random))
    : deck;

  const title = [
    `${o.question ?? "random"} → ${o.answer ?? "random"}`.toUpperCase(),
    options && `${options} options`,
    o.time ? `${o.time} seconds` : `${count} questions`,
  ];
  return begin(
    questions,
    title.filter(Boolean).join(" · "),
    state,
    o.time ? deps.now() + o.time * 1000 : null,
  );
}

// ───────────────────────────── step-by-step setup ─────────────────────────────

interface Step {
  title: string;
  menu?: (o: StartOptions) => string[];
  /** Used when the player just presses Enter. */
  fallback: string;
  /** Skip this step unless it returns true. */
  when?: (o: StartOptions) => boolean;
  apply: (value: string, o: StartOptions) => StartOptions;
}

const fieldMenu = (fields: readonly Field[]) =>
  fields.map((f) => `${FIELDS.indexOf(f) + 1}) ${f}`);

const STEPS: Step[] = [
  {
    title: "What should the question show?",
    menu: () => fieldMenu(FIELDS),
    fallback: "random",
    apply: (v, o) => ({ ...o, question: parseField("The question", v) }),
  },
  {
    title: "What do you want to answer with?",
    menu: (o) =>
      fieldMenu(FIELDS.filter((f) => pairsFor({ ...o, answer: f }).length)),
    fallback: "random",
    apply: (v, o) => {
      const next = { ...o, answer: parseField("The answer", v) };
      checkPair(next);
      return next;
    },
  },
  {
    title: "Multiple choice? (yes/no)",
    fallback: "no",
    apply: (v, o) => ({ ...o, choice: parseYesNo("Your answer", v) }),
  },
  {
    title: `How many options per question? (${OPTIONS.min}-${OPTIONS.max})`,
    fallback: String(OPTIONS.default),
    when: (o) => o.choice === true,
    apply: (v, o) => ({
      ...o,
      options: parseCount("The number of options", v, OPTIONS),
    }),
  },
  {
    title: "How should the quiz end?",
    menu: () => ["1) after a number of questions", "2) when time runs out"],
    fallback: "1",
    apply: (v, o) => {
      // Holds the default until the next step asks for the exact number.
      if (v === "1") return { ...o, noques: NOQUES.default };
      if (v === "2") return { ...o, time: TIME.default };
      throw new Error("Type 1 or 2.");
    },
  },
  {
    title: `How many questions? (${NOQUES.min}-${NOQUES.max})`,
    fallback: String(NOQUES.default),
    when: (o) => o.noques !== undefined,
    apply: (v, o) => ({
      ...o,
      noques: parseCount("The number of questions", v, NOQUES),
    }),
  },
  {
    title: `How many seconds? (${TIME.min}-${TIME.max})`,
    fallback: String(TIME.default),
    when: (o) => o.time !== undefined,
    apply: (v, o) => ({ ...o, time: parseCount("The time", v, TIME) }),
  },
];

function askStep({ step, options }: Setup): Line[] {
  const { title, menu } = STEPS[step];
  return [
    { kind: "q", text: `? ${title}` },
    ...(menu?.(options) ?? []).map((m) => out(`    ${m}`)),
  ];
}

function beginSetup(state: ShellState): Result {
  const setup: Setup = { step: 0, options: {} };
  return {
    lines: [
      accent(rule("NEW QUIZ")),
      dim("Press Enter to accept the [default]. Type /quit to cancel."),
      out(),
      ...askStep(setup),
    ],
    state: { ...state, setup },
  };
}

/** The `/start` line that would give the same quiz without the setup. */
const asCommand = (o: StartOptions) =>
  [
    "/start",
    o.question && `--question ${FIELDS.indexOf(o.question) + 1}`,
    o.answer && `--answer ${FIELDS.indexOf(o.answer) + 1}`,
    o.choice && `--options ${o.options}`,
    o.time ? `--time ${o.time}` : `--noques ${o.noques}`,
  ]
    .filter(Boolean)
    .join(" ");

function setupInput(
  raw: string,
  setup: Setup,
  state: ShellState,
  deps: Deps,
): Result {
  const text = raw.trim().toLowerCase();
  switch (text.replace(/^\//, "")) {
    case "quit":
    case "exit":
    case "cancel":
      return {
        lines: [dim("Setup cancelled.")],
        state: { ...state, setup: null },
      };
    case "clear":
    case "cls":
      return { lines: askStep(setup), state, clear: true };
    case "help":
      return {
        lines: [
          dim("Press Enter to accept the [default]. Type /quit to cancel."),
        ],
        state,
      };
  }

  const current = STEPS[setup.step];
  const value = text || current.fallback;
  let options: StartOptions;
  try {
    options = current.apply(value, setup.options);
  } catch (e) {
    return { lines: [err(`  ${(e as Error).message}`)], state };
  }

  const chosen = text ? [] : [dim(`  → ${value}`)];
  const step = STEPS.findIndex(
    (s, i) => i > setup.step && (s.when?.(options) ?? true),
  );
  if (step !== -1) {
    const next = { step, options };
    return {
      lines: [...chosen, ...askStep(next)],
      state: { ...state, setup: next },
    };
  }
  const started = startQuiz(options, { ...state, setup: null }, deps);
  return {
    ...started,
    lines: [
      ...chosen,
      out(),
      dim(`Next time, skip the setup with: ${asCommand(options)}`),
      out(),
      ...started.lines,
    ],
  };
}

// ───────────────────────────── quiz flow ─────────────────────────────

function begin(
  questions: Question[],
  title: string,
  state: ShellState,
  endsAt: number | null,
): Result {
  const quiz: QuizState = {
    questions,
    i: 0,
    score: 0,
    hints: 0,
    hinted: false,
    misses: [],
    endsAt,
  };
  return {
    lines: [accent(rule(title)), dim(usage(questions[0])), out(), ...ask(quiz)],
    state: { ...state, quiz },
  };
}

const usage = (q: Question) =>
  q.choices
    ? `Type the option number (1-${q.choices.length}). Enter = no answer · /quit`
    : "Type your answer. Enter = no answer · /hint · /quit";

function ask(quiz: QuizState): Line[] {
  const q = quiz.questions[quiz.i];
  const { text, hint } = questionText(q);
  const lines: Line[] = [{ kind: "q", text: `Q${quiz.i + 1}. ${text}` }];
  if (q.choices)
    lines.push(...q.choices.map((c, i) => out(`    ${i + 1}) ${c}`)));
  else if (hint) lines.push(dim(`    ${hint}`));
  return lines;
}

function record(deps: Deps, field: Field, correct: boolean) {
  const s = deps.loadStats();
  s.answers[field].answered++;
  if (correct) s.answers[field].correct++;
  deps.saveStats(s);
}

function advance(
  quiz: QuizState,
  state: ShellState,
  deps: Deps,
  lines: Line[],
): Result {
  const next: QuizState = { ...quiz, i: quiz.i + 1, hinted: false };
  if (next.i < next.questions.length) {
    return {
      lines: [...lines, out(), ...ask(next)],
      state: { ...state, quiz: next },
    };
  }
  return finish(next, state, deps, lines, true);
}

/** `complete` is false when the player quit before the end. */
function finish(
  quiz: QuizState,
  state: ShellState,
  deps: Deps,
  lines: Line[],
  complete: boolean,
): Result {
  const total = quiz.i; // questions actually answered or left blank
  if (total === 0) {
    return {
      lines: [
        ...lines,
        dim('No questions answered. Type "/start" when you are ready.'),
      ],
      state: { ...state, quiz: null },
    };
  }
  const s = deps.loadStats();
  s.rounds++;
  if (complete && quiz.score === total) s.perfect++;
  deps.saveStats(s);

  const ratio = quiz.score / total;
  const stars = Math.round(ratio * 5);
  const verdict =
    ratio === 1
      ? "Perfect! 🎉"
      : ratio >= 0.8
        ? "Great job!"
        : ratio >= 0.5
          ? "Not bad — keep practising."
          : "Keep going, you'll get there!";

  const result: Line[] = [
    ...lines,
    out(),
    accent(rule("RESULT")),
    out(
      `Score: ${quiz.score}/${total} (${Math.round(ratio * 100)}%)  ·  hints used: ${quiz.hints}`,
    ),
    out(`${"★".repeat(stars)}${"☆".repeat(5 - stars)}  ${verdict}`),
  ];
  if (quiz.misses.length) {
    result.push(out(), out("Review your mistakes:"));
    for (const { q, given } of quiz.misses) {
      const part = q.to === "capital" && q.part !== undefined;
      const which =
        typeof q.part === "number" ? q.country.capitals[q.part].role : q.part;
      result.push(
        out(
          `  ${pad(capitalize(subject(q)) + (part ? ` (${which})` : ""), 34)} ${pad(q.to, 10)} → ${canonical(q)}`,
        ),
      );
      result.push(
        dim(
          `  ${pad("", 34)} ${pad("", 10)}   ${given ? `you: ${given}` : "no answer"}`,
        ),
      );
    }
    result.push(
      out(),
      dim(
        'Type "/retry" to practise your mistakes, or "/start" for a new round.',
      ),
    );
  } else {
    result.push(out(), dim('Type "/start" for a new round.'));
  }
  return {
    lines: result,
    state: {
      ...state,
      quiz: null,
      lastMisses: quiz.misses.length
        ? quiz.misses.map((m) => m.q)
        : state.lastMisses,
    },
  };
}

/** End a timed quiz. The question on screen is not counted. */
export function timeUp(state: ShellState, deps: Deps): Result {
  const { quiz } = state;
  if (!quiz) return { lines: [], state };
  const lines = [
    err("⏱ Time's up!"),
    dim(`  Q${quiz.i + 1} was: ${canonical(quiz.questions[quiz.i])}`),
  ];
  return finish(quiz, state, deps, lines, true);
}

function answerNotes(q: Question): Line[] {
  const lines: Line[] = [];
  const shown = canonical(q).split(" or ");
  const others = accepted(q).filter((a) => !shown.includes(a));
  if (others.length && q.to !== "country" && !q.choices)
    lines.push(dim(`  Also accepted: ${others.join(", ")}`));
  const fields = [q.from, q.to];
  if (q.country.note && fields.includes("capital"))
    lines.push(dim(`  Note: ${q.country.note}`));
  if (
    q.country.tip &&
    (fields.includes("demonym") || fields.includes("adjective"))
  ) {
    lines.push(dim(`  Note: ${q.country.tip}`));
  }
  return lines;
}

function quizInput(
  raw: string,
  quiz: QuizState,
  state: ShellState,
  deps: Deps,
): Result {
  if (quiz.endsAt !== null && deps.now() >= quiz.endsAt)
    return timeUp(state, deps);

  const q = quiz.questions[quiz.i];
  const text = raw.trim();
  const cmd = text.toLowerCase().replace(/^\//, "");

  switch (cmd) {
    case "help":
      return { lines: [dim(usage(q))], state };
    case "clear":
    case "cls":
      return { lines: ask(quiz), state, clear: true };
    case "quit":
    case "exit":
    case "stop":
      return finish(quiz, state, deps, [dim("Quiz ended early.")], false);
    case "hint": {
      if (q.choices)
        return {
          lines: [dim("There are no hints in multiple choice.")],
          state,
        };
      const answer = accepted(q)[0].replace(/^the /, "");
      const answers = wantsAllCapitals(q) ? answer.split(", ") : [answer];
      return {
        lines: answers.map((a) =>
          accent(
            `  Hint: ${mask(a)}   (${[...a].filter(isLetter).length} letters)`,
          ),
        ),
        state: {
          ...state,
          quiz: {
            ...quiz,
            hinted: true,
            hints: quiz.hints + (quiz.hinted ? 0 : 1),
          },
        },
      };
    }
  }
  // No answer starts with "/", so this is a mistyped command, not a wrong answer.
  if (text.startsWith("/")) {
    return {
      lines: [
        err(`${text.split(/\s/)[0]} is not available during a quiz.`),
        dim(usage(q)),
      ],
      state,
    };
  }

  let given = text;
  if (q.choices && text) {
    const picked = pickChoice(q.choices, text);
    if (!picked)
      return {
        lines: [err(`  Type a number from 1 to ${q.choices.length}.`)],
        state,
      };
    given = picked;
  }

  const correct = check(q, given);
  record(deps, q.to, correct);
  if (correct) {
    return advance({ ...quiz, score: quiz.score + 1 }, state, deps, [
      ok(`  ✔ Correct!${quiz.hinted ? " (with hint)" : ""}`),
      ...answerNotes(q),
    ]);
  }
  return advance(
    { ...quiz, misses: [...quiz.misses, { q, given }] },
    state,
    deps,
    [
      err(
        `  ✘ ${given ? "Wrong" : "No answer"}. The answer is: ${canonical(q)}`,
      ),
      ...answerNotes(q),
    ],
  );
}

// ───────────────────────────── entry point ─────────────────────────────

/** Run one line of input. The leading "/" of a command is optional. */
export function execute(raw: string, state: ShellState, deps: Deps): Result {
  if (state.quiz) return quizInput(raw, state.quiz, state, deps);
  if (state.setup) return setupInput(raw, state.setup, state, deps);

  const [cmd = "", ...args] = raw.trim().split(/\s+/);
  const lower = args.map((a) => a.toLowerCase());

  switch (cmd.toLowerCase().replace(/^\//, "")) {
    case "":
      return { lines: [], state };
    case "help":
    case "?":
      return { lines: help(), state };
    case "about":
      return { lines: about(), state };
    case "clear":
    case "cls":
      return { lines: [], state, clear: true };
    case "start":
      if (!args.length) return beginSetup(state);
      try {
        return startQuiz(parseFlags(lower), state, deps);
      } catch (e) {
        return {
          lines: [err((e as Error).message), dim('Type "/help" for examples.')],
          state,
        };
      }
    case "retry": {
      const n = state.lastMisses.length;
      if (!n) return { lines: [dim("No mistakes to retry.")], state };
      const again = shuffle(state.lastMisses, deps.random).map((q) =>
        q.choices ? { ...q, choices: shuffle(q.choices, deps.random) } : q,
      );
      return begin(
        again,
        `RETRY · ${n} question${n > 1 ? "s" : ""}`,
        state,
        null,
      );
    }
    case "lookup":
      return { lines: lookup(args.join(" ")), state };
    case "list":
    case "ls":
      return { lines: list(args.join(" ")), state };
    case "stats":
      return { lines: stats(lower[0] ?? "", deps), state };
    case "hint":
    case "quit":
    case "exit":
      return {
        lines: [dim('No quiz is running. Type "/start" to begin.')],
        state,
      };
    case "sudo":
      return {
        lines: [
          err(
            "guest is not in the sudoers file. This incident will be reported.",
          ),
        ],
        state,
      };
    case "whoami":
      return { lines: [out("a future geography champion")], state };
    default:
      return {
        lines: [
          err(`command not found: ${cmd}`),
          dim('Type "/help" to see the commands.'),
        ],
        state,
      };
  }
}

/** Tab completion for command names and `/start` flags. */
export function complete(input: string, state: ShellState): string | null {
  const only = (options: string[], typed: string) => {
    const hits = options.filter((o) => o.startsWith(typed.toLowerCase()));
    return hits.length === 1 ? hits[0] : null;
  };
  const busy = state.quiz !== null || state.setup !== null;
  const words = input.split(" ");
  const last = words[words.length - 1];

  if (words.length === 1) {
    const typed = last.replace(/^\//, "");
    const hit =
      typed &&
      only(
        busy ? (state.quiz ? QUIZ_COMMANDS : SETUP_COMMANDS) : COMMANDS,
        typed,
      );
    if (!hit) return null;
    return busy ? `/${hit}` : `/${hit} `;
  }
  if (!busy && /^\/?start$/i.test(words[0]) && last.startsWith("--")) {
    const hit = only(FLAGS, last);
    return hit && [...words.slice(0, -1), hit, ""].join(" ");
  }
  return null;
}
