"use client";

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import {
  INITIAL_STATE,
  bannerLines,
  complete,
  emptyStats,
  execute,
  promptFor,
  timeUp,
  type Deps,
  type Line,
  type Result,
  type ShellState,
  type Stats,
} from "@/lib/shell";
import TimerBar from "./TimerBar";

interface Entry extends Line {
  id: number;
  /** Set on echoed input lines. */
  prompt?: string;
}

const STATS_KEY = "un-quiz:stats:v2";
const MAX_LINES = 3000;

function loadStats(): Stats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (raw) return { ...emptyStats(), ...JSON.parse(raw) };
  } catch {
    // storage unavailable or corrupt — start fresh
  }
  return emptyStats();
}

function saveStats(s: Stats) {
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(s));
  } catch {
    // ignore: stats are a convenience
  }
}

const deps: Deps = { random: () => Math.random(), now: () => Date.now(), loadStats, saveStats };

const INITIAL_LINES: Entry[] = bannerLines().map((l, id) => ({ ...l, id }));

const KIND_CLASS: Record<Line["kind"], string> = {
  out: "text-term-fg",
  dim: "text-term-dim",
  ok: "text-term-ok",
  err: "text-term-err",
  accent: "text-term-accent",
  q: "text-term-fg font-bold",
};

export default function Terminal() {
  const [lines, setLines] = useState<Entry[]>(INITIAL_LINES);
  const [shell, setShell] = useState<ShellState>(INITIAL_STATE);
  const [input, setInput] = useState("");
  const nextId = useRef(INITIAL_LINES.length);
  const history = useRef<string[]>([]);
  const historyPos = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const prompt = promptFor(shell);
  const endsAt = shell.quiz?.endsAt ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [lines]);

  function apply(result: Result, echo?: string) {
    const added: Entry[] = result.lines.map((l) => ({ ...l, id: nextId.current++ }));
    if (echo !== undefined) added.unshift({ id: nextId.current++, kind: "out", text: echo, prompt });
    setShell(result.state);
    setLines((prev) => (result.clear ? added : [...prev, ...added].slice(-MAX_LINES)));
  }

  const tick = useEffectEvent((end: number) => {
    if (Date.now() < end) return;
    apply(timeUp(shell, deps));
    setInput(""); // a half-typed answer must not become the next command
  });

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => tick(endsAt), 200);
    return () => clearInterval(id);
  }, [endsAt]);

  function submit() {
    const result = execute(input, shell, deps);
    const h = history.current;
    if (input.trim() && !shell.setup && h[h.length - 1] !== input) h.push(input);
    historyPos.current = h.length;
    apply(result, result.clear ? undefined : input);
    setInput("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const h = history.current;
    if (e.key === "Enter") {
      e.preventDefault();
      // Enter alone is an answer, so holding it must not burn through questions.
      if (!e.repeat) submit();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historyPos.current > 0) {
        historyPos.current--;
        setInput(h[historyPos.current]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyPos.current < h.length) {
        historyPos.current++;
        setInput(h[historyPos.current] ?? "");
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const done = complete(input, shell);
      if (done) setInput(done);
    } else if (e.key === "Escape") {
      setInput("");
    } else if (e.key.toLowerCase() === "l" && e.ctrlKey) {
      e.preventDefault();
      apply(execute("/clear", shell, deps));
    }
  }

  function focusInput() {
    if (window.getSelection()?.toString()) return; // let people copy text
    inputRef.current?.focus();
  }

  return (
    <div className="flex h-dvh flex-col bg-term-bg font-mono text-term-fg">
      <header className="flex shrink-0 items-center gap-2 border-b border-term-line px-4 py-2 text-xs text-term-dim select-none">
        <span className="size-3 rounded-full bg-term-line" />
        <span className="size-3 rounded-full bg-term-line" />
        <span className="size-3 rounded-full bg-term-line" />
        <span className="ml-2 truncate">guest@un-quiz: ~ — capitals · nationalities · demonyms</span>
      </header>

      <main
        onClick={focusInput}
        className="flex-1 overflow-y-auto px-4 py-3 text-[13px] leading-relaxed sm:text-sm"
        aria-live="polite"
      >
        {lines.map((l) => (
          <div key={l.id} className={`min-h-[1lh] whitespace-pre-wrap break-words ${KIND_CLASS[l.kind]}`}>
            {l.prompt !== undefined ? (
              <>
                <span className="text-term-dim">{l.prompt} </span>
                {l.text}
              </>
            ) : (
              l.text
            )}
          </div>
        ))}

        <div ref={bottomRef}>
          <div className="flex items-baseline">
            <label htmlFor="cmd" className="shrink-0 whitespace-pre text-term-dim">
              {prompt}{" "}
            </label>
            <input
              id="cmd"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              className="min-w-0 flex-1 bg-transparent text-base text-term-fg caret-term-fg outline-none sm:text-sm"
            />
          </div>
          {endsAt !== null && <TimerBar key={endsAt} endsAt={endsAt} />}
        </div>
      </main>
    </div>
  );
}
