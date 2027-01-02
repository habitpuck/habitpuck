# Architecture

How HabitPuck is built today. What is planned but not there yet is only in the last section, [Where it is heading](#where-it-is-heading).

## Overview

```text
                    ┌───────────── one container ─────────────┐
 Browser ─────────► │ Interface                               │
                    │ Server ──── SQLite (/data/habitpuck.db) │
 Pucks ───────────► │ Device API                              │ ◄─── scripts, spreadsheets (CSV, JSON)
                    │ Virtual puck (runs in the browser)      │
                    └─────────────────────────────────────────┘
```

## Modules

| Module | Job | Code | Works |
|---|---|---|---|
| Onboarding | a puck says hello, tells what it can do, gets a name and a token | `web/server/pucks.ts`, `web/ui/src/pucks/`, `firmware/core/sync.cpp` | virtual pucks |
| Habits | track, target, remind | `web/server/habits.ts`, `web/ui/src/habits/` | yes |
| Library and files | pick habits, share them, take the whole setup along | `library/`, `web/server/setup.ts`, `web/ui/src/library/` | yes |
| Log | every [habiton](../../contract/data.md), once and for good | `web/server/log.ts`, `web/ui/src/log/` | yes |
| Looking back | what became of it | `web/shared/progress.ts` | state, habit level, calendar and a list |
| Outputs | hand data to other programs | `web/server/csv.ts` | CSV and JSON |
| Puck | the day, the course of a habiton, reminders | `firmware/core/`, `firmware/ui/` | yes |
| Boards | what a device brings along | `firmware/hal/`, `firmware/boards/` | the browser |

```text
web/
├── shared/        rules without browser, database or network: types, calendar, interval, progress
├── server/
│   ├── http.ts    finds the right handler, sends JSON and files
│   ├── app.ts     the list of calls
│   ├── store.ts   puts the modules together
│   ├── pucks.ts   hello, token, sync
│   ├── habits.ts  habits, order
│   ├── log.ts     the only place that writes habitons
│   └── setup.ts   the whole setup in and out
└── ui/src/        one folder per module: pucks, habits, library, log, common

library/           ideas to pick from, as data
```

Three rules keep them apart, and [`modules.test.ts`](../../web/tests/modules.test.ts) checks them:

1. `shared/` imports nothing from server or interface.
2. The interface never imports from the server, and the other way round.
3. Every table of the database belongs to one module. The others ask it.

What describes a habit is the same everywhere: domains, kinds and modes come from `design/tokens.json`, the shape of a habit from the [contract](../../contract/openapi.yaml). Tests keep server, web app, firmware and library in line with both.

## Who owns what

| Data | Source | Copy |
|---|---|---|
| Habits and settings | web app | puck |
| What a puck can do | puck, checked during setup | web app |
| Habitons | puck until the server confirms them, then the web app | none, others read the log |
| State | calculated by the web app from the log | puck |

Every kind of data flows in one direction only, so there are no conflicts to resolve.

**Why we keep the log despite Home Assistant:** By default Home Assistant deletes individual values after ten days and then only keeps [hourly values](https://www.home-assistant.io/docs/configuration/long-term-statistics/). It also only knows when a value arrived. Corrections, percentages over weeks and habitons from away need the exact log. The cost is one table.

## Web app

One process that serves the interface and the device API.

### Users and pucks

```text
 User 1 ── n habits, settings
      1 ── n habitons
      1 ── n pucks
```

| Table | Important |
|---|---|
| `users` | exactly one row for now, `u1`, with language and time zone |
| `devices` | the pucks, each belongs to a user. Name, board, what it can do, battery, last sync. Only the hash of the token is stored |
| `habits` | belong to a user. A habit may name the pucks that show it, otherwise all do. Since when there is one, and until when |
| `habitons` | one row for each, see [looking-back.md](looking-back.md#how-it-is-stored). The table is `STRICT` and refuses what the [data contract](../../contract/data.md) does |

**SQLite, and no database server.** Twenty years with 50 habitons a day are 365,000 rows and 95 MB. A year of them is added up in about 30 ms. One file is easy to back up, and nobody has to look after a second container. Other programs read the three tables of the contract, never the database, so it could still be replaced one day ([E-74](decisions.md#e-74-it-stays-sqlite)).

Pucks that say hello and are not added yet are only kept in memory. They disappear ten seconds after their last sign of life.

The token identifies the puck and through it the user. User management later adds login and interface but changes neither device API nor topics. With several pucks the server adds up all habitons. Every puck only gets the habits that are on it, with their common state.

### Server settings

The first match wins:

1. environment variable. An empty one counts as not set, so `compose.yaml` can hand on all of them
2. `habitpuck.ini` in the data folder
3. default in the code

The file does not exist until somebody saves the settings in the web app. As long as it is missing, the web app starts with the first setup: every setting, with `HP_URL` filled in from the address bar. Later the same form is under **Settings → Server**. Whoever prefers to write the file by hand skips the first setup.

`PUT /api/server` checks the values, writes the file and uses them at once. Only the lines of the settings change, comments stay. What a variable sets is shown but cannot be changed. If the mode changes, the server closes one database and opens the other, no restart needed. Only `HP_PORT` waits for the next start.

On start, a value that makes no sense stops the server with a sentence that says why. A name it does not know is only pointed out.

| Setting | Default | Meaning |
|---|---|---|
| `HP_MODE` | `production` | `production`, `demo` or `development` |
| `HP_URL` | empty | where pucks find the web app, without a path. An IP address gets its `http://` by itself. For the setup of real pucks ([E-56](decisions.md#e-56-the-server-address-comes-from-the-browser)) |
| `HP_SINGLEUSER` | `true` | `false` is refused until there is user management (N-03) |
| `HP_VIRTUAL_PUCKS` | `true` | `false` refuses new pucks with `board: sim`. Always `true` in demo and development |
| `HP_PORT` | `8080` | port. The image sets it, so in a container only `HP_DOCKER_PORT` matters |
| `HP_DATA_DIR` | `data`, in the container `/data` | folder for database and `habitpuck.ini`. Only as a variable |

`compose.yaml` also reads `HP_DOCKER_PORT` and `HP_DOCKER_DATA`, for the port and the folder on the host. The container never sees them.

**Modes.** `habitpuck.db` is production, `habitpuck-demo.db` and `habitpuck-development.db` are the others. Development deletes its file at every start, and because of the names it can only ever be its own. The demo fills its file if it is empty. Its test puck waits for a device, and the first browser that opens the page becomes that device, without a code to compare. The virtual pucks of a browser are kept apart by mode as well ([`virtual.ts`](../../web/ui/src/pucks/virtual.ts)).

Habits and personal settings belong in the database, not here, because they belong to the user. Why it is like this: [E-63](decisions.md#e-63-one-settings-file-three-modes) and [E-64](decisions.md#e-64-the-first-visit-sets-up-the-server).

### Access

No login. The web app is meant for the home network or a VPN and must not be open to the internet. The device API still requires a token.

## Docker and operation

`Dockerfile`, `compose.yaml` and `.env.example` are in the root, so `docker compose` works without further arguments. The real `.env` sits next to them and is excluded from Git.

`compose.yaml` runs the ready-made image, so this one file is all that somebody has to download. In a clone, Docker also reads `compose.override.yaml`, which builds the image from the source instead. Unraid does not use compose files, it has a template of its own: [`unraid/habitpuck.xml`](../../unraid/habitpuck.xml).

**Releases.** GitHub builds the image and serves it at `ghcr.io/habitpuck/habitpuck` ([E-65](decisions.md#e-65-github-builds-and-serves-the-image)). Pushing a tag such as `v1.2.3` starts [`release.yml`](../../.github/workflows/release.yml): first every check, then one image for Intel, AMD and ARM, published as `1.2.3` and as `latest`. Nothing else publishes anything.

The image is public, so nobody needs an account to download it. A new image under another name would start out private. The maintainer can change that in the organization under **Packages → (name) → Package settings → Change visibility**.

**No way back.** A new version may change the database, and an older one cannot read it afterwards.

`scripts/update.sh` is for a server that builds from the source. It runs on the Docker host, by hand at first, later from cron:

1. take a lock, so two runs never work at the same time
2. `git pull --ff-only`, stop at once if there is nothing new
3. build the image. If that fails, the old container keeps running
4. restart the container and wait for `/healthz`, otherwise end with an error

The server fetches the code itself. Git server and CI need no access to it. A read-only deploy key is enough.

## Firmware

```text
 boards/<board> ──► ui ──► core ──► hal
        └──────── implements ────────▲
```

- **core** knows habits, the course of a habiton, the queue and the sync format. Plain C++, testable on any computer.
- **ui** draws the screens with LVGL. Positions and shapes depend on the diameter of the display. Fonts and icons do not, they exist for 466 pixels only.
- **hal** describes what a board has to provide: clock, storage, signal, battery, network, and what it can do. Display, touch and buttons are connected to LVGL and the core by the board itself.
- **boards** implements it. A board says what it found when it checked itself, and the interface adapts. The server is told once, during setup, and again after an update, see [E-35](decisions.md#e-35-a-puck-checks-what-it-can-do).

The core only says "done" and whether the user wants sound and vibration with it. Whether that becomes a gong, a ring of lights or a shaking picture in the browser is up to the board.

### Course of a habiton

```text
 Wheel ──► Ready? ──Go!──► Running ──► Did you finish? ──► Result ──► Wheel
                              │                               │
                              ├─ stopped early: an attempt    └─ undo
                              └─ swiped away: canceled
```

- `check` goes straight to the result, `count` asks for the number first. After five seconds a result that counts makes room for the wheel again.
- With a single habit to tick off again and again, the puck is a counter: no "Ready?", no result, one tap and the number goes up.
- Being moved ends a countdown or stopwatch that asks for it. With `check` there is nothing to end, so every movement is a habiton of its own.
- A stopwatch has no end of its own, so there is no question. Stopping it is the answer.
- Several rounds become one habiton. Until the last one it waits apart from the queue (`open_`). If nobody comes back for an hour, it goes into the log as an attempt (`expire()`). Undo takes back one round.
- What waits for an answer is saved apart from the queue as well. It survives sleep and a restart, and is only sent once it is answered.
- Interval timers are plain arithmetic: `Interval::at(ms)` says which round and step it is. The rule for the length exists twice, in `firmware/core/interval.cpp` and `web/shared/interval.ts`, and both are tested with the same numbers.

### Reminders

The core works them out from the habits it has stored, so they need neither Wi-Fi nor server. `App::nextReminder()` names the next time. A board that sleeps sets the alarm of its clock chip to it, wakes up and calls `tick()`. Rules: [E-36](decisions.md#e-36-reminders-per-habit).

### Saying hello

```text
 Puck                                 Server                      Browser
  │ announce: code 4711, abilities ───► │                            │
  │ ◄─────────────────────── waiting    │ ◄──────── who is there?    │
  │        … every few seconds …        │ ────────► "AMOLED", 4711   │
  │                                     │ ◄──────── add it, "Kitchen"│
  │ announce ─────────────────────────► │                            │
  │ ◄────────── accepted, with token    │                            │
  │ sync ─────────────────────────────► │                            │
```

If the server answers a sync with 401, the puck forgets its token, keeps its queue and says hello again.

### Sync

**When switched on or woken up,** the puck shows what it has stored at once. In the background it contacts the server, sends what is pending and states the revision of its configuration. If that is outdated, the new one comes in the same answer. What is running is never changed by this.

**After a habiton:**

1. Write it to flash at once, with an id of its own.
2. Wait for the time to undo (5 seconds).
3. Wi-Fi on, one call to `/api/device/v1/sync`, Wi-Fi off.
4. Remove confirmed habitons from the queue, apply a new configuration.
5. If something fails: keep the queue and try again on the next wake-up. The user only notices a small symbol.

Without a server the puck keeps counting by itself and starts at zero again on a new day, week or month.

**Time:** The server sends `serverTime` with every answer. So far the puck ignores it, because the browser always knows the time. See [Boards](#boards).

## Localization

```text
locales/en.json ──┬──► web app   web/ui/generated/locales.ts
locales/de.json ──┘──► firmware  firmware/ui/generated/strings.h, all languages compiled in
```

- **One catalogue per language for both sides**, like `design/`. Translators edit one file and see the whole product. Keys say where a text appears, e.g. `puck.result.short` or `web.today.open`.
- **English is the source and the default.** `scripts/build-locales.mjs` writes both files and reports missing, unused or broken texts. Missing ones show up in English.
- **The language belongs to the user** and reaches the puck as part of its configuration.
- **The server sends codes, not sentences.** This applies to errors, to the device API and to the messages during USB setup.
- **Formatting:** the browser takes dates, weekdays, numbers and plurals from `Intl`. The puck has no such library, so its texts avoid plurals: "2 of 3 today".
- **Whole sentences with placeholders**, never glued together from parts. Word order differs between languages.
- **Characters:** the fonts on the puck cover Western European languages. The script reports a character they lack. Names in other scripts are a limit for now.
- **Not translated:** habit names, ids, topics, CSV column names.

## Virtual puck

The virtual puck, or simulator, is the board `boards/sim`, built to WebAssembly with Emscripten. Its two buttons can always be pressed. In development mode there are also controls for moving it, battery, Wi-Fi and fast-forward, which only speeds up what is running.

Up to six of them can live in one browser, each with a storage of its own ([`virtual.ts`](../../web/ui/src/pucks/virtual.ts)). All keep running, so their reminders and syncs go on while another one is in use.

It says hello as `board: sim`, and the server treats it like any other puck. Its storage is that of the browser, so it exists in one browser only. If the server does not know it any more, e.g. after switching to another database, the next visit clears it away. If it still has habitons to hand in, it stays and waits to be added again. Development mode uses a database of its own, so test data never ends up in the real log.

**Limits:** Reminders only come while the page is open, and browsers allow sound only after the first click. Sleep, power consumption, vibration and motion sensor only show on the device.

## Tests

What is tested on which level, and how to run it: [testing.md](testing.md).

## Where it is heading

Checked against requirements and roadmap on 2027-01-01. The base holds: one container, the contract in the middle, one program for every puck, the log as the only truth. What follows are the places where the next milestones need more.

### Setup over USB

Everything up to the name of the puck happens in one go, on a cable: install the firmware, hand over Wi-Fi and server address, check what the board can do. After that the cable is only for charging. Order, browsers and limits: [E-59](decisions.md#e-59-usb-once-wi-fi-from-then-on), messages: [usb-provisioning.md](../../contract/usb-provisioning.md).

For the server nothing changes. The puck still says hello, only that the browser already knows from the cable which one it is. So the web app needs one more way in next to the virtual puck, and a folder in the image with the firmware for each board.

### Looking back

The habit level shows the way: a plain function over rows of the log in `shared/`, used by the browser for its pages and by the server for the list and for outputs, so both get the same number. What else is to come, such as the months of all habits, belongs there as well. The log can be asked for by period, with `GET /api/data/v1/habitons.json?from=…&to=…`, and the web app reads the same address as everybody else. Speed is no worry: with 15 habitons a day for ten years, the state of today takes about 0.1 s to calculate.

### Outputs

`log.ts` and `habits.ts` will announce what happened after it is stored: habiton stored, habiton deleted, habits changed, new period. A module in `outputs/` reacts to it. If one fails, neither sync nor other modules are affected.

| Way | For | When |
|---|---|---|
| CSV and JSON | Grafana, spreadsheets, R, scripts | works, see the [data contract](../../contract/data.md) |
| MQTT, neutral topics | anything that speaks MQTT | M7 |
| Home Assistant, on top of MQTT | entities by themselves | M7 |
| Markdown files | Obsidian | M7 |

MQTT and Home Assistant show the present. Anything that looks back reads the log.

Their settings come with them: `HP_MQTT_ENABLED` (`false`), `HP_MQTT_URL` (e.g. `mqtt://user:pass@broker:1883`) and `HP_HOME_ASSISTANT` (`true`), or the same in the interface, next to the other settings. Whatever a variable sets is shown there but cannot be changed, passwords are never shown, and changes apply without a restart.

### Boards

The split into `core`, `ui` and `boards` holds. Three things are missing before the first real device:

- **Setting the clock.** The core has to pass `serverTime` on, and `Hal` needs a function for it. If a puck has no valid time, e.g. after an empty battery, it records the distance to the next sync and works out the time then. If that does not survive a power-off either, the time of the sync counts.
- **A second size.** Fonts and icons for 360 pixels, and a virtual puck that can take that size. Then the screens of all four boards can be judged without a device.
- **Version numbers.** The firmware says 0.1.0 forever, and the web app does not say its version at all. Web app, firmware and setup file need one common number.

### The phone as a puck

The virtual puck already runs in the browser of a phone, but as a picture inside the web app. To be a puck of its own it needs a page of its own: full screen, installable, starting without a network. For the server it is just another board that says hello, so nothing changes there. See [E-55](decisions.md#e-55-the-phone-as-a-puck).

| | Web app on the home screen (PWA) | Native shell around the same program |
|---|---|---|
| Tick off, timers, offline | yes | yes |
| Display stays on while the clock runs | yes, on iPhones from [iOS 18.4](https://firt.dev/notes/pwa-ios/) | yes |
| Vibration | Android yes, iPhone [no](https://firt.dev/notes/pwa-ios/) | yes |
| Reminders | only as a push message from the server, on iPhones only once it is [on the home screen](https://web.dev/blog/push-notifications-in-all-modern-browsers) | planned on the phone itself, also offline |
| Needs | HTTPS | app stores and a developer account |

Reminders are the catch. Browsers have no alarm of their own: the [interface for that](https://developer.chrome.com/docs/web-platform/notification-triggers) never got past a trial in Chrome. So the server would have to remind, over the push service of Google, Apple or Mozilla, and that breaks with "the puck does this alone, also without Wi-Fi".
