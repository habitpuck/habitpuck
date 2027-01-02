# Requirements

## Goal

[Our mission](../what-is-habitpuck.md) is the goal. In short: tracking comes first, for any habit, whether you want to know it, build it or break it. The puck is within reach, one tap logs it, and the phone stays where it is. Targets and reminders help whoever wants them. Nobody is judged, and all data can leave at any time.

Every requirement below has to pass the [test for every idea](../what-is-habitpuck.md#the-test-for-every-idea).

HabitPuck is for all kinds of habits. It can handle strength training, but it is not a gym companion: no training plans, no progression, no exercise library.

**Three ways to use a puck come first** ([E-58](decisions.md#e-58-three-ways-to-use-a-puck-come-first)). A change that helps none of them can wait.

1. One thing only, and every tap counts
2. Six simple habits, one tap each
3. Six habits with targets and reminders

**It works when**
- it takes at most three touches from picking up the puck to starting a habiton,
- ticking off a habit takes no more than three seconds from dark display to confirmation,
- a new habit is created in the browser in under a minute,
- setup from an empty container to the first habiton needs no terminal and no device: a virtual puck is enough,
- someone new understands the puck without an explanation.

## Terms

| Term | Meaning |
|---|---|
| Habit | Something you do and want to keep track of, e.g. read, take a walk or swear |
| Track, target, remind | The three parts of a habit. Only the first one is needed |
| Habit to avoid | Something you want to do less often or not at all. You note it when it happens |
| Virtual puck | The puck in the browser. Same software as on a device |
| Habiton | One execution of a habit: one go, e.g. 15 minutes of reading, a whole interval timer, or all rounds in a row. What it consists of: [data contract](../../contract/data.md) |
| Review | Looking back at your own log: levels, calendars, comparisons, the year. It shows patterns and never says what they mean. We do not call it insights |
| Completion | A habiton that counts: finished, and not an attempt |
| Goal | How often in which period, so that something counts as done |
| Attempt | A habiton that did not reach its target, was answered with no, or rounds that are not complete. Always recorded |
| Habit level | How much of a habit it is, from 0 to 100%: what was done, divided by what was due. For a habit to avoid, how much of the time it went over the limit |

## Ways to measure

| Mode | How it runs | Example |
|---|---|---|
| `countdown` | runs down to zero, then makes itself noticed | read 15 min, meditate 5 min, stretch 60 s |
| `stopwatch` | has no target, records how long it was | a walk, a jam session, a dead hang for as long as you can |
| `count` | confirm or adjust a number, with a unit. Without a target any number counts | 20 pages, 1000 words |
| `interval` | steps in turn, several rounds | 20 min of work and a 5 min break, box breathing |
| `check` | just tick it off | glass of water, call a friend |
| `motion` | like `check`, but every movement of the puck counts by itself | the door of the fridge |

A time you set yourself is always a countdown. Without one it is the stopwatch. There is nothing in between ([E-44](decisions.md#e-44-countdown-or-stopwatch-never-both)).

What a habit is about decides icon and colour. How *track*, *target* and *remind* fit together: [taxonomy.md](taxonomy.md).

## When something is done

| Wish | Setting |
|---|---|
| Just see how often it happens | no target |
| Once a day | goal 1 × per day |
| Three times a day | goal 3 × per day |
| Eight glasses of water | tick off, goal 8 × per day |
| 3 × 10 push-ups twice a week | 3 rounds, goal 2 × per week |
| Call someone twice a month | goal 2 × per month |
| Read Monday to Friday | goal 1 × per day, only on these weekdays |
| Water the plants every three days | goal every 3 days, counts from the last time |
| Alcohol at most once a month | habit to avoid, at most 1 × per month |

- Days, weeks and months are calendar periods in the user's time zone. A day starts at midnight, a week on Monday.
- Every habiton keeps the calendar day on which it was done, even if the time zone changes later.
- A habiton only counts if the target was reached. 40 instead of 60 seconds is logged as an attempt.
- Counted numbers do not add up over the day. One habiton has to reach the target.
- A habit to avoid is never open and never done. It only counts how often it happened.
- After a countdown or an interval timer the puck asks "Did you finish?". Only a yes counts.
- Rounds belong together as long as no more than an hour lies between them. What is there by then is one habiton, and an attempt if a round is missing.
- A changed goal applies at once, also to the past. A habiton that counted stays counted ([E-70](decisions.md#e-70-habit-level-instead-of-streaks)).

## Tone

Reasons are in the [research repo](https://github.com/habitpuck/research/blob/main/decisions.md).

- A missed goal is shown neutrally or not at all. No red, no "lost", no "failed".
- Greet the return after a break, do not mention the break.
- Nothing wants to be looked after: no inbox, no feed, nothing that piles up. Nobody has to open the web app once the habits are set up.
- Never how much time is left, neither of a year nor of a life.
- No slogans, no hockey terms, no health promises, no countdown to a "finished" habit.

## Features

**Must** belongs to the first usable version, **should** follows, **later** is only noted. **Proposed** awaits a decision. It comes from the [research](decisions.md#e-24-what-we-take-from-the-research) or from the [review of the architecture](architecture.md#where-it-is-heading).

### Onboarding

| No. | Requirement | Rank |
|---|---|---|
| O-01 | Without a puck, the web app starts with "Set up your first puck": virtual puck, or a real one with the list of boards. | Must |
| O-02 | The habit list is empty at the start. The page then offers two ways: a new habit, or the library. | Must |
| O-03 | A real puck gets Wi-Fi and server address in the browser over USB-C. | Must |
| O-04 | When something fails, the assistant says what is wrong and what to do. | Must |
| O-05 | The same assistant installs the firmware first, if the puck has none or an old one. | Must |
| O-06 | If the browser has no Web Serial, the assistant says so at once and names one that does. | Must |
| O-07 | Settings of the server, such as the MQTT broker, can be made in the web app. Whatever is set by environment variable is only shown. | Must |
| O-08 | A new puck announces itself with a code on its display. The user compares it, names the puck and adds it. | Must |
| O-09 | What a puck can do is checked once, during setup, and shown before it is added. After that, nobody is asked again. | Must |
| O-10 | The setup of a real puck fills in the server address by itself and warns if it is `localhost`. | Must |
| O-11 | A new puck can take the place of an old one, including the habits that were only there. | Should |
| O-12 | On the first visit, the web app shows all settings of the server, with the address filled in. They are only written when somebody saves them. | Must |
| O-13 | The first setup asks for an admin password. | Later |
| O-14 | An address is understood the way people type it: without `http://`, with a path behind it. | Must |

### Configuration in the browser

| No. | Requirement | Rank |
|---|---|---|
| K-01 | Create, change, sort and archive habits. | Must |
| K-02 | Per habit, in three tabs from left to right: *track* (domain, kind, name, how it is recorded), *target* (aim, rhythm, amount, rounds, trigger), *remind* (times, words, signals). The name stands above them. In addition its pucks. Only the first tab has to be filled in, all can be used at any time. | Must |
| K-03 | In general: language and time zone. | Must |
| K-04 | The start page is the puck: state of the day, battery, last contact, what it can do. Below are its habits, one line each: what is planned, whether there is a reminder, and the habit level of the last 30 days. | Must |
| K-05 | Habitons can be added, changed and deleted in the log. | Must |
| K-06 | The interface also works on a phone. | Should |
| K-07 | Habit groups: a target with a pool of actions, any of which fulfils it. | Later |
| K-08 | Export one habit or all habits of a puck as a file and import them. Format: `HabitFile` in the [contract](../../contract/openapi.yaml). | Should |
| K-09 | A library to pick habits from, by domain and translated. | Should |
| K-10 | A target can have a trigger: always after, always before, whenever. | Should |
| K-11 | Every habit can have a reminder, with up to eight times and a sentence of your own. It needs no target. | Should |
| K-13 | A counted habit can name its unit, e.g. pages or words. Any word is possible. | Must |
| K-14 | Beeping and vibrating are chosen separately for the reminder and for the end of a countdown or every change of an interval timer. The form shows what the pucks cannot do. | Must |
| K-15 | Pucks can be renamed, removed and added. Removing keeps habits and log. | Must |
| K-16 | With several pucks, each habit is on all of them or only on some. | Should |
| K-17 | An interval timer has steps with a length in minutes, seconds or counts, and a number of rounds. Templates help to start. | Must |
| K-18 | A target can also be a limit: at most so often per day, week or month, or not at all. | Must |
| K-19 | Export and import the complete setup: settings, all habits with their order, pucks by name, and the log if wanted. | Must |
| K-20 | A file from another version can still be read. What is unknown is reported, not refused. | Should |
| K-21 | A habit can do without a target. Then every time is counted, and it is never open or done. | Must |
| K-22 | Pages on a puck can be arranged by theme, e.g. body and mind, or do's and don'ts. | Later |
| K-23 | Saving a habit closes the form, or says what is missing and goes there. | Must |

### Puck

| No. | Requirement | Rank |
|---|---|---|
| P-01 | On waking up, up to six habits appear at once in a circle, more on further pages. A tap starts a habit. | Must |
| P-02 | All five modes run as described above. | Must |
| P-03 | Whatever takes time asks "Ready?" and starts with "Go!". | Must |
| P-04 | The end of a countdown is signalled by display, lights, vibration and sound, as chosen for the habit and as far as the board can. What you end by hand makes no noise. | Must |
| P-05 | Starting, stopping and ticking off also work with buttons or a knob, where the board has them. | Must |
| P-06 | A habiton can be undone right after it. | Should |
| P-07 | The target can be adjusted for today, e.g. 45 instead of 60 seconds. | Should |
| P-08 | For the dead hang, the puck notices when you let go and stops. | Should |
| P-09 | The puck sleeps after a short time without input and wakes by button or motion. It never falls asleep during a habiton. | Must |
| P-10 | The battery level is visible, with a hint when it is low. | Must |
| P-11 | Voice commands through the microphone. | Later |
| P-12 | At its time the puck reminds you on its display, in your words if there are any, and with the signals chosen for the reminder, also offline, and only if there is still something to do. At most three times per time and at least 45 minutes apart. | Should |
| P-13 | The first completion after a missed day gets its own, warmer confirmation. | Should, proposed |
| P-14 | A swipe up shows the last seven days as a ring with seven segments. | Should, proposed |
| P-15 | The first screen shows how much of today is done. | Should |
| P-16 | While charging, the puck shows today's face dimly, as a permanent cue. | Later, proposed |
| P-17 | The puck checks what its board can do and says so when it is set up, and once more after an update. | Must |
| P-18 | After a habit, the puck offers the one that follows it by its trigger. | Should |
| P-19 | When the time is up, the puck asks "Did you finish?". Without an answer for seven seconds it is a yes. If the puck was switched off meanwhile, it asks again. | Must |
| P-20 | What is done looks clearly different from what is still to do: pale instead of in colour, and with a tick. | Must |
| P-21 | While time runs, strokes around the display show what is left. | Should |
| P-22 | A habit to avoid looks different from open and done, asks before it is noted, and shows how long it has been. A reminder for it is a note and comes once. | Must |
| P-23 | With a single habit to tick off again and again, the whole puck is a counter: one tap, one more, undo for five seconds. | Must |
| P-24 | A habit can count by itself whenever the puck is moved, e.g. on the door of a fridge. | Should |
| P-25 | No question on the puck stays open for more than seven seconds without a touch. The rim runs out meanwhile, and then the usual thing happens. | Must |

### Sync

| No. | Requirement | Rank |
|---|---|---|
| S-01 | The puck works fully without Wi-Fi or server. | Must |
| S-02 | No habiton gets lost, not even if the battery dies right after ticking it off or at midnight. | Must |
| S-03 | No habiton is counted twice. | Must |
| S-04 | Sync happens after a habiton and on waking up. Otherwise Wi-Fi stays off. | Must |
| S-05 | On waking up, the puck asks for a new configuration in the background and applies it. | Must |
| S-06 | A habit that is on several pucks shows the same state on all of them after syncing. | Should |

### Looking back

Views, storage and the rules for numbers: [looking-back.md](looking-back.md).

| No. | Requirement | Rank |
|---|---|---|
| R-01 | The log as a table: sort, filter, correct, add. | Must |
| R-02 | The log as a calendar: a month with every habit, a year at a glance. | Must |
| R-03 | A page per habit: habit level, amounts over time, time of day. | Must |
| R-04 | The same per domain and kind. | Must |
| R-05 | A look at every month, compared with earlier ones. | Must |
| R-06 | Patterns such as best month, best weekday and records, as soon as there is enough data. | Must |
| R-07 | A review of the finished calendar year to leaf through. Its pages can be saved as pictures. | Must |
| R-08 | Everything is calculated from the log. A correction changes every view at once. | Must |
| R-09 | Every habiton keeps its unit and whether it was on target, whatever happens to the habit later. | Must |
| R-10 | Days off, e.g. holidays or illness, neither count nor break anything. | Should, proposed |
| R-11 | Habits to avoid have views of their own: days without, longest time without, periods within the limit. | Must |
| R-13 | The rhythm you wanted next to the one you have: "every 3 days, really every 4". | Should, proposed |
| R-14 | The past is read with the habit as it is today. Former goals are not kept. | Must |
| R-16 | The habit level from 0 to 100%. Always as a number, never as a grade. Without a target it is the share of days and of weeks. | Must |
| R-17 | Attempts are called that and never counted as nothing. Per habit, the habit level can show a second number that includes them. | Must |
| R-18 | The page of a habit shows the last 30, 60 or 90 days or a calendar year, month by month, each with its level. | Must |
| R-19 | Up to three other habits can be laid over the calendar. A sentence says how often they come together, never why. | Must |
| R-15 | A tap on a day in a calendar opens it and never changes anything right away. | Must |

### Outputs

| No. | Requirement | Rank |
|---|---|---|
| A-01 | Outputs are modules and can be switched off one by one. | Must |
| A-02 | MQTT with neutral topics that any program can read. | Must |
| A-03 | Habits appear in Home Assistant by themselves, without YAML, and show their current state. | Must |
| A-04 | Every habiton triggers an event for automations. | Must |
| A-05 | The whole log is available as CSV and JSON at any time, also for programs such as Grafana. | Must |
| A-06 | There is an example dashboard for Home Assistant to copy. | Should |
| A-08 | Daily or monthly notes for Obsidian. | Later |
| A-09 | Minutes and exercise for Apple Health. | Later |
| A-10 | The fields of CSV and JSON are described in the [contract](../../contract/data.md) and stay stable. Three flat tables: habitons, habits, progress. | Must |
| A-11 | The three tables as one Excel file, with real dates and numbers in every language. | Should, proposed |

### Design

| No. | Requirement | Rank |
|---|---|---|
| G-01 | Web and puck use the same colours, fonts and icons from `design/`. | Must |
| G-02 | Icons are combined from kind and mode, not drawn per habit. | Must |
| G-03 | The interface looks as good on a 16:10 screen as on the round display. | Must |
| G-04 | Nothing in design, wording or examples suggests that HabitPuck is mainly about sport. | Must |
| G-05 | Colour is never the only sign of a state or a choice. Pages meet WCAG 2.1 AA as far as programs can tell. | Must |
| G-06 | Large names are headlines with a pencil. Only a click turns them into a field. | Must |
| G-07 | Every page of the web app has an address, so the back button and a reload work. | Must |
| G-08 | The web app has a dark look. It follows the setting of the device. | Should, proposed |

### Localization

| No. | Requirement | Rank |
|---|---|---|
| L-01 | English is the source language, German the first translation. Missing texts fall back to English. | Must |
| L-02 | All visible texts of web and puck come from one catalogue per language. Adding a language needs no code. | Must |
| L-03 | The language belongs to the user and can be changed in the settings. It starts as English, the puck follows the setting. | Must |
| L-04 | Numbers, dates, weekdays and plurals follow the language. | Must |
| L-05 | Layouts cope with texts 40% longer than English. The build fails if a font lacks a character that a catalogue needs. | Should |
| L-06 | The first day of the week can be chosen. | Later |

### Virtual puck

| No. | Requirement | Rank |
|---|---|---|
| D-01 | The puck runs in the browser with the same interface as on the device, for everyone. | Must |
| D-02 | It announces itself and syncs over the same device API as a real puck. | Must |
| D-03 | In development mode, moving the puck, battery level and "no Wi-Fi" can be triggered. Every control explains itself. | Must |
| D-04 | In development mode, time can be sped up, so nobody has to sit through a meditation. | Should |
| D-05 | Several virtual pucks can run in one browser. | Must |
| D-06 | A demo with a test puck and a made-up year can be started without touching real data. | Should |
| D-07 | The virtual puck can be installed on a phone: full screen, also without a network, as a puck of its own. | Should |
| D-08 | A puck on the phone can remind you. | Later, proposed |
| D-09 | In development mode, the virtual puck can take the size of every planned board. | Should, proposed |
| D-10 | Virtual pucks wait at the edge of the page and slide in with a click. A reminder shows there. | Must |
| D-11 | Virtual pucks can be switched off, so that only real ones can be added. | Should |
| D-12 | Development mode starts empty every time and says so. | Must |

### Operation

| No. | Requirement | Rank |
|---|---|---|
| B-01 | One container, one volume, one database file. | Must |
| B-02 | Start with a short `compose.yaml`. Server settings in the web app, which keeps them in `habitpuck.ini`, or as environment variables of the same name. | Must |
| B-03 | Database updates run by themselves on start. | Must |
| B-04 | Runs behind a reverse proxy with HTTPS. | Must |
| B-05 | One image contains web app and matching firmware. | Should |
| B-06 | The puck gets new firmware from the server over Wi-Fi. | Should, proposed |
| B-07 | A script on the server pulls, builds and restarts. Usable by hand and from cron. | Must |
| B-08 | One charge lasts at least seven days with typical use. | Should, proposed |
| B-09 | The puck can be used without a server: habits are written and the log is read over USB from the project website. | Later, proposed |
| B-10 | Web app, firmware and setup file carry a common version number that the web app shows. | Should, proposed |
| B-11 | A ready-made image for 64-bit Intel, AMD and ARM, built and served by GitHub. It can be downloaded without an account. | Must |
| B-12 | A guide leads from nothing to a running container in a few minutes: with Docker, on Synology and on Unraid. | Must |

### Users and pucks

Several pucks work. Several users are not being built, but considered in data model and interfaces from the start.

| No. | Requirement | Rank |
|---|---|---|
| N-01 | A user can have several pucks. | Must |
| N-02 | Several users with separate habits and logs. | Later |
| N-03 | Login and user management, switched on with `HP_SINGLEUSER=false`. | Later |

## Not planned

Why: [that is a different product](../what-is-habitpuck.md#that-is-a-different-product).

- cloud, accounts, subscriptions, comparison with other people
- the import of logs from other trackers, and any way for other systems to tick something off
- advice nobody asked for, such as a hint about too many habits
- tasks, notes and appointments
- a phone app that replaces the puck. The phone may stand in for one, see [E-55](decisions.md#e-55-the-phone-as-a-puck)
- training plans, points, badges, leaderboards, penalties
- a claim that the puck recognises exercises by itself
