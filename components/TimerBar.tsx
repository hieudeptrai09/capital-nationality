import { useEffect, useState } from "react";

const WIDTH = 24; // fits a 320px screen
const SPINNER = [..."⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"];
const FRAME_MS = 80;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * An npm-install-style bar that fills up as the time of a quiz runs out.
 * Mount it when the quiz starts: that is what it counts from.
 */
export default function TimerBar({ endsAt }: { endsAt: number }) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), FRAME_MS);
    return () => clearInterval(id);
  }, []);

  const left = Math.max(0, endsAt - now);
  const seconds = Math.ceil(left / 1000);
  const filled = Math.round(WIDTH * (1 - left / Math.max(1, endsAt - startedAt)));
  const frame = Math.floor((now - startedAt) / FRAME_MS) % SPINNER.length;

  return (
    // aria-live is off because the terminal around it is a live region.
    <div
      role="timer"
      aria-live="off"
      className={`mt-2 font-bold whitespace-pre tabular-nums select-none ${seconds <= 10 ? "text-term-err" : "text-term-accent"}`}
    >
      <span aria-hidden>
        [{"#".repeat(filled)}
        <span className="opacity-40">{".".repeat(WIDTH - filled)}</span>]{" "}
        <span className="inline-block w-[2ch]">{SPINNER[frame]}</span>
      </span>
      {clock(seconds)}
    </div>
  );
}
