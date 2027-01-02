# Looking back

How finished habits are stored, and what the web app will make of them. Decided in [E-48](decisions.md#e-48-the-log-is-a-database-and-the-web-app-evaluates-it), built in [M3](roadmap.md#m3-looking-back). The storage, a simple list, the page of a habit and a [year to try it with](#a-year-to-try-it-with) exist. Everything else in the [table of views](#what-the-web-app-shows) is still to come.

## How it is stored

**One row per habiton, in SQLite.** That is a database that reads like a spreadsheet. The table and the calendar are two views of the same rows, not two ways to store them.

| Column | Example | Why |
|---|---|---|
| `id` | a UUID, made by the puck | nothing is counted twice |
| `user_id`, `habit_id` | `u1`, `write` | the habit can be renamed, the id stays |
| `track_mode` | `count` | how it was done, even if the habit changes |
| `day` | `2027-03-14` | the day it counts for, also if nobody remembers the time |
| `started_at`, `ended_at`, `logged_at` | `2027-03-14T21:40:00+01:00` | with offset, so the time of day is right even after travelling |
| `duration`, `count`, `unit` | `1040`, `words` | what it was, all rounds together |
| `on_target`, `status` | yes, `finished` | whether it was what the habit asked for on that day |
| `source`, `puck_id` | the puck in the kitchen | where it came from |
| `changed_at` | empty | when somebody corrected it |

These are the fields of the [data contract](../../contract/data.md), without what follows from the habit. What each of them means, and which cases they have to cover, is written there ([E-73](decisions.md#e-73-the-habiton-and-three-tables)).

Three rules keep this useful for many years:

1. **Store what happened, calculate everything else.** Completions, levels, months and records come from the rows whenever someone looks. There are no stored totals that could be wrong, and a correction works everywhere at once. Fifteen habitons a day are about 5,500 rows a year. Even with ten years in the file, the months of a year are added up in about 5 ms.
2. **A row must be readable on its own.** That is why it carries its unit and whether it was on target, by the target it had then. How often something should happen is a matter of today: the past is read with the habit as it is now, and former goals are not kept.
3. **What a habit is about may change afterwards.** Domain and kind are read from the habit. If you move "Violin" from *Other* to *Creative*, the past moves too, because you have only corrected a label.

**Not chosen:** a spreadsheet or Markdown files as the store. Both are good to read and bad to write to from several pucks at once. They are what comes out, not what is behind it.

**Not stored yet:** notes on a habiton, and days off such as holidays or illness. Both can be added without touching old rows. Days off matter once a level is read over a summer ([question 14](open-questions.md)).

## What the web app shows

| View | Answers |
|---|---|
| **Table** | What exactly did I do? Sort, filter, correct, add |
| **Calendar** | When? A month with a mark per habit and day, a year at a glance. A day opens its habitons |
| **Habit** | How is this one going? [Habit level](#habit-level), a calendar of 30, 60 or 90 days or of a year, other habits next to it. Later amount per week, time of day, best month |
| **Domain** | What did I spend my time on? Per domain and kind |
| **Month** | How was March? What was done, compared with the months before |
| **Patterns** | Best month, best weekday, usual time, personal records |
| **Year in review** | What was 2027 made of? A few pages to leaf through, each one can be saved as a picture |

**All of this together is the review,** and we do not call it insights. The app lays out your log so that your patterns become visible. What they mean is yours to say: the insights are the user's, the review is what we support.

## Rules for numbers

- **Only add what belongs together.** Minutes to minutes, words to words. Across different units only the share of goals met is comparable.
- **No conclusion from too little.** "Best month" needs at least three complete months, "best weekday" at least eight weeks. Before that the page says what is still missing.
- **Describe, do not explain.** "You read most often on Sundays" is a fact. "Reading helps you sleep" is not in the data.
- **No verdict.** A weak month is shown like any other. No score across domains, no red, no comparison with other people.
- **Never colour alone.** Every chart can also be read as a table.
- **The year stays at home.** The review is made in the browser from your own data. Nothing leaves the container unless you save a picture and send it.

**Habits to avoid** are read the other way round. Every row is a time it happened, so the interesting days are the ones without a row: how long ago, the longest time without, months within the limit. A month without any row is not "0% done" but simply a month without.

## Habit level

How much of a habit is it, from 0 to 100%? One number per habit for the last 30, 60 or 90 days ([E-70](decisions.md#e-70-habit-level-instead-of-streaks)). The code is `levelOf` in [`progress.ts`](../../web/shared/progress.ts).

**What was done, divided by what was due.** Six of eight glasses are 75% of that day. 26 of 30 evenings with the floss are 87%.

| Target | What goes into it |
|---|---|
| so often a day, week or month | the share of each day, week or month. More than the target does not count extra |
| only on some weekdays | only these days |
| every few days | the share of days on which the last time was not too long ago. Every four days instead of every three is about 75% |
| a habit to avoid | the share of days, weeks or months that went over the limit. Here the number should fall |
| none | the share of days on which it happened, and next to it the share of weeks |

- **The habit of today decides,** also about last month. Former goals are not remembered.
- **Attempts are a second number.** It is calculated as if every attempt had worked out: a habiton below its target, a "no" to "Did you finish?", or two of three rounds. Shown only if the habit has the option `attempts`.
- **A habiton that reached its target stays done,** even if the target is higher now. One that missed it is an attempt ([E-20](decisions.md#e-20-target-missed-means-not-done)).
- **The current day, week or month counts as soon as it is decided.** So this morning does not pull the number down.
- **Time before the first habiton counts as not done.** A new habit starts low and grows.
- **Whole weeks and months only,** and at least three of them, even if that is more than 30 days. Within a single month or year, a week belongs to where it ends.
- **A year starts with the month of the first habiton.** Before that nobody wrote anything down.
- **Always per habit, never for a whole person.** And no word next to it that says whether it is good.

## A year to try it with

Choose **Demo** in the settings, and back again when you have seen enough. It has a made-up 2026 and a test puck, in a database of its own. Without Docker, `npm run demo` in `web/` starts with it right away.

| Habit | What the data has |
|---|---|
| Creative writing | 300 days with 1000 words each. Two weeks of holidays, otherwise gaps here and there |
| Plank, 60 s, with attempts | 250 days, 213 of them successful. The other 37 were stopped early or answered with no, more often at the start of the year |
| Meditation, 10 min | 29 days, 21 of them in January and November, some months without any |
| Shoulder stretch, 2 min | 163 days, every second or third day, now and then two in a row |
| Alcohol, at most once a month | 9 Fridays or Saturdays, twice in July and in December |
| Coffee, no target | 318 days with one to four cups, far more often on days with writing. That is there to be found |
| Play piano, no target | 46 Sundays and 14 Wednesdays, 8 to 45 minutes each |

1493 rows, the same every time, so a test can say what the best month must be. The generator is [`demo.ts`](../../web/server/demo.ts). To start afresh, delete `habitpuck-demo.db*` in the data folder.

## Handing it on

After that come the outputs, see [M7](roadmap.md#m7-outputs). They all read the same rows.

| Goes to | How |
|---|---|
| Spreadsheet, scripts | CSV and JSON, works |
| Grafana | reads the JSON, or the SQLite file directly |
| Home Assistant | current state over MQTT |
| Obsidian | a Markdown file per day or month |
| Apple Health | only an app or a shortcut on the iPhone may write there. A shortcut could fetch the JSON ([question 15](open-questions.md)) |
