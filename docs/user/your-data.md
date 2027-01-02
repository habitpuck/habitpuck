# Your data

Everything you record is in your own container, and you can take it out at any time. Nothing below needs a key. Whoever can open the web app can also read the data, see [Access](installation.md#access).

## Which way is the right one?

| You want to | Take |
|---|---|
| look at it in a spreadsheet | [CSV](#csv-for-spreadsheets) |
| work with it in a script or another program | [JSON](#json-for-programs) |
| show the state of today somewhere else, live | [the state](#live-what-is-going-on-right-now) |
| move to another server, or keep a backup | [the whole setup](installation.md#back-up-and-update) |
| ask questions in SQL | [the database](#the-database-itself) |

In the examples, `habitpuck.example.org` stands for the address of your HabitPuck.

## CSV, for spreadsheets

In the web app: **Log**, then **Download CSV**. Or from a terminal:

```sh
curl -o habitpuck.csv https://habitpuck.example.org/api/export.csv
```

You always get the whole log, newest first, one line for each habiton, each time you did something:

```text
day,finished_at,habit_id,habit,value,unit,target,counts,ended_by,puck
2026-12-31,2026-12-31T22:19:41+01:00,creative-writing,Creative writing,1000,words,1000,1,user,Test puck
```

| Column | Meaning |
|---|---|
| `day` | the day it belongs to, in your time zone |
| `finished_at` | the exact time, with the distance to UTC |
| `habit_id`, `habit` | the id never changes, the name is the one of today |
| `value`, `unit` | how much it was: seconds (`s`), or what you count. For ticking off it is 1, without a unit |
| `target` | what it had to reach at that time. Empty if there was no target |
| `counts` | 1 if it counts, 0 if it was too little or not finished |
| `ended_by` | `user` by hand, `target` when the time was up, `motion` when the puck was moved |
| `puck` | its name of today. Empty if the habiton was logged in the browser, or the puck is gone |

## JSON, for programs

```sh
# the whole log
curl https://habitpuck.example.org/api/export.json
# only some days
curl "https://habitpuck.example.org/api/sessions?from=2027-01-01&to=2027-01-31"
```

Both return a list with the same fields:

```json
{
  "id": "20260000-0000-4000-8000-ae63ca8d1d05",
  "habitId": "creative-writing",
  "finishedAt": "2026-12-31T22:19:41+01:00",
  "day": "2026-12-31",
  "value": 1000, "target": 1000, "unit": "words",
  "mode": "count",
  "endedBy": "user", "finished": true,
  "device": "Test puck"
}
```

`mode` says how it was recorded: `check`, `motion`, `count`, `countdown`, `stopwatch` or `interval`. `value` is in seconds for the last three. `finished` is the answer to "Did you finish?". A habiton counts if `finished` is true and `value` reaches `target`, or if there is no target. `id` is unique, so you can fetch the log again without having anything twice.

For example, how many minutes you did something in January:

```sh
curl -s "https://habitpuck.example.org/api/sessions?from=2027-01-01&to=2027-01-31" |
  jq 'map(select(.habitId == "meditation" and .finished) | .value) | add / 60'
```

## Live: what is going on right now

```sh
curl https://habitpuck.example.org/api/state
```

| Field | Content |
|---|---|
| `today` | the current day in your time zone |
| `habits` | every habit with its settings |
| `progress` | for each habit: `completions` in the current period, `lastCompleted` |
| `levels` | for each habit the [habit level](getting-started.md#3-how-is-it-going) of the last 30 days: `percent`, `withAttempts`, how many `periods` went into it, `full` ones among them, and the day of the `first` habiton |
| `pucks` | for each puck: name, `battery` in percent, `lastSync` |
| `server` | mode and settings |

Ask as often as you like, once a minute is plenty. A puck reports about five seconds after a tap, once it cannot be undone any more, and as soon as it has Wi-Fi.

There is nothing that calls *you* when something happens. That comes with MQTT and [Home Assistant](home-assistant.md) in [M7](../planning/roadmap.md#m7-outputs). You cannot read from a puck directly either: it only talks to your HabitPuck, and that is where its data is.

## The database itself

`habitpuck.db` in the data folder is an ordinary SQLite file. Work on a copy, and never write into it while HabitPuck runs.

```sh
sqlite3 habitpuck.db ".backup copy.db"
sqlite3 copy.db "SELECT local_day, count(*) FROM sessions GROUP BY local_day ORDER BY local_day DESC LIMIT 7"
```

## What you can rely on

- **CSV, and the JSON of the log:** they will change once more, and then stay. What is coming is agreed in the [data contract](../../contract/data.md): three tables that other programs can work with right away. It is the next thing we build. If you can wait, wait.
- **`/api/state` and the tables of the database** belong to the web app. They can change with any version. If you build on them, pin the version of the image.
- **Only these addresses are meant for reading.** Others under `/api/` change something, and there is no login that would stop you.
- **Scripts on other web pages cannot read them.** Browsers block that, and we leave it that way, because there is no login.
