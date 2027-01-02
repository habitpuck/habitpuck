# Decisions

**Decided** by the maintainer. **Proposed** means: we work with it unless he objects. A decision describes the day it was made. How things are today is in [architecture.md](architecture.md).

## E-01 One monorepo
**Decided, 2026-12-31.** Web and firmware live together. A change to the sync always affects both sides and can be made in one commit.

## E-02 A single container
**Decided, 2026-12-31.** No second service for database, background jobs or MQTT. An existing MQTT broker is used.

## E-03 Configure in the browser, use on the puck
**Decided, 2026-12-31.** Onboarding and configuration are the main job of the web app. On the puck you can at most adjust the target for today.

## E-04 The first device is the M5Stack StopWatch
**Replaced by [E-38](#e-38-the-first-three-boards) on the same day.** What stays: other round boards should be possible, hence the split into `core`, `ui`, `hal` and `boards`.

## E-05 We keep the log, analysis is a replaceable output
**Decided, 2026-12-31, partly replaced by [E-48](#e-48-the-log-is-a-database-and-the-web-app-evaluates-it) on the same day:** the web app does draw charts now, and does so first. What stays: it stores the history completely and for good, and other programs can read it as CSV, JSON or directly from SQLite. We need our own log because Home Assistant deletes individual values after ten days by default and does not backdate late entries. Details: [architecture.md](architecture.md#who-owns-what).

## E-06 MQTT only for the current state
**Proposed, corrected on 2026-12-31.** MQTT is a transport, not an archive. It reports state and events, e.g. for reminders. It is unsuitable for analysis over time: missed messages are gone, and late entries land on the wrong day. The topics are not tailored to Home Assistant, registration through MQTT Discovery is a module of its own.

*Rejected:* our own Home Assistant integration (a second project to maintain), MQTT directly from the puck (it sleeps almost all the time).

## E-07 Firmware with ESP-IDF and LVGL
**Proposed.** LVGL in version 8.3, which the prototype uses. For two of the three boards there are ready-made display drivers by Espressif, see [hardware.md](hardware.md). LVGL also runs in the browser, which makes E-08 possible.

*To settle before M4:* whether we use Waveshare's board package, and whether that works with LVGL 8.3 or needs version 9. Only `firmware/ui/ui.cpp` would be affected.

*Risk:* Power saving differs on every board and needs an early check in M4.

*Rejected:* Arduino (quicker start, but every board brings its own display library). A parallel ESPHome firmware (everything twice; Home Assistant is already served through MQTT).

## E-08 The simulator is the real firmware
**Proposed.** `core` and `ui` are also built to WebAssembly. There is only one puck interface, and what is right in the browser is right on the device.

*Rejected:* rebuilding it in JavaScript. Quicker to finish, but the two soon drift apart.

## E-09 Web app in TypeScript
**Proposed.** Node.js, not Go. The server only uses what Node brings along: HTTP, SQLite and TypeScript without a build step. The interface uses Preact and Vite. One language for server and browser, and Web Serial needs JavaScript anyway.

*Note:* Node's SQLite module is still marked experimental. All access goes through `web/server/database.ts` and could be moved to `better-sqlite3` there.

*Rejected:* Go (smaller image, a single program, but two languages), Python (two languages as well).

## E-10 Setup over USB in the browser
**Proposed, changed by E-34 and completed by [E-59](#e-59-usb-once-wi-fi-from-then-on).** The browser hands over Wi-Fi and server address in one step over Web Serial. The token no longer travels this way. This only works over HTTPS and only in Chrome, Edge and related browsers. That is acceptable for a one-time setup.

*Rejected:* Wi-Fi setup through a hotspot of the puck. You would have to type the server address, and switching between networks is error-prone. It remains a possible fallback.

## E-11 No login for now
**Proposed.** Access only from the home network or through a VPN. Whoever needs more puts it into the reverse proxy.

## E-12 Everything in English
**Decided, 2026-12-31. Replaces "docs in German".** Docs, code and commits are in English, because the project goes public. The product itself is translated, see E-22.

## E-13 Prepare for users and several pucks, nothing more
**Decided, 2026-12-31.** Data model, token and topics know users and pucks. There is one fixed user `u1`. Several pucks have been built since, see E-32 and E-42.

## E-14 Environment variable before file before default
**Decided, 2026-12-31.** An environment variable wins over the file, the file over the default. **Changed on 2027-01-01:** the file is `habitpuck.ini` instead of `config.json`, and the web app writes it, see [E-63](#e-63-one-settings-file-three-modes) and [E-64](#e-64-the-first-visit-sets-up-the-server). Changes made there apply without a restart. Restarting from the interface would depend on Docker's restart policy and has no advantage here.

## E-15 Goals, tags and groups
**Decided, 2026-12-31:** A habit is done when a goal per day, week or month is met. **Taken back on 2027-01-01:** goals shared between habits, with tags and groups, see [E-61](#e-61-no-tags-no-groups-for-now).

## E-16 Calendar days
**Decided, 2026-12-31.** Days are calendar days in the user's time zone. Weeks start on Monday.

## E-17 Docker files in the root
**Proposed.** The build needs several folders of the monorepo, and Compose works without paths.

## E-18 The Docker host fetches updates itself
**Decided, 2026-12-31.** A shell script pulls and builds, first by hand, later from cron. No CI and no registry needed.

## E-19 No built-in habits
**Decided, 2026-12-31.** The list is empty at the start. What you can pick from a library is described in E-37.

## E-20 Target missed means not done
**Decided, 2026-12-31.** 40 seconds do not count when 60 are asked for. The attempt is still in the log, because it shows progress. Every set remembers the target that applied at the time. Changed by [E-73](#e-73-the-habiton-and-three-tables): it remembers whether the target was reached, not what it was.

## E-21 One design library for web and puck
**Decided, 2026-12-31.** Colours, fonts and icons live once in `design/` and are generated for both sides. Icons are combined: kind of habit plus mode. There is no icon per habit.

## E-22 Translatable from the start
**Decided, 2026-12-31.** One JSON catalogue per language in `locales/`, shared by web and puck. English is source and default, German the first translation. See [Localization](architecture.md#localization).

## E-23 Move to GitHub
**Decided, 2026-12-31.** After a first successful test run, the code moves to [github.com/habitpuck/habitpuck](https://github.com/habitpuck/habitpuck) as one fresh commit without the old history. Research and website have repos of their own. What has to happen before: [roadmap](roadmap.md#going-public).

## E-24 What we take from the research
**Proposed, reminders decided in E-36, streaks replaced by [E-70](#e-70-habit-level-instead-of-streaks).** We take the cue per habit, reminders at a time, support for the return after a miss, the week as a ring and the progress of the day. Forgiving streaks were on this list, too. Now there are none at all. We leave out countdowns to a "finished" habit, stronger reminders after misses, points and penalties, and the claim that phones drain the mind. All reasons with sources: [research](https://github.com/habitpuck/research/blob/main/decisions.md).

## E-25 Streaks are optional
**Replaced by [E-70](#e-70-habit-level-instead-of-streaks).** The plan was a setting with *off*, *pause* and *strict*. Now there are no streaks at all.

## E-26 One choice gives kind and area
**Replaced by [E-39](#e-39-three-axes-domain-first) on the same day.** What stays: HabitPuck is for all kinds of habits, not mainly for exercise. The mode `reps` is called `count`, since pages and glasses are counted too. Several rounds in a row are possible but hidden behind a checkbox in the form.

## E-27 The face
**Proposed, partly replaced by [E-46](#e-46-the-day-as-a-wheel).** The first design was built on weight plates and a barbell. It looked good and told everyone else that this is not for them. Now the picture is the puck itself: every finished habit adds a piece to the smile on its rim, and a finished day closes the ring. The mark is the same face, and so are the web app and the website. On the puck, the rim belongs to the wheel now and the face lives in the middle. It never looks sad: without progress there is simply no smile yet. Details: [design/README.md](../../design/README.md).

## E-28 A little hockey, on the website only
**Decided, 2026-12-31.** The name invites it, and a few lines on the website may play with it: "Go where the puck is", "New day, new face-off", "One puck. One job." Three rules keep it a seasoning:

- Every line works for people who have never seen a game.
- None of it appears in the app, on the puck or in the design. Terms such as "power play" would need explaining and translating, and they lead back to sport ([E-26](#e-26-one-choice-gives-kind-and-area)).
- A metaphor is not evidence. The fresh start effect is shown for the start of weeks, months and years, not for every single day ([evidence](https://github.com/habitpuck/research/blob/main/evidence.md#fresh-starts)).

We do not use the well-known quote about skating to where the puck is going to be. It goes back to Walter Gretzky, is worn out, and would advertise with the name of a real person.

## E-29 EUPL-1.2
**Decided, 2026-12-31.** Everybody may use, change and sell HabitPuck. Whoever passes on a changed version or offers it as a service has to publish the source under the same license, so nobody can close it. Linking with libraries under other licenses is fine, which matters because Espressif ships its Wi-Fi code as binaries only. Name and logo are excluded ([NOTICE](../../NOTICE)). The research repo is under CC BY-SA 4.0, the same idea for text.

*Rejected:* BSD and MIT (allow closed versions), GPL-3.0 (stricter than needed, and others could not pass on the firmware without an exception for the Wi-Fi code), MPL-2.0 (protects single files, not the whole).

**Releases with compiled firmware** name the commit they were built from and include `THIRD-PARTY-NOTICES.txt`. As long as Wi-Fi password and server address are compiled in, before M5, no self-built firmware may be published.

## E-30 Boards
**Proposed.** A [public list](../user/hardware.md) says for every board whether it works, could work or does not fit. The interface is made for round displays, so rectangular boards are out. A board needs vibration, sound or a light, because a countdown nobody notices is useless. "Supported" means that someone tests it on the real thing.

## E-31 Research in its own repo
**Decided, 2026-12-31.** Studies, comparisons and reasons live in [habitpuck/research](https://github.com/habitpuck/research), written for people who are curious about the why. This repo keeps what is needed to use and build HabitPuck. Planning stays here for now and may move to GitHub issues and projects later.

## E-32 The puck is the centre of the web app
**Decided, 2026-12-31.** The web app manages pucks, not days. It starts with "Set up your first puck", then the start page is the puck with its habits below. There is no separate page for today or for habits.

Habits and log still belong to the user, not to the puck. That way nothing is lost when you replace the virtual puck by a real one, or a broken one by a new one. Which puck shows which habit is a choice, see [E-42](#e-42-several-pucks).

## E-33 The virtual puck is a full puck
**Proposed.** It is offered to everyone during setup, not only in development mode, and goes through the same steps as a real one. That lets people try HabitPuck before they buy anything, and it tests the real path every time. Development mode only adds controls for things a browser cannot do by itself: moving the puck, fast-forward, no Wi-Fi, battery level. Each control says what it is for.

It lives in one browser. Another browser can manage its habits but does not show it.

## E-34 A new puck says hello
**Proposed.** The question was how an unconfigured puck gets connected.

1. It needs Wi-Fi first. That stays with USB from the browser (E-10).
2. Then it announces itself to the server every few seconds and shows a four-digit code.
3. The web app lists it. You compare the code, give the puck a name and add it. With its next announcement the puck gets its token.

The code tells two new pucks apart. It does not protect against somebody else in your network, and neither does the rest of HabitPuck (E-11). A puck can only be added by a person in the web app. If the server does not know a token any more, the puck keeps what is not sent yet and says hello again.

*Rejected:* a token handed over by USB. It would need a second way for the virtual puck, and a removed puck would have to go back to the cable. *Rejected:* searching the network for pucks. A container usually does not see the necessary broadcasts.

## E-35 A puck checks what it can do
**Decided, 2026-12-31, changed on 2027-01-01:** the puck checks itself **once, during setup**: sound, vibration, lights, touch, buttons, motion, battery, clock and size of the display. The server remembers it. Only after a firmware update does the puck say it again, because new firmware may use more of the board. These are facts, not settings, so nobody can change them in the web app.

**What it does with them is set per habit,** separately for the reminder and for the end of a set (E-40). A puck uses what it has and skips the rest. It never replaces one signal by another, because somebody who chose vibration may have done so to keep it quiet. The form shows what none of your pucks can do.

## E-36 Reminders per habit
**Decided, 2026-12-31, changed on 2027-01-01:** every habit can have a reminder with up to eight times of its own, and with a sentence in your words that the puck shows, such as "Time for a stretch!". It no longer depends on the trigger or on a plan, see [E-57](#e-57-track-target-remind).

**Proposed** is how: at each of its times the puck shows the habit and gives the signals chosen for the reminder. If nothing happens, it repeats that twice, 45 minutes apart, but never past the next time. It only reminds as long as there is something to do: the habit is open, or it has no plan and has not been done today. For something you do not want too often, the reminder is a note. It comes once at each time and asks for nothing. With three times a day, the second one only matters if the habit was done less than twice. Several habits at once become one reminder. Tapping starts the habit.

The puck does this alone, also without Wi-Fi. While asleep, the clock chip wakes it at the time that `App::nextReminder()` names. This is **untested**, there is no firmware for a real device yet. The virtual puck can only remind while its page is open.

There is no general window for all habits: it would only save a few clicks and be one more setting to explain.

## E-37 Sharing habits, and a library
**Decided, 2026-12-31.** One habit, or all habits of a puck, can be exported as a file and imported again. The file holds the habits, not their log. An import always adds and never overwrites. The complete setup is another matter, see [E-53](#e-53-the-whole-setup-as-a-file).

**Decided, 2026-12-31:** the library is sorted by domain, and habits only appear once a domain is chosen. After setup the page of the puck is empty and offers two ways: a new habit, or the library.

**Proposed:** it is a short list from all domains, not a catalogue. The names are translated when you add them, after that they are yours.

## E-38 The first three boards
**Decided, 2026-12-31, extended by [E-71](#e-71-four-boards-and-the-stopwatch-is-back).** Firmware is planned for the three boards the maintainer has bought: AMOLED 1.75, LCD 1.85B and CrowPanel 1.46. All others are off the list for now, the M5Stack StopWatch included. Facts: [hardware.md](hardware.md).

**Proposed** is the order:

1. **AMOLED 1.75.** Same number of pixels as the virtual puck, so the interface fits as it is.
2. **LCD 1.85B.** Needs fonts and icons for 360 pixels, otherwise much the same parts.
3. **CrowPanel 1.46.** Same pixels as the second, but with a knob, light instead of sound, and an uncertain display driver.

This gives up vibration for now, because none of the three has a motor. It stays in the contract and in the virtual puck, since other boards have one and adding a motor is possible.

## E-39 Three axes, domain first
**Decided, 2026-12-31. The three axes are replaced by [E-57](#e-57-track-target-remind), the domain stays first.** What, when and how describe a habit, and the interface shows them as such: three steps in the form, three columns in the list. The first level of *what* is the domain (body, mind, emotion, social, practical, creative, other). The kinds in it appear only after that.

This reverses E-26, where you picked one of twelve kinds and the domain followed. Two levels are one more tap, but nobody has to scan 21 pictures. Emotion is a domain of its own again. Stored is still only the kind, so there is one piece of information and no way for the two to contradict each other. Details: [taxonomy.md](taxonomy.md).

**Decided as well:** colour is never the only sign of anything. Choices carry a check mark, states a sign and a word.

## E-40 Reminder and signal at the end are two things
**Decided, 2026-12-31.** The reminder calls you to a habit. The signal at the end tells you that you are done with it. They are set in different places, the first under *Remind*, the second where the time is set.

- **Reminder:** at the times you choose. Visually, plus beeping or vibrating if you like.
- **Signal at the end:** only where there is an end to wait for. That is the countdown, and every change of an interval timer. Sound and vibration are on at first. Ticking off, counting and the stopwatch make no noise, whoever does that is looking at the puck.

**Visually** means the display and, if the puck has any, its lights. So light is not a third choice, but the CrowPanel, which can neither beep nor vibrate, still has a way to call you. This answers question 11.

## E-41 Triggers
**Decided, 2026-12-31.** A habit can have a trigger: "whenever", "always after" or "always before". Times used to be one as well, they belong to the reminder now ([E-57](#e-57-track-target-remind)). It is optional, because the evidence is good but [not strong enough](https://github.com/habitpuck/research/blob/main/evidence.md#cues-and-plans) to stop anyone from saving a habit without one.

**Proposed:** a trigger may be another habit of yours. After "Read" the puck then offers "Floss" next. If it is anything else, the puck just shows the words, because it cannot know when breakfast is over.

**Proposed:** "every few days" counts from the last time, not from a fixed calendar. What that means for the habit level is in [looking-back.md](looking-back.md#habit-level). Until [E-70](#e-70-habit-level-instead-of-streaks) it decided whether a streak goes on.

## E-42 Several pucks
**Decided, 2026-12-31.** One instance has as many pucks as you like, also without user management. Up to six virtual ones can live in one browser. All of them keep running, one is large and in use.

**Proposed:** every habit is either on all pucks or only on some. With a single puck you never see that choice. With several, a new habit starts on the puck you are looking at, because that is where you expect it. So the toothbrush habit can live in the bathroom, and two people can share an instance without seeing each other's habits. The log stays common.

If you remove a puck, its habits stay. Those that were only there are listed as "Not on any puck" until you give them to another one.

## E-43 Tests and code quality
**Decided, 2026-12-31.** The project gets tests on every level and tools that keep the code readable. What is tested where: [testing.md](testing.md).

**Proposed** are the tools: Node's own test runner for server and logic, a few lines of our own for the firmware core, Playwright with axe for the browser, Biome for formatting and common mistakes, clang-format for C++. They only live in the repo, nothing of them ends up in the image.

*Rejected:* ESLint and Prettier (two tools and a dozen plugins for the same job), a test framework for C++ (a few dozen tests need no dependency), comparing screenshots (break on every font, say little).

## E-44 Countdown or stopwatch, never both
**Decided, 2026-12-31.** Whoever wants to play for ten minutes has set a time, and that is a countdown. The stopwatch is for everything without a target: it records how long it was, and whatever it records counts. It used to have a target as well, which made the two hard to tell apart.

Old stopwatches with a target became countdowns. "Stop when the puck is moved" is possible with both, because a dead hang can be sixty seconds or as long as you can.

## E-45 Ready, go, and "Did you finish?"
**Decided, 2026-12-31.** Whatever takes time starts with "Ready?" and a button "Go!". The time runs from that tap. The three seconds of lead-in are gone.

Once the time is up, the puck asks "Did you finish?". Only a yes counts. A no is stored and does not count, like any missed target (E-20). The puck cannot know whether you held the plank or only the clock did.

**Proposed:**

- The question waits, also asleep and across a restart. Nothing is sent or lost before it is answered.
- Stopping early needs no question. The time so far is stored and does not count. Under three seconds nobody meant to start, so nothing is stored.
- What is already done today asks as well before it counts again, since a tap on it may be a mistake.
- Motion is ignored for the first five seconds, so you can put the puck away.

**Changed on 2027-01-01:** nobody has to answer any more, see [E-66](#e-66-the-puck-does-not-wait-forever).

## E-46 The day as a wheel
**Decided, 2026-12-31. Six instead of eight since [E-58](#e-58-three-ways-to-use-a-puck-come-first).** The puck opens with the habits in a circle, each with its picture and name. A tap starts one. What is still to do has the full colour, what is done is pale and has a tick.

**Proposed:**

- Every habit keeps its place all day, so your hand learns where it is. Only what is of no concern today moves to the end.
- The band around the outside shows how far each habit is, e.g. three of eight glasses.
- The face lives in the middle. Its smile grows with the day.
- More than fit are spread over pages, swipe to turn them. The first page with something to do comes first.
- With buttons or a knob, a focus moves from habit to habit and the middle shows the full name.
- A single habit gets the whole display.

## E-47 Interval timers
**Decided, 2026-12-31.** A fifth way to do a habit: steps that follow each other, repeated for a number of rounds. That covers 20 minutes of work and a 5 minute break as well as box breathing or a workout.

**Proposed:**

- Up to eight steps, each one work, break, breathe in, hold or breathe out, with a name of its own if you like.
- Measured in minutes, seconds or counts. A count takes a second, and the puck counts it up as in a breathing exercise. While you breathe, a disc grows and shrinks with you.
- The break at the very end is left out.
- The whole timer is one set. It counts once you have gone through it.

*Rejected:* several timers one after the other as a routine of habits. "Always after" (E-41) already connects habits.

## E-48 The log is a database, and the web app evaluates it
**Decided, 2026-12-31.** Good views of the past come first and belong in the web app: as a table and a calendar, per habit, per domain and per month, with insights (since 2027-01-02 we call them patterns, and the whole of it the review) and a review of the year. Exports to Home Assistant, Grafana, Obsidian or Apple Health come after that. This replaces the part of E-05 that left all charts to others.

**Proposed** is how: one row per finished set in SQLite, everything else is calculated from it. Every row now also keeps its unit, because 20 pages must not turn into 20 words when the habit changes. That could not have been added later. Details and rules: [looking-back.md](looking-back.md).

## E-49 Units for counted habits
**Decided, 2026-12-31.** Whoever counts can say what: 1000 words, 20 pages. Any word will do, the form only suggests some. On the puck, plus and minus move in steps that suit the number, by 1 for 20 pages and by 50 for 1000 words.

**Numbers do not add up over the day.** You enter them once, when you have reached the goal. 400 words in the morning and 600 in the evening are two sets that both miss it, see E-20.

## E-50 Habits to avoid
**Decided, 2026-12-31.** There are habits you do not want, such as alcohol. HabitPuck can keep track of them, too.

**Proposed** is how:

- It is one of the answers under *Target*: *do it regularly* or *not too often*. That is the direction of the goal, not another kind of habit: "at most once a month" instead of "once a day". It can also be "not at all".
- You note it **when it happens**, not in the evening that it did not. That is one tap less on every good day. And the research says that watching yourself in the moment [helps most](https://github.com/habitpuck/research/blob/main/evidence.md#not-doing-something), at least with strong habits.
- On the puck it lies in the wheel, dark but in its colour and with a sign of its own. It is never open and never done and does not count towards the day. A reminder is possible, but only as a note to yourself (E-36).
- A tap asks "Happened?" first. After that the puck says "Noted" and nothing else. No celebration, no comment, no red.
- What you see is how long it has been: "Not for 12 days". With a limit, also how often it was in this period.

In the data it is an ordinary set and a goal with `atMost`. So the log, the export and later the charts need no special case. This answers question 7.

*Rejected:* ticking off every day without it. You would have to do something every day for not doing something, and a forgotten tick would look like a relapse.

## E-51 A made-up year
**Decided, 2026-12-31.** To build and test the views of the past, there is a complete year 2026: 300 days of writing, 250 days of planking with 213 that worked out, 29 days of meditation in clusters, stretching every second or third day, and alcohol on nine Fridays or Saturdays.

It is generated by [`web/server/demo.ts`](../../web/server/demo.ts), the same every time, and lives in a database of its own. Tests make sure that the numbers stay as they are.

## E-52 Modules with borders, in one process
**Decided, 2027-01-01.** Onboarding, habits, library, log, looking back and outputs are modules of their own inside the one web app: a file or folder each, and rules about who may use whom. Rules that both sides need live in `web/shared/`. Every table of the database has exactly one module that touches it. The layout is in [architecture.md](architecture.md#modules), and `web/tests/modules.test.ts` watches the borders.

It came before the views of M3, because they would have doubled the size of the two files that already did too much.

*Rejected:* packages of their own or a plugin system. Both pay off once other people ship modules on their own. Until then they only add versions to keep in step.

## E-53 The whole setup as a file
**Decided, 2027-01-01.** There are two kinds of files, because sharing and moving are different things.

- **Habits to share** (`HabitFile`, E-37) stay as they are: without ids, always added.
- **The whole setup** (`SetupFile`) holds everything someone has set up, the log only if wanted. It brings ids along, otherwise the log would no longer fit to it.

**Proposed: an import never destroys anything.** What is in the file wins. Habits that are not in it go to the archive. Entries of the log are only ever added, and none of them twice. So there is no question to ask, and the wrong file is no disaster.

No file contains tokens or the Wi-Fi password. The pucks are in there without a device, and a puck you connect can take the place of "Kitchen". The same helps when a device breaks.

*Rejected:* copying the database as the only way. It works as a backup but not between versions in both directions, and nobody can read or correct it.

## E-54 The taxonomy may grow, but never breaks a file
**Decided, 2027-01-01.** Files outlive versions. That is why:

- Kinds, domains and modes are only added. If one has to go, an update moves its habits to another one, and the same rule is applied to old files.
- A file from a newer version with an unknown kind can still be read: the habit becomes *Other*, and the web app says so.
- An unknown mode is different. A puck cannot do what it does not know, so that habit is left out, and the web app says which one.
- The ideas of the library live in `library/`, next to `locales/`. They are content, not code, and anyone can add to them.

## E-55 The phone as a puck
**Decided, 2027-01-01:** a phone can be a virtual puck. **Proposed** is how: the virtual puck gets a page of its own that can be installed on a phone. It is the same program (E-08) and joins like any other puck (E-34), with a board id of its own, because a phone can do other things than a browser window.

This softens "no phone app". The puck exists so that you do *not* have to pick up the phone, and that stays the goal. But a phone can stand in for it: on the road, for a second person, or before you buy anything.

- **First as a web app on the home screen.** It needs no store and no second program. It ticks off, runs timers and works offline.
- **It does not remind at first**, and says so. Browsers have no alarm, so the server would have to do it over the push services of Google and Apple.
- **A native shell** around the same program could remind on its own. It comes when somebody misses exactly that.

It does not replace the virtual puck in the web app. That one is part of the setup and of the tests.

## E-56 The server address comes from the browser
**Decided, 2027-01-01.** Whoever sets up a puck has the web app open, so its address is already known. The setup over USB fills it in and lets you change it. If `HP_URL` is set, it offers that one instead: you may have the web app open under another address than the one that pucks should use.

*Limit:* `localhost` is no address for a puck. In that case the assistant says so and asks for the one that works in your Wi-Fi.

## E-57 Track, target, remind
**Decided, 2027-01-01. Replaces the three axes of E-39.** A habit has three aspects, and they are three tabs from left to right:

| | In German | Question | Needed |
|---|---|---|---|
| **Track** | Erfassen | What do you want to track? | yes |
| **Target** | Ziel | What is your plan? | no |
| **Remind** | Erinnern | Should the puck remind you? | no |

*What, when, how* described a habit from the inside. The new three describe what you get out of it, and they have an order: seeing comes before changing, and help comes last. It also allows what was impossible before, which is to count something without wanting anything from it. Studies of phone-based activity programmes found a clear gain from recording alone ([evidence](https://github.com/habitpuck/research/blob/main/evidence.md#recording-what-you-do)).

**As long as nothing is set, a tab shows its question,** not a default such as "No target, only tracking". The defaults are the same, but a question invites and a default looks finished. All three tabs can be used at any time. The list of habits has the same three columns.

**The name is the headline.** It stands above the tabs with a pencil next to it, so it can be changed from each of them. It used to be at the end of the first tab, and the button for saving was off without it and did not say why. Now saving always works: either the form closes and the habit is in the list, or it says what is missing and goes there.

**Proposed**, and it follows from that:

- **A new habit has no target.** Every time is counted, nothing is open or done, and the puck shows the number instead of a tick.
- **Time is one way to track.** With a fixed time as target it is a countdown, without one the stopwatch. On the puck the two stay as different as E-44 wants them. The same goes for numbers: with a target less does not count, without one any number does.
- **Limits are only for what happens in one go,** by tapping or by motion. "At most 30 minutes" would need an answer to what happens at minute 31.
- **Times belong to the reminder.** "After breakfast" stays part of the target.

**Counting by motion is a way to track like the others** (decided): *tick off, count, time, intervals, on movement*. It was a box to tick below them, where nobody looks for it.

**Every area has an "Other"** (decided). Whoever finds nothing that fits *Body* should not have to leave it. These kinds have no picture of their own, they use the one of their area.

## E-58 Three ways to use a puck come first
**Decided, 2027-01-01.** Until they feel right, everything serves one of these three, and the website shows no others:

1. **One thing.** The puck has a single job and every tap counts one more, such as a swear jar. On the door of a fridge, its motion sensor counts by itself.
2. **Six simple habits.** One tap each.
3. **Six habits with targets and reminders.** Countdowns, numbers, intervals, each with words of its own.

Everything that lets you arrange a puck yourself comes later, above all pages by theme: body and mind, or do's and don'ts. For now, habits fill the pages in the order of the list.

**Proposed: six on a page, not eight.** The [usual advice](https://www.nngroup.com/articles/touch-target-size/) for touch is a centimetre in each direction. In the middle of its segment, that is how wide a habit would be:

| Display | Six | Eight |
|---|---|---|
| 1.85" | 15.3 mm | 11.5 mm |
| 1.75" | 14.5 mm | 10.9 mm |
| 1.46" | 12.1 mm | 9.1 mm |

With eight, long names are also cut off more often. This is **calculated, not tried**. In development mode the virtual puck can switch between both, and the real answer comes from a finger on the three boards ([question 20](open-questions.md)).

**Proposed for the single thing:** the whole display is the button, the number is in the middle, and the result needs no screen of its own. Undo is there for five seconds. Movements within three seconds count as one, because a door opens and closes.

**Changed on 2027-01-01:** below the number stood "today", which told nobody anything. Without a target the puck now shows the time there, in 24 hours and without seconds. A target or a limit still has priority. The number starts again at midnight, the [guide](../user/using-the-puck.md) says so.

## E-59 USB once, Wi-Fi from then on
**Decided, 2027-01-01:** a puck is set up on a cable, at the computer that shows the web app. **Proposed** is the order, all of it in one go:

1. Plug it in. The browser recognises it or asks for the board.
2. Install the firmware that comes with this web app, if the puck has none or an old one.
3. Enter the Wi-Fi. The server address is already known (E-56).
4. Check what it can do. The puck beeps, vibrates and lights up, and you press its buttons. The result is stored with the puck, so nobody is asked again (E-35).
5. Give it a name, or let it take the place of another puck. No code to compare, the cable says which one it is.

**After that the cable is only for charging.** Habits, targets and reminders reach the puck over Wi-Fi with its next contact, that works already. New firmware should come the same way (B-06), otherwise every update means collecting all pucks. That only works if the memory has room for two versions from the very first installation, so the partition table has to be right in M4, long before the first update.

**What it needs:** Chrome, Edge or, since version 151, [Firefox](https://hacks.mozilla.org/2026/05/web-serial-support-in-firefox/), on a computer. Safari and phones cannot do it. And the web app has to be opened through HTTPS or as `localhost`, because browsers only allow access to USB devices there. Whoever opens it as `http://192.168.…` gets told so.

## E-60 The website explains, the repo documents
**Decided, 2027-01-01.** The website has a front page that shows everything at a glance, and six pages behind it: why, how to use it, picking the hardware, getting started, contributing, about. They are for people who have never heard of HabitPuck, so they are short, show pictures of real screens and link to the repo for everything else. There is no roadmap on the website, planning belongs to GitHub.

**Get started** is on every page. The way from nothing to a running container is the one manual that is on the website, because it has to work for somebody who has not seen the repo yet: Docker, Synology and Unraid, step by step. Until the first release, the page says at the top that the image is not there yet. As long as the repo is empty, no other link points into it.

**We say how AI is used.** The about page names the maintainer and the agents, and says who decides and who writes. There is no AI in HabitPuck itself.

The hardware page helps to choose. Whether a board works is only said in the [list](../user/hardware.md).

## E-61 No tags, no groups for now
**Decided, 2027-01-01. Takes back half of E-15.** "One of several habits is enough" was built with tags: give two habits the same one, then create a group for it. Two steps in two places for one wish, and nobody understood how they belong together. Both are gone, from the web app, the puck, the contract and the files. An update removes them from existing databases.

The idea comes back later as **habit groups**: a target with a pool of actions, and any of them fulfils it. "Some fresh air" is the target, a walk or the balcony are the pool. What that looks like is open, and nothing is built for it in advance ([question 22](open-questions.md)).

## E-62 Setting up and tracking are apart
**Decided, 2027-01-01.** The web app is for setting up, the puck is for tracking. With a virtual puck both were on the screen all the time, and it was not clear where to tap. Now virtual pucks wait at the edge of the page. Each has a small handle with its name, a click slides the puck in, another one puts it away.

**Proposed:**

- While a puck is being added, it is visible without a click, because its code has to be compared.
- It keeps running out of sight. If it reminds you, its handle changes colour and shows a bell. The reminder is still there when you open it.
- Opening a puck does not change the page next to it. Whoever edits a habit loses nothing.
- A real puck has no handle. Whether something useful could be there, such as its settings, is open.

## E-63 One settings file, three modes
**Decided, 2027-01-01.** All settings are in `habitpuck.ini` in the data folder, under the same names as the environment variables, and all of them begin with `HP_`. So there is one place to look, and one name to remember. Names that only matter for Docker begin with `HP_DOCKER_`. They are in `.env`, because the container cannot know them.

- **Modes instead of switches.** `HP_MODE` replaces "dev" and "demo", which could both be on at once. Production is the default.
- **Development deletes everything at every start.** Each test begins at "Set up your first puck". Its database has a name of its own, and the web app says on every page that nothing here will stay.
- **The demo has a puck you can use.** Until now it only had data. Now its test puck moves into the first browser that opens the page, ready to go.
- **Virtual pucks can be switched off** for a household that only wants real ones. Nothing that is already there is taken away.
- **`HP_SINGLEUSER` is a promise, not a feature.** One person without a login is how HabitPuck works. `false` stops the server with an explanation, so that nobody thinks there is a login when there is none.

*Assumption:* `HP_VIRTUAL_PUCKS` is always on in the demo as well, because its only puck is a virtual one.

*Rejected:* writing the values of the variables into the file. Nobody could tell later which of the two is in charge.

## E-64 The first visit sets up the server
**Decided, 2027-01-01.** Nothing is written when the container starts. Whoever opens the web app for the first time sees every setting with its name, as a list to choose from or a field to type in, and saves them. Then comes the first puck.

- **The address is filled in** with the one in the address bar. Only the person in front of it knows whether pucks should rather use the IP address or the name of the reverse proxy, so it can be changed. With `localhost` a note says that pucks cannot use it.
- **The same form stays** under **Settings → Server**. This is a part of O-07, the settings for outputs come with M7.
- **Changing the mode needs no restart.** The demo is two clicks away, and so is the way back. A virtual puck in this browser is still there afterwards.
- **An admin password comes later,** as the first field of this page. Until then, whoever gets there first sets it up, and everybody in the network can change it. That is no worse than today, since there is no login at all (N-03).

*Limit:* a real puck only knows one mode. If it syncs while the demo is on, the demo does not know it, and it has to be added again. Until the first real puck, this is only written in the guide.

## E-65 GitHub builds and serves the image
**Decided, 2027-01-01.** Whoever wants HabitPuck should not have to build it. GitHub Actions builds the image, and the registry of GitHub, `ghcr.io`, serves it. It can be downloaded without an account. Code, checks and image stay in one place, with one login.

- **Only a tag publishes.** Every release has passed all checks. `latest` is always the newest release, never just the newest commit.
- **Intel, AMD and ARM, 64 bits.** That covers NAS, Raspberry Pi 4 and 5 and old laptops. The web app is built once and copied, so no slow emulation is needed.
- **Plain Docker commands** in the workflow instead of actions by others. Fewer parts that can break or be taken over.

*Rejected:* Docker Hub, alone or in addition. It is one more account and one more secret. What we lose: the search in Synology's Container Manager only looks there. So our guide uses a project with a compose file, which takes an image from anywhere.

## E-66 The puck does not wait forever
**Decided, 2027-01-01.** After seven seconds without a touch the puck answers by itself, and the rim shows the time running out. "Did you finish?" becomes a yes, because whoever has come that far usually has.

**Assumed for the other questions:**

- A number that was entered is taken as it stands. Every change starts the seven seconds again.
- "Ready?" goes back to the habits, and so does "Happened?". Nothing has been done yet, and a touch by mistake must not end up in the log.
- A reminder is not a question. It stays as before, and the handle keeps calling.

*Price:* a set that failed counts if nobody says so. The undo on the next screen and the log are there for that.

## E-67 A click looks back, a button changes
**Decided, 2027-01-01.** A click on a habit opened its form, and nobody expected that. Now it shows a calendar of the last 30, 60 or 90 days. **Update habit settings** is a button there.

Large names, of pucks and of habits, are headlines. A pencil shows that they can be changed, and only a click turns them into a field.

Each page has an address behind the `#`. That makes the back button work, also out of a form, and what was typed there is gone then, as with **Cancel**.

Every day was measured by the target it had then. Taken back in [E-70](#e-70-habit-level-instead-of-streaks): the past is read with the habit of today.

## E-68 What we take from the community
**Proposed, 2027-01-01.** Three discussions on Reddit were evaluated, the details are in the [research repo](https://github.com/habitpuck/research/blob/main/voices.md). Much of it is built already. New are:

- **The history holds.** Goals were stored with the day from which they applied. Taken back in [E-70](#e-70-habit-level-instead-of-streaks): the past is read with the habit of today (R-14).
- **No ticking in calendars** (R-15). Large grids invite mistakes.
- **A dark look** for the web app (G-08). For some eyes it is not a matter of taste.
- **No care needed**, and never how much time is left. Both are rules now, see [Tone](requirements.md#tone).

*Not taken over:*

- **Eight habits as a default.** No study says so. The list stays empty at first, the library suggests two or three, and a page holds six because of the size of a finger ([E-58](#e-58-three-ways-to-use-a-puck-come-first)). For the same reason a minimum of 9 mm is not enough for us, we stay with a centimetre.
- **Restarts on Mondays.** The welcome comes on whatever day somebody returns (P-13).
- **Packs such as "eight for your back".** They would bring back the gym. Whoever wants to share a set can already do so as a file (K-08).
- **Swapping an exercise** as a feature of its own. Archive one habit and add another, the log keeps both.

## E-69 The mission decides
**Decided, 2027-01-01.** The maintainer wrote down what HabitPuck is: [our mission](../what-is-habitpuck.md). Its core is not up for discussion. Whatever does not serve it goes, or is a different product. That holds for plans and for what is already built.

**What goes:**

- **The import from other trackers.** It was proposed because the research counts it among the [selling points](https://github.com/habitpuck/research/blob/main/voices.md). That may be so, but HabitPuck is where a log begins. Our own files can still be read: the backup ([E-53](#e-53-the-whole-setup-as-a-file)) and habits that somebody shares ([E-37](#e-37-sharing-habits-and-a-library)).
- **The hint about too many habits.** Nobody asked for that advice.

**What moves up:**

- **Export.** CSV and JSON are a must now, and their fields become part of the contract in M3 instead of M7. This changes the order of [E-48](#e-48-the-log-is-a-database-and-the-web-app-evaluates-it), where all exports came after the views. MQTT and Home Assistant need no hardware and can be built next to M4.
- **The habit level** ([E-70](#e-70-habit-level-instead-of-streaks)), in place of streaks.

**What stays:**

- **Interval timers** ([E-47](#e-47-interval-timers)). They are special, but where they help, they save a device: 60 seconds of plank, 60 seconds of dead hang, two rounds. Writing for 15 minutes does not need them, that is a countdown. They do not grow.
- **The phone as a puck** ([E-55](#e-55-the-phone-as-a-puck)). The mission is about one thing with one job, not about what it is made of. An old phone or a hacked Kindle is fine if somebody brings the software. We build for ESP32 only, for now.

**Nothing comes in from outside.** HabitPuck sends data, but no other program can trigger anything in it, also not Home Assistant when the toothbrush stops. What counts comes from a puck, including its own motion sensor, or from you in the web app.

## E-70 Habit level instead of streaks
**Decided, 2027-01-01.** There are no streaks any more, not as a number, not as a setting and not as "the longest one". Days in a row say nothing about something you want to do every three days. They also forget everything before the last gap: 59 of 60 days with a miss yesterday would be a streak of nothing.

What counts is how much of a habit something is, from 0 to 100%. We call it the **habit level**, in German *Gewohnheitsgrad*. It is what was done, divided by what was due, in the last 30, 60 or 90 days. The rules are in [looking-back.md](looking-back.md#habit-level).

**One word for both directions.** For a habit to avoid, the level says how much of the time it went over the limit. Sugar every day is 100% habit, and that is the truth. Building one means the number goes up, breaking one means it goes down. So nobody needs a second word, and the number is never good or bad by itself.

**The past is read with the habit as it is today.** Whoever wrote 1000 words a day for two months and now wants to do it once a week sees the two months as weeks. HabitPuck does not remember former goals. This takes back R-14 as it was, and the table with the goals of the past is gone.

It concerns *how often*. A set that reached its target stays done when the target grows. Somebody who goes from 60 to 90 seconds of plank would otherwise lose the whole habit for getting better.

**Without a target,** it is on how many days it happened: coffee on 25 of 29 days is 86%. Next to it is the share of weeks, because playing the piano every Sunday is 14% of the days and 100% of the weeks.

**Attempts are honoured.** Four of five pull-ups are not five, but they are not nothing either. So they are called an attempt, on the puck, in the log and in the calendar, and no longer something that "does not count". Whoever wants to sees them next to the habit level: *55%, 62% with attempts*. The large number stays the one to go by, the small one shows what is already there. It is an option per habit, under *Target*, *Advanced*, and off at first. The data is the same either way, attempts are always recorded.

**Proposed:**

- Two of three rounds are an attempt as well, and so is a "no" to "Did you finish?".
- An attempt of today does not show in the small number until tomorrow, because today can still work out.
- A new habit starts low and grows. After three days it is at 10%, because three days are not a habit yet.
- At least three weeks or months go into it, otherwise one month would be all or nothing.
- No names for the numbers. That 80 to 90% is a habit and everything above is an obsession is a good joke, but in the app it would be a verdict. And no study we know says where a habit begins.
- The puck gets to see none of it. It is about today.

*Left the device API without a new version:* `streak`. No real puck exists yet, and the virtual one comes with the same image.

## E-71 Four boards, and the StopWatch is back
**Decided, 2027-01-01.** The maintainer has ordered the hardware for the prototypes. In the order of their importance: M5Stack StopWatch, LCD 1.85B, CrowPanel 1.46, AMOLED 1.75. Facts and links: [hardware.md](hardware.md).

The StopWatch is what the mission describes: one finished thing with battery, case and magnets, and it can vibrate. That brings back the signal we had to give up in [E-38](#e-38-the-first-three-boards).

**Proposed: we begin with the one that comes last in the list.** The StopWatch will probably arrive last. The AMOLED 1.75 is there in a week and has the same display with the same controller, so it is where the work for the StopWatch starts. The CrowPanel arrives in the same week, but its display driver is uncertain, and it can do the least.

## E-72 Looking back gets the whole width
**Decided, 2027-01-01,** after a first look at the demo data:

- **The page of a habit** has its numbers on top and the calendar below, two months side by side. 30, 60 and 90 days are joined by calendar years, with twelve small months and the habit level of each.
- **Other habits can be laid over the calendar,** to see what goes together.
- **The list** has one line per habit for everything that is planned, with a bell if there is a reminder, and the habit level of the last 30 days as its only column. What is open today is for the puck. If there is no level yet, the list says when it was last.
- **The order changes by hand:** every habit has two rows of dots to drag it by. On the keyboard the arrow keys do the same. The entries in the menu are gone.

**Proposed:**

- Up to three other habits, as small marks below each day. Each has a place, a shape and a colour of its own, because the colours of the domains repeat too often.
- Next to them a sentence that can be checked by counting: "Coffee on 94% of the days with Creative writing, and on 54% of the others". Only from five days on either side, and with the note that this is not a cause.
- A year begins with the month of the first entry. A week belongs to the month in which it ends.

## E-73 The habiton, and three tables
**Decided, 2027-01-02.** One execution of a habit is called a **habiton**: what the photon is to light, the habiton is to a habit. It fits a dead hang, a glass of water and a cigarette alike. What it consists of is fixed before anything else is built on it, because the log has to outlive every version of the app. The result is the [data contract](../../contract/data.md), with very different cases as examples and tests.

- **Three flat tables:** habitons (what happened), habits (what is it), progress (how did it go). The third is calculated from the other two.
- **Duration and number are two columns,** so 1000 words in 45 minutes fit into one row.
- **Not the target, but whether it was reached.** It was 500 words once and 1000 later, and both times it was done. The price: nobody sees afterwards how high it was.
- **How often is not a matter of a single habiton.** Eight glasses a day are an answer of the day, so it is in progress. Marking the eighth glass would be wrong as soon as one is added later.
- **Rounds are one habiton.** Three times 60 seconds are 180. Until now every round was a row of its own, and they could be spread over the day. Whoever wants that does it three times a day.
- **Canceled is a state of its own,** neither done nor an attempt.
- **Domain, kind and aim are in every row,** as they are today. It makes the files larger and every question simpler.
- **No row means it did not happen.** Forgetting to log is up to the user, and can be made up for in the browser.
- **A correction overwrites.** There is a date of the last change, but no history.

**Not taken over:** weights, notes, how it felt, or why somebody stopped. Each could become a column of its own later.

**Proposed:**

- `since` in the table of habits is the first day that matters, so that *not done* and *did not exist yet* differ. For habits from before, HabitPuck takes the day of their first habiton.
- Progress also carries attempts and the sums of duration and number. Otherwise the days without would have to be added by hand before anything can be compared.
- A period that is still running has no verdict until it is decided, as with the habit level.
- An Excel file with the three tables (A-11). Where Excel expects a semicolon, a CSV opens as a single column, and 5.2 is not a number.
- An hour between two rounds is the limit, whatever the day. Before, rounds were added up until midnight.
- On the puck, a swipe down calls off what is running. The cross still means giving up, and that is an attempt.
- The old addresses `/api/export.csv` and `/api/export.json` are gone. Nobody can have relied on them for long, and two truths would be one too many.

## E-74 It stays SQLite
**Decided, 2027-01-02.** The question was whether the log needs a "real" database. SQLite is one, only without a server, and that is the point: one container, one file, and a backup is a copy.

A server such as Postgres pays off with many people on one instance, several servers that write at the same time, or programs that want to ask in SQL over the network. The first two are not our product, and the third is what the [data contract](../../contract/data.md) is for. It also keeps the door open: nobody outside sees the database, so it could be replaced without anyone noticing.

- The table of habitons is `STRICT`, with the rules of the contract as constraints. SQLite would otherwise accept a word where a number belongs.
- *Price:* the data folder must not be on a network share, see [installation](../user/installation.md#settings).
