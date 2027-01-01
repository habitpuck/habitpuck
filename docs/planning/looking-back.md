# Looking back

How finished habits are stored, and what the web app will make of them. Decided in [E-48](decisions.md#e-48-the-log-is-a-database-and-the-web-app-evaluates-it), built in [M3](roadmap.md#m3-looking-back). So far only the storage, a simple list and a [year to try it with](#a-year-to-try-it-with) exist.

## How it is stored

**One row per finished set, in SQLite.** That is a database that reads like a spreadsheet. The table and the calendar are two views of the same rows, not two ways to store them.

| Column | Example | Why |
|---|---|---|
| `id` | a UUID, made by the puck | nothing is counted twice |
| `user_id`, `habit_id` | `u1`, `write` | the habit can be renamed, the id stays |
| `finished_at` | `2027-03-14T21:40:00+01:00` | with offset, so the time of day is right even after travelling |
| `local_day` | `2027-03-14` | the day it counted for |
| `value`, `mode`, `unit` | `1040`, `count`, `words` | what it was. Stays as it was when the habit changes |
| `target` | `1000` | what it was measured against at the time |
| `finished` | yes | the answer to "Did you finish?" |
| `ended_by`, `device_id` | `user`, the puck in the kitchen | where it came from, empty if entered in the browser |

Three rules keep this useful for many years:

1. **Store what happened, calculate everything else.** Completions, streaks, months and records come from the rows whenever someone looks. There are no stored totals that could be wrong, and a correction works everywhere at once. Fifteen sets a day are about 5,500 rows a year. Even with ten years in the file, the months of a year are added up in about 5 ms.
2. **A row must be readable on its own.** That is why it carries unit and target. Goals are stored with the day from which they apply, so March is judged by the goal of March.
3. **What a habit is about may change afterwards.** Domain and kind are read from the habit. If you move "Violin" from *Other* to *Creative*, the past moves too, because you have only corrected a label.

**Not chosen:** a spreadsheet or Markdown files as the store. Both are good to read and bad to write to from several pucks at once. They are what comes out, not what is behind it.

**Not stored yet:** notes on a set, and days off such as holidays or illness. Both can be added without touching old rows. Days off are needed before the first streak is judged over a summer ([question 14](open-questions.md)).

## What the web app shows

| View | Answers |
|---|---|
| **Table** | What exactly did I do? Sort, filter, correct, add |
| **Calendar** | When? A month with a mark per habit and day, a year at a glance. A day opens its sets |
| **Habit** | How is this one going? Share of goals met, amount per week, time of day, longest streak, best month |
| **Domain** | What did I spend my time on? Per domain and kind |
| **Month** | How was March? What was done, compared with the months before |
| **Insights** | Best month, longest streak, best weekday, usual time, personal records |
| **Year in review** | What was 2027 made of? A few pages to leaf through, each one can be saved as a picture |

## Rules for numbers

- **Only add what belongs together.** Minutes to minutes, words to words. Across different units only the share of goals met is comparable.
- **No conclusion from too little.** "Best month" needs at least three complete months, "best weekday" at least eight weeks. Before that the page says what is still missing.
- **Describe, do not explain.** "You read most often on Sundays" is a fact. "Reading helps you sleep" is not in the data.
- **No verdict.** A weak month is shown like any other. No score across domains, no red, no comparison with other people.
- **Never colour alone.** Every chart can also be read as a table.
- **The year stays at home.** The review is made in the browser from your own data. Nothing leaves the container unless you save a picture and send it.

**Habits to avoid** are read the other way round. Every row is a time it happened, so the interesting days are the ones without a row: how long ago, the longest time without, months within the limit. A month without any row is not "0% done" but simply a month without.

## A year to try it with

Choose **Demo** in the settings, and back again when you have seen enough. It has a made-up 2026 and a test puck, in a database of its own. Without Docker, `npm run demo` in `web/` starts with it right away.

| Habit | What the data has |
|---|---|
| Creative writing | 300 days with 1000 words each. Two weeks of holidays, otherwise gaps here and there |
| Plank, 60 s | 250 days, 213 of them successful. The other 37 were stopped early or answered with no, more often at the start of the year |
| Meditation, 10 min | 29 days, 21 of them in January and November, some months without any |
| Shoulder stretch, 2 min | 163 days, every second or third day, now and then two in a row |
| Alcohol, at most once a month | 9 Fridays or Saturdays, twice in July and in December |

751 rows, the same every time, so a test can say what the best month must be. The generator is [`demo.ts`](../../web/server/demo.ts). To start afresh, delete `habitpuck-demo.db*` in the data folder.

## Handing it on

After that come the outputs, see [M7](roadmap.md#m7-outputs). They all read the same rows.

| Goes to | How |
|---|---|
| Spreadsheet, scripts | CSV and JSON, works |
| Grafana | reads the JSON, or the SQLite file directly |
| Home Assistant | current state over MQTT |
| Obsidian | a Markdown file per day or month |
| Apple Health | only an app or a shortcut on the iPhone may write there. A shortcut could fetch the JSON ([question 15](open-questions.md)) |
