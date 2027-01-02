# Roadmap

Every milestone ends with something you can try. M1 to M3, M7 and M8 need no hardware. What gets in and what does not is decided by [our mission](../what-is-habitpuck.md).

## M0 Planning

- [x] Repo structure, `AGENTS.md`, requirements, architecture, draft user guide
- [x] Interfaces with examples
- [x] [Scientific background](https://github.com/habitpuck/research)
- [ ] Maintainer has gone through the [open questions](open-questions.md) and the proposed [decisions](decisions.md)

## M1 Skeleton and sync

**Result:** The container starts, and a call with `contract/examples/sync-request.json` ends up in the database.

- [x] `web/`: server, SQLite with migrations and the data model for users and pucks (B-03)
- [x] Root: `Dockerfile`, `compose.yaml`, `.env.example`, plus `scripts/update.sh` (B-01, B-02, B-07)
- [ ] Image built on the Docker host and checked behind the reverse proxy (B-04)
- [x] Settings from environment variable, `habitpuck.ini` and default, with a mode each for real use, demo and development (D-11, D-12, [E-63](decisions.md#e-63-one-settings-file-three-modes))
- [x] `/api/device/v1/sync` as in the contract, with tests for duplicate and unknown sets (S-03)
- [x] State of habits, with tests for day, week, month and daylight saving
- [x] `firmware/core/`: habits, all modes, queue, tests on the computer (S-01, S-02)
- [x] Check that the examples match the schema
- [x] Commands in `AGENTS.md`

## M2 Configuration and virtual puck

**Result:** Set up a virtual puck, pick a habit, do it on the puck, see it done in the browser.

- [x] Move all texts into language catalogues, English and German (L-01 to L-05)
- [x] First setup of the server, and the same settings later on ([E-64](decisions.md#e-64-the-first-visit-sets-up-the-server), O-12, O-14)
- [x] Setup of the first puck: choose, say hello with a code, self check, name (O-01, O-02, O-08, O-09, P-17)
- [x] The puck as start page, with its habits below (K-04, K-15, N-01)
- [x] Manage habits, language and time zone (K-01 to K-03, K-23)
- [x] Export and import of habits, library (K-08, K-09)
- [x] Form in three tabs: track, target, remind. The list says them in one line (K-02, K-21, G-05)
- [x] Rhythm, trigger, reminder and signal at the end, in core, virtual puck and form (K-10, K-11, K-14, P-04, P-12, P-18)
- [x] Several pucks, also virtual ones, and habits per puck (K-16, D-05, N-01, S-06)
- [x] The three ways to use a puck ([E-58](decisions.md#e-58-three-ways-to-use-a-puck-come-first)): a counter for one thing (P-23, P-24), six simple habits, six with targets and reminders
- [x] `firmware/ui/`: wheel, "Ready? Go!", all five modes, "Did you finish?", undo (P-01 to P-03, P-06, P-15, P-19 to P-21, P-25)
- [x] Units and interval timers (K-13, K-17)
- [x] Habits to avoid (K-18, P-22)
- [x] Design library `design/` for web and puck (G-01 to G-04)
- [x] `boards/sim` as virtual puck, with controls in development mode, out of sight until it is needed (D-01 to D-04, D-10)
- [ ] Log: deleting works, adding and changing are missing (K-05), see M3

## M3 Looking back

**High priority, under way.** **Result:** The web app shows what became of your habits: any day, any month, the whole year. Views and rules: [looking-back.md](looking-back.md).

**Groundwork:**

- [x] `web/shared/` for rules, a module each for pucks, habits and log, and a test that watches the borders ([E-52](decisions.md#e-52-modules-with-borders-in-one-process))
- [x] The log by period, not only the last 200 rows
- [x] The whole setup as a file, out and in (K-19, K-20, O-11, [E-53](decisions.md#e-53-the-whole-setup-as-a-file))
- [x] Ideas of the library as data in `library/` ([E-54](decisions.md#e-54-the-taxonomy-may-grow-but-never-breaks-a-file))
- [x] A puck holds 50 habits and no more, and a virtual puck with something to hand in is not cleared away (S-02)

**First, because the mission depends on it** ([E-69](decisions.md#e-69-the-mission-decides)):

- [x] Habit level from 0 to 100%, in the list and on the page of a habit, with attempts as an option, in place of streaks (R-16, R-17, [E-70](decisions.md#e-70-habit-level-instead-of-streaks))
- [x] The whole log as CSV and JSON, in the web app and for programs (A-05)
- [x] Their fields agreed in the [data contract](../../contract/data.md), with examples and tests for very different habits ([E-73](decisions.md#e-73-the-habiton-and-three-tables))

**The views:**

- [x] Log that will still be readable in ten years: unit, target and answer in every row (R-08, R-09)
- [x] Calendar and level read the past with the habit of today (R-14)
- [x] Page of a habit with a calendar of the last 30, 60 or 90 days ([E-67](decisions.md#e-67-a-click-looks-back-a-button-changes), G-06, G-07)
- [x] A calendar year of a habit, month by month with the level of each (R-18)
- [x] Other habits laid over the calendar, with how often they come together (R-19)
- [x] A year of made-up data for tests and for trying it out (D-06, [E-51](decisions.md#e-51-a-made-up-year))

Next, in this order:

- [ ] The data contract in the code (A-10, R-09): habitons instead of sessions in database, device API and firmware, all rounds as one, start and end, canceled, and since when there is a habit. Then the three tables as CSV and JSON
- [ ] The three tables as an Excel file (A-11)
- [ ] Table: sort, filter, correct, add (R-01, K-05). A day in a calendar opens its entries (R-15)
- [ ] Habits to avoid: days without, longest time without, months within the limit (R-11). Breaking a habit is a goal like building one, and has the least to look at so far
- [ ] Calendar of all habits: month and year (R-02)
- [ ] Days off (R-10)
- [ ] More on the page per habit, and one per domain (R-03, R-04)
- [ ] Months and patterns (R-05, R-06), with the rhythm you wanted next to the one you have (R-13)
- [ ] Year in review, ready before December 2027 (R-07)

## M4 Puck

**Result:** A week of daily life with the first real puck without losing a set. The other boards run every screen. Order and reasons: [E-71](decisions.md#e-71-four-boards-and-the-stopwatch-is-back).

**AMOLED 1.75, as soon as it arrives.** Everything here but the board itself counts for the StopWatch as well.

- [ ] Core sets the clock of the board from `serverTime`, tested without a device ([Boards](architecture.md#boards))
- [ ] Compare the wottzentic board with Waveshare's schematic, look for speaker and battery
- [ ] Display and touch run, with the CO5300 driver that both boards share
- [ ] `main/` and `boards/waveshare-amoled-1.75` with display, touch, buttons and sound (P-04, P-05)
- [ ] Partition table with room for two versions of the firmware, before anything is installed anywhere ([E-59](decisions.md#e-59-usb-once-wi-fi-from-then-on))

**StopWatch, the one that matters**

- [ ] Risks first: the two helper chips, sleep, wake-up by button, motion, touch and clock, battery level, sound and motor in a small test program
- [ ] `boards/m5stack-stopwatch`
- [ ] Self check of the board (P-17), reminders that wake the sleeping puck (P-12)
- [ ] Sleeping and syncing in daily life (P-09, P-10, S-04, S-05)
- [ ] Six or eight on a page, tried with a finger on all boards ([question 20](open-questions.md))
- [ ] Checklist for tests on the device, including three seconds from dark to ticked off
- [ ] Measure battery life and enter it in [hardware.md](hardware.md) (B-08)
- [ ] A week on the door of a fridge: do the magnets hold, and does it count (P-24)?

**LCD 1.85B**

- [ ] Which 1.85 is it? Compare with the pins in [hardware.md](hardware.md)
- [ ] Fonts and icons for 360 pixels, with the virtual puck in that size as a test (D-09)
- [ ] `boards/waveshare-lcd-1.85b`

**CrowPanel 1.46**

- [ ] Get the display to run, that is the risk
- [ ] `boards/crowpanel-1.46` with knob, and lights that take part in every signal ([E-40](decisions.md#e-40-reminder-and-signal-at-the-end-are-two-things))

Until M5, Wi-Fi and server address get into the firmware through a local file that is not in the repo. The token comes from the server.

## M5 Setup in the browser

**Result:** An empty puck is set up without a terminal.

One assistant from the cable to the first habit, see [E-59](decisions.md#e-59-usb-once-wi-fi-from-then-on):

- [ ] Install firmware from the browser, firmware is part of the image (O-05, B-05)
- [ ] Wi-Fi over USB as in the [contract](../../contract/usb-provisioning.md), with the server address filled in (O-03, O-04, O-06, O-10)
- [ ] Check of sound, vibration, lights and buttons together with the user, name or place, without a code (O-08, O-09)
- [ ] New firmware over Wi-Fi (B-06)
- [ ] Running on the home server, user guide checked against the real thing

## Going public

**When:** after a first successful [test run](../test-run.md). **Where:** [github.com/habitpuck](https://github.com/habitpuck)

- [x] Decide on the split: product, research and website in three repos (E-31)
- [x] License, name and logo, notices for bundled third-party work (E-29)
- [x] Contribution guide, including how to add a language
- [ ] Test run passed
- [x] Push as one fresh commit, so the old history stays private (E-23)
- [x] Workflow that builds the image for Intel, AMD and ARM and serves it on `ghcr.io` ([E-65](decisions.md#e-65-github-builds-and-serves-the-image), B-11)
- [x] Guide for Docker, Synology and Unraid on the website, template for Unraid (B-12)
- [x] First release, and the image is [public](architecture.md#docker-and-operation)
- [x] `v0.1.1` with habit level, attempts, calendar years and comparing habits
- [ ] Try the guide on a real Synology and a real Unraid server
- [x] [Our mission](../what-is-habitpuck.md), and [how to get at your data](../user/your-data.md)
- [ ] Wherever we present HabitPuck, we say that it is ours
- [ ] Submit the template to Unraid's Community Apps, so that nobody needs the terminal. It wants a `ca_profile.xml` in the root
- [x] Tests on every level, linter and formatter ([testing.md](testing.md))
- [ ] One version number for web app, firmware and setup file, shown in the settings (B-10)
- [x] Tests run on GitHub, for every push to `main` and every pull request
- [x] Website: front page, why, how, hardware, get started, contributing and about ([E-60](decisions.md#e-60-the-website-explains-the-repo-documents))
- [x] Website: "coming soon" is gone, links lead into the code repo

## M6 Motion and polish

- [ ] Notice letting go during a dead hang, with recorded sensor data as test data (P-08)
- [ ] Notice a door that opens, without draining the battery. The core counts already, telling a door from a passing truck is up to the board (P-24)
- [ ] Adjusting the target for today (P-07)
- [ ] Interface on the phone (K-06)
- [ ] Dark look of the web app (G-08)
- [ ] Welcome back and week ring (P-13, P-14)

## M7 Outputs

**Result:** Other programs work with your habits. All of them read the same log as M3. **Depends on nothing after M3**, so it can be built next to M4.

- [ ] Outputs as modules that listen, with their settings in the web app (A-01, O-07)
- [ ] MQTT with neutral topics as in the [contract](../../contract/mqtt.md) (A-02)
- [ ] Registration with Home Assistant, events, example dashboard (A-03, A-04, A-06)
- [ ] Documented queries for Grafana
- [ ] Obsidian: a note per day or month (A-08)
- [ ] Apple Health through a shortcut on the iPhone (A-09)

## M8 The phone as a puck

**Open for contributions, we build for ESP32 first.** **Result:** The puck is on your home screen and works on the road. Depends on nothing after M3. Reasons and limits: [E-55](decisions.md#e-55-the-phone-as-a-puck).

- [ ] A page of its own with nothing but the puck, in the size of the screen (D-07)
- [ ] Installable, starts and counts without a network
- [ ] A board id of its own, with what the phone can really do
- [ ] The display stays on during a set
- [ ] Tried on an iPhone and on an Android phone

## Later

- Reminders on the phone (D-08)
- Habit groups: a target with a pool of actions (K-07, [E-61](decisions.md#e-61-no-tags-no-groups-for-now))
- Pages by theme (K-22)
- Use without a server (B-09)
- Several users, login, admin password in the first setup (N-02, N-03, O-13)
- First day of the week (L-06)
- The date on the puck, which needs a setting for its format
- A case to print, with a magnet for the fridge
- Day ring while charging (P-16), voice (P-11), more boards
