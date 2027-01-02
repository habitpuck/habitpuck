# AGENTS.md

HabitPuck is a simple but powerful habit tracker for the home: a device with a touchscreen (the puck, on ESP32 boards first) and a web app in a single Docker container, where you set up pucks and their habits, which stores the history and shows what became of it. Other programs such as Home Assistant can read along.

**The [mission](docs/what-is-habitpuck.md) stands above everything in this repo.** Tracking comes first, nobody is judged, and all data gets out. The maintainer wrote its core, so do not change it unless he asks for it. An idea that fails its [test](docs/what-is-habitpuck.md#the-test-for-every-idea) is not built, and neither is a compromise of it.

**Four pillars:** building and breaking habits are the goals, track and review are the ways to get there. Even so, HabitPuck is first of all a helper for tracking. That stays in front, in the product and in every text about it, and just tracking is a complete use. The words are fixed, in code, texts and docs: the feature is called **review**, not insights. We help people generate insights, we do not hand them out: the app lays out the log, the user draws the conclusions. **Track**, not monitoring. **Habit to avoid**, not bad habit. Reasons: [pillars.md](https://github.com/habitpuck/research/blob/main/pillars.md) in the research repo.

**Status:** First versions are out. Web app, sync, reminders, the virtual puck and the review of a single habit work. Firmware for the real device, MQTT and setup over USB are missing. See the [roadmap](docs/planning/roadmap.md).

## Where things are

| Path | Content |
|---|---|
| `contract/` | Interfaces between web, puck and other programs, with examples |
| Root | `Dockerfile`, `compose.yaml`, `.env.example` |
| `scripts/` | Check everything, build the simulator, test the core, update the server |
| `e2e/` | Tests in a real browser |
| `.github/` | The same checks for every pull request |
| `design/` | Colours, fonts and icons for web and puck |
| `locales/` | All visible texts, one file per language |
| `library/` | Habits to pick from |
| `web/` | Web app: setup of pucks and habits, device API, log. `shared/` holds the rules for server and browser |
| `firmware/` | Puck software for ESP32 and simulator |
| `docs/planning/` | Requirements, architecture, decisions, roadmap, open questions |
| `docs/user/` | Guide for people who use HabitPuck |

## Read before you start

- Always: the [mission](docs/what-is-habitpuck.md), [requirements.md](docs/planning/requirements.md) and the current milestone in the [roadmap](docs/planning/roadmap.md)
- What describes a habit, colours, examples: [taxonomy.md](docs/planning/taxonomy.md)
- The review, from the log to the year: [looking-back.md](docs/planning/looking-back.md)
- Tests: [testing.md](docs/planning/testing.md)
- Structure: [architecture.md](docs/planning/architecture.md) and [decisions.md](docs/planning/decisions.md). Only the last section of the first is about plans, everything before it exists
- What a habiton consists of, and everything that leaves HabitPuck: [data contract](contract/data.md). It is meant to last, so change it only if the maintainer agrees, and add a case to the examples
- Sync, USB or MQTT: [contract/](contract/README.md)
- Anything touching the device: [hardware.md](docs/planning/hardware.md)
- Habit level, reminders, wording: [evidence](https://github.com/habitpuck/research/blob/main/evidence.md) and [reasons](https://github.com/habitpuck/research/blob/main/decisions.md) in the research repo

## Fixed rules

1. **One container.** The web app runs in exactly one Docker container with one volume. No second database, no worker, no bundled MQTT broker.
2. **Data flows one way.** Configuration only goes from server to puck, finished sets (habitons) only from puck to server. The puck never changes habits.
3. **The puck works offline.** No screen may wait for Wi-Fi or server. Sets are stored locally first, then sent.
4. **We own the raw log.** Every habiton is in the container's SQLite file. Home Assistant and others get a copy and are never the source. Data flows out, never in: no import from other trackers, and no other program can tick something off. Only a puck and the web app write to the log.
5. **The web app has two jobs:** managing pucks and their habits, and the review. The page of a puck stays about today. Everything about the past is calculated from the log, there are no stored totals. Rules for charts and numbers: [looking-back.md](docs/planning/looking-back.md#rules-for-numbers).
6. **Outputs are modules.** Each can be switched off, and everything else runs without it. Only the Home Assistant module knows about Home Assistant.
7. **Device code stays in `firmware/boards/`.** `core/` and `ui/` include neither ESP-IDF nor board libraries.
8. **The virtual puck is a board.** It uses the same `core/` and `ui/` as the device. The puck's interface is never rebuilt in JavaScript.
9. **Contract first, then code.** Interface changes start in `contract/`, with an example. Web and firmware follow in the same commit.
10. **No secrets and no private hostnames in the repo.** Examples use `habitpuck.example.org`.
11. **Mind users and pucks.** Habits and sets belong to a user, a user can have several pucks, and a habit can be on all of them or only on some. For now there is exactly one user and no management, but no code may assume it stays that way. What a puck can do is found out once, during setup, and never a setting.
12. **Modules keep to themselves.** `web/shared/` knows neither server nor browser, the two never import from each other, and every table has one module that touches it. `web/tests/modules.test.ts` checks that.
13. **No visible text in code.** Every text is in `locales/en.json`, see [locales/README.md](locales/README.md). The server answers with codes, never with sentences.
14. **Mind the license.** Our code is under the EUPL-1.2. New dependencies and copied code may be under MIT, BSD, ISC, Apache-2.0, MPL-2.0 or, for fonts, OFL. Ask before adding anything else. Whatever ends up in the firmware, the image or the simulator goes into [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

## Language and style

- Everything in the repo is in English: docs, code, comments, commits, issues.
- English is also the source language of the product and the default. German is the first translation and uses "du".
- Tone of the product: friendly, short, never blaming. A missed goal is information, not a failure. Details in [requirements.md](docs/planning/requirements.md#tone).
- Conventional Commits with a scope: `feat(web): …`, `fix(firmware): …`, `docs(planning): …`.
- HabitPuck is for all kinds of habits. Examples in docs, tests and pictures come from different areas of life, not mainly from sport.
- Formatting is up to `npm run format`, nobody discusses it.
- **Colour is never the only sign of anything.** A choice also has a check mark, a state also has a word.
- As few dependencies as possible. A new library needs one sentence of reasoning in the commit.

## How to work

1. Pick one item from the current milestone and stay with it. Say which promise of the mission it serves, and which pillar. Everything serves the [three ways to use a puck](docs/planning/requirements.md#goal) first.
2. If a decision is missing, check [open-questions.md](docs/planning/open-questions.md). Every question comes with an assumption you can work with. Add new questions there.
3. To deviate from a decision, change `decisions.md` first and give the reason.
4. Keep docs and code in step, in the same commit. `web/tests/docs.test.ts` finds broken links and forgotten settings, but not a sentence that is no longer true.
5. Do not commit or push unless the maintainer asked for it.

**Something is done when**
- `scripts/check.sh` and, if anyone can see the change, `npm run e2e` pass,
- there is a test that would have failed without the change,
- the matching requirements are met,
- the examples in `contract/examples/` still match the schema,
- `docs/user/` describes what changed for users,
- the roadmap item is ticked.

Report anything that can only be checked on the real device (sleep, wake-up, battery, motion, vibration) as **untested** until someone has tried it there.

## Commands

| Purpose | Command |
|---|---|
| Prepare | `npm ci && (cd web && npm ci)` |
| Run the web app in development mode | `cd web && npm run dev`, then http://localhost:8080. Starts empty, also after every change to the server. Delete `web/data/habitpuck.ini` to see the first setup again |
| Run it with a made-up year | `cd web && npm run demo` |
| Run it for real, without Docker | `cd web && npm run build && npm start`, settings in `web/data/habitpuck.ini` |
| Run all checks except the browser | `scripts/check.sh` |
| Test in the browser | `npm run e2e`, once before `npx playwright install chromium` |
| Format everything | `npm run format` |
| Test server and logic | `cd web && npm test` |
| Check types | `cd web && npm run types` |
| Test the firmware core | `scripts/test-core.sh` |
| Rebuild the simulator | `scripts/build-sim.sh`, needs Emscripten |
| Check and regenerate texts | `node scripts/build-locales.mjs`, rebuild the simulator if `puck.*` changed |
| Add to the library | see [library/README.md](library/README.md) |
| Regenerate colours, icons, fonts | `cd design && npm ci && npm run build`, then rebuild the simulator |
| Start the container | `docker compose up -d --build` |
| Publish a release, only if the maintainer asked for it | `git tag v1.2.3 && git push origin v1.2.3`, once `main` is pushed, see [architecture.md](docs/planning/architecture.md#docker-and-operation) |

`web/ui/generated/`, `firmware/core/generated/`, `firmware/ui/generated/` and `web/ui/public/sim/` are generated but checked in, so working on the web app needs neither Emscripten nor the design tools. After changes to `firmware/core`, `firmware/ui`, `design` or `locales`, commit the regenerated files together with them.
