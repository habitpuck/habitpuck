# The data

What leaves HabitPuck, and what it means. Every view in the web app and every other program starts from here. Agreed on 2027-01-02 ([E-73](../docs/planning/decisions.md#e-73-the-habiton-and-three-tables)). The shapes are in [data.yaml](data.yaml), and [examples/data/](examples/data/) has a few days that contain every case below.

## Three tables

| Table | One row is | Answers | Example |
|---|---|---|---|
| **Habitons** | one execution of a habit | What happened? | [JSON](examples/data/habitons.json), [CSV](examples/data/habitons.csv) |
| **Habits** | one habit, as it is today | What is it, since when, and what is the goal? | [JSON](examples/data/habits.json), [CSV](examples/data/habits.csv) |
| **Progress** | one habit in one day, week or month | How did it go? | [JSON](examples/data/progress.json), [CSV](examples/data/progress.csv) |

The first two are the truth. The third is a convenience, and anybody can calculate it from the other two. `web/tests/data.test.ts` does exactly that.

They are at `/api/data/v1/habitons`, `/api/data/v1/habits` and `/api/data/v1/progress`, each with `.json` or `.csv` at the end. `?from=2027-01-01&to=2027-01-31` cuts out some days, both included. Habitons come oldest first, and within a day those without a time come last. The web app uses the same addresses, so there is no second truth.

## Habitons

| Field | Meaning |
|---|---|
| `id` | never changes |
| `habitId`, `habit` | the id never changes, the name is the one of today |
| `domain`, `kind`, `aim` | what the habit is about, and whether somebody wants to `track`, `build` or `break` it. In every row, so that grouping needs no second table. Filled in with what the habit is today |
| `trackMode` | how it was tracked: `check`, `motion`, `count`, `countdown`, `stopwatch`, `interval` |
| `day` | the day it belongs to, always there |
| `startedAt`, `endedAt` | when it began and when it was over. A tap only has an end. Empty if nobody remembers |
| `loggedAt` | when somebody told HabitPuck |
| `duration` | seconds, without breaks |
| `count`, `unit` | how many, and of what |
| `onTarget` | whether this one was what the habit asked for. Empty if it asked for nothing |
| `status` | `finished` or `canceled` |
| `source`, `puck` | `puck` or `web`, and the name of the puck |
| `changedAt` | when somebody corrected it |

## Habits

| Field | Meaning |
|---|---|
| `habitId`, `habit`, `domain`, `kind`, `aim`, `trackMode`, `unit` | as above |
| `goal`, `period` | how often per `day`, `week` or `month`. With `break` it is the limit |
| `days`, `every` | only on these days, or again after so many days |
| `since`, `until` | the first day that matters, and the day it went to the archive |

## Progress

| Field | Meaning |
|---|---|
| `habitId`, `habit`, `domain`, `kind`, `aim` | as above |
| `period`, `start` | how long the row lasts, and its first day |
| `done`, `attempts` | how many habitons count, and how many were finished but not on target |
| `goal`, `onTarget` | what was asked for, and whether it was reached. With `break`: whether the limit was kept |
| `duration`, `count`, `unit` | the sum of everything finished, attempts too |

## Rules

1. **A habiton says what happened, not what it means.** It can be read on its own in ten years. Levels, months and comparisons are calculated.
2. **No row means it did not happen.** Whoever forgot to log something adds it later. HabitPuck cannot tell the two apart.
3. **One go is one habiton.** Three rounds of 60 seconds are one with 180, ten times 20 kg are one with 200 kg. Rounds belong together as long as no more than an hour lies between them. Three times a day are three habitons.
4. **`onTarget` exists twice, and the two are not the same.** In a habiton: was this one long enough, was it all rounds? In progress: was it often enough? A single glass of water cannot be eight glasses, so there it is empty.
5. **`onTarget` is about the plan, not about the feeling.** It was set on that day, with the target of that day, and nobody changes it but the user. The target itself is not kept. Whoever corrects an old habiton decides again.
6. **Canceled is not an attempt.** It was started and not carried through. It counts for nothing and carries no numbers. What is taken back within five seconds never becomes a habiton.
7. **The day follows the end.** A cigarette at twenty past midnight belongs to the new year, wherever the party began. Every time carries its offset, so the day is right when travelling, too.
8. **`loggedAt` is when somebody told us,** not when a puck handed it in. If it is later than the day, the habiton was added afterwards.
9. **The past is read with the habit of today** ([E-70](../docs/planning/decisions.md#e-70-habit-level-instead-of-streaks)). That goes for name, domain, kind, aim and goal. `trackMode`, `unit` and `onTarget` stay what they were.
10. **Progress has a row for every day, also for the empty ones,** from `since` on. A zero and a missing row are not the same to a program that compares habits.

## The cases it has to cover

Each of them is in the examples and has a test. A new field or a new idea has to leave all of them readable.

| Case | What says so |
|---|---|
| A cigarette on New Year's Eve | `aim` is `break`, only a moment, no `onTarget` |
| Another one at 0:20 | `day` is the new year |
| A dead hang of 43 seconds, 60 were planned | `duration` 43, `onTarget` false |
| Three rounds of 60 seconds | one habiton, `duration` 180, `onTarget` true. The time between start and end is longer |
| Two rounds of three | `duration` 120, `onTarget` false |
| 1000 words in the evening, added the next morning in the browser | `day` is yesterday, `loggedAt` today, no `endedAt`, `source` is `web` |
| Deep squat with a stopwatch, then the phone rang | `canceled`, start and end, no `duration` |
| Twelve minutes at the piano, no goal | `startedAt`, `endedAt`, `duration` 720, no `onTarget` |
| Eight glasses of water, six the next day | 14 habitons without `onTarget`. Progress says true, then false |
| Ten times 20 kg | `count` 200, `unit` kg |
| Migraine | `aim` is `track`. Days without one have no habiton, and a 0 in progress |
| The door of the fridge | `trackMode` is `motion` |
| Swearing, at most three times a day | progress is on target with two |
| Dental floss | a tap a day |
| Two times 25 minutes of work and a break | `duration` 3000, the break is not in it |
| A walk, added later: 25 minutes, no idea when | `duration` without `startedAt` and `endedAt` |
| 5.2 km by bike | `count` is a decimal |
| 1000 words confirmed, 480 written, corrected | `count` 480, `onTarget` false, `changedAt` |
| Reading past midnight in Helsinki | another offset, and the day there |
| The puck is gone | `source` is `puck`, without a name |
| Only on weekdays | no `goal` on Saturday |
| Every third day | on target as long as the last time is not too long ago |
| A habit that went to the archive | progress ends with `until` |

## What it cannot say

- **Why.** The phone call is gone, there are no notes. That could be added one day.
- **Roughly when.** There is a time or there is none, no "in the evening".
- **How it came about.** 200 kg may be 10 times 20 or 20 times 10. HabitPuck is not a gym companion.
- **How high the target was** back then, only whether it was reached.

## Using it elsewhere

Tried with the examples on 2027-01-02:

| Program | How | Good to know |
|---|---|---|
| R 4 with `readr` | `read_csv()` | every column gets the right type |
| Grafana 13 with the Infinity plugin | the JSON or the CSV by address | use `day` or `start` as time. Habitons that were added later have no `endedAt` and would be missing |
| A spreadsheet (LibreOffice, German and English) | import the CSV, comma, UTF-8 | days are real dates, times arrive as text. With a decimal comma in your settings, 5.2 arrives as text as well, so choose English as the language of the import |

Excel reads CSV with the separator of your system. Where that is a semicolon, as in Germany, a double click puts everything into one column. **Data, From Text/CSV** lets you choose.

To compare habits, start with progress. It is the only table in which a day without coffee is a 0.

## Formats and versions

- **JSON:** a list of objects. Every field is always there, `null` if it is empty.
- **CSV:** UTF-8, comma, a header. Empty is empty, `onTarget` is 1 or 0, because every program can add that up.
- **New fields and new values may come,** at the end and at any time. Ignore what you do not know. Nothing gets a new name or a new meaning. If that is ever needed, there will be a `v2` next to it.
