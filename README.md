# UN Quiz — capitals, nationalities & demonyms

A terminal-style web quiz for practising the English names of the 193 UN member states: their **capitals**, **nationality adjectives** ("Danish food") and **demonyms** ("He is a Dane").

Everything happens in a fake shell: type commands, press Enter, answer questions.

## Playing

Type `/start` to set up a quiz step by step, or pass flags to start right away:

```text
/start --question 1 --answer 2 --time 60     country → capital, against the clock
/start --question 1 --answer 2 --noques 10   country → capital, 10 questions
/start --choice yes --options 4              multiple choice, 4 options each
```

| Flag                | Meaning                                         |
| ------------------- | ----------------------------------------------- |
| `--question <1-4>`  | what you are shown                              |
| `--answer <1-4>`    | what you have to answer                         |
| `--choice <yes\|no>` | multiple choice or typed answers               |
| `--options <3-6>`   | options per multiple-choice question            |
| `--noques <10-30>`  | number of questions (default 20)                |
| `--time <30-90>`    | play against the clock instead, in seconds      |

Fields: `1` = country, `2` = capital, `3` = demonym, `4` = adjective. Demonym and adjective can't be paired with each other, and `--noques` and `--time` can't be used together.

### Other commands

| Command           | What it does                                          |
| ----------------- | ----------------------------------------------------- |
| `/retry`          | practise the questions you missed last round          |
| `/lookup <text>`  | look up a country, capital, demonym or adjective      |
| `/list [letter]`  | table of all countries, e.g. `/list s`                |
| `/stats [reset]`  | your all-time statistics (stored in the browser)      |
| `/clear`          | clear the screen (Ctrl+L)                             |
| `/help`           | list every command                                    |
| `/about`          | about the quiz                                        |

During a quiz: type the answer (or the option number) and press Enter, `/hint` shows the first letter, `/quit` ends early. Answers are checked on letters and spaces only — case, accents and punctuation are ignored. ↑/↓ browse history, Tab autocompletes.

Countries with several capitals, like South Africa, get one question per capital plus one where you name them all. Observer states (Vatican City, Palestine) are not included.

## Development

Built with Next.js 16, React 19 and Tailwind CSS 4.

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint
```

| Path                     | Contents                                         |
| ------------------------ | ------------------------------------------------ |
| `lib/countries.ts`       | the country data: names, capitals, adjectives, demonyms |
| `lib/quiz.ts`            | question generation and answer checking          |
| `lib/shell.ts`           | command parsing and everything the shell prints  |
| `components/Terminal.tsx`| the terminal UI, input handling and stats storage |
| `app/icon.svg`           | favicon; `app/apple-icon.tsx` renders the iOS icon |
