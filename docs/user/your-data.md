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

## Three tables

| Table | One row is | For |
|---|---|---|
| **Habitons** | one execution of a habit: a glass of water, 1000 words, 43 seconds of dead hang | what happened, and when |
| **Progress** | one habit in one day, or in one week or month if that is how its goal is meant | how it went, and comparing habits. Days without are in there as well, with a 0 |
| **Habits** | one habit, as it is today | what it is about, and its goal |

They fit together by `habitId`. All fields, the rules behind them and many examples are in the [data contract](../../contract/data.md). The most important ones:

| Field | Meaning |
|---|---|
| `day` | the day it belongs to, always there |
| `endedAt` | the exact time, with the distance to UTC. Empty if nobody remembers |
| `duration` | seconds |
| `count`, `unit` | how many, and of what |
| `onTarget` | whether the target was reached. Empty if there was none |
| `status` | `finished`, or `canceled` if you called it off |
| `aim` | `track`, `build` or `break` |

## CSV, for spreadsheets

In the web app: **Log**, then **Download**. Or from a terminal:

```sh
curl -O https://habitpuck.example.org/api/data/v1/progress.csv
```

The columns are separated by commas. If your computer uses a decimal comma, as in Germany, a double click puts everything into one column. In Excel, take **Data → From Text/CSV** instead and choose the comma.

To see whether two habits go together, start with **Progress**: a pivot table with `start` as rows, `habit` as columns and `done` as values. Days on which nothing happened are in there, and without them no comparison is right.

## JSON, for programs

```sh
# everything
curl https://habitpuck.example.org/api/data/v1/habitons.json
# only some days
curl "https://habitpuck.example.org/api/data/v1/habitons.json?from=2027-01-01&to=2027-01-31"
```

For example, how many minutes you meditated in January:

```sh
curl -s "https://habitpuck.example.org/api/data/v1/habitons.json?from=2027-01-01&to=2027-01-31" |
  jq 'map(select(.habitId == "meditation" and .status == "finished") | .duration) | add / 60'
```

**Grafana** reads the same addresses with the [Infinity](https://grafana.com/grafana/plugins/yesoreyeram-infinity-datasource/) data source. Take `start` or `day` as time. **R** reads the CSV with `read_csv()`.

`id` is unique, so you can fetch everything again without having anything twice.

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
sqlite3 copy.db "SELECT day, count(*) FROM habitons GROUP BY day ORDER BY day DESC LIMIT 7"
```

## What you can rely on

- **Everything under `/api/data/v1/`:** fields keep their name and meaning, new ones may be added. The [data contract](../../contract/data.md) guarantees that.
- **Up to version 0.1.1** the addresses were `/api/export.csv` and `/api/export.json`. They are gone, and nothing is lost: the whole log is in the new tables.
- **`/api/state` and the tables of the database** belong to the web app. They can change with any version. If you build on them, pin the version of the image.
- **Only these addresses are meant for reading.** Others under `/api/` change something, and there is no login that would stop you.
- **Scripts on other web pages cannot read them.** Browsers block that, and we leave it that way, because there is no login.
