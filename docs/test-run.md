# Test run

Tries everything that works so far, in about 40 minutes. You need Docker **or** Node.js 22.18 or newer, and a current browser.

## 1. Start

**With Docker**

```sh
cp .env.example .env
docker compose up -d --build
```

Run the second line again after every update.

**With Node.js**

```sh
cd web && npm ci && npm run dev
```

Open http://localhost:8080. You see "Set up HabitPuck" with all settings.

| Do this | This should happen |
|---|---|
| Look at the address for your pucks | It is filled in with the one you have open, and a note says that only this computer can use `localhost` |
| Enter your computer's IP address without `http://`, e.g. `192.168.178.20:8080` | The `http://` appears by itself, and the note is gone |
| As purpose, choose **Development**. With Node.js it is set already and cannot be changed | Virtual pucks are always allowed now |
| Click **Save and continue** | "Set up your first puck" appears, and that everything here is deleted at the next start. The folder `data`, or `web/data` with Node.js, now has a file `habitpuck.ini` with your settings |

Development mode has a database of its own, so nothing here touches real data.

> If port 8080 is taken: with Docker, set `HP_DOCKER_PORT=8081` in `.env`. With Node.js, start it with `HP_PORT=8081 npm run dev`.

## 2. Go through it

**Start with a new puck**

| | Do this | This should happen |
|---|---|---|
| 1 | Click **Start virtual puck** | The puck slides in and shows a four-digit code. A moment later the web app shows the same code and what the puck can do |
| 2 | Give it a name, click **Add this puck** | The puck goes to the right edge, where a handle with its name stays. Its page is empty and offers **New habit** and **Pick from the library** |
| 3 | Click the handle, then click it again | The puck slides in and out |

**One thing only**

| | Do this | This should happen |
|---|---|---|
| 4 | **New habit**. Click **Save habit** right away | It says that the name is missing, and the cursor is in the headline |
| 5 | Type "Swear jar", choose *Emotion* and *Reflection*, save | The form closes, and the habit is in the list. No target is needed |
| 6 | Open the puck and tap it three times | The whole puck is the button, and the number goes up with every tap |
| 7 | Tap the arrow on the puck within five seconds, then click the habit in the browser | One less. Its page has a calendar, and under *Today* it says "2× today" |
| 8 | Click **Update habit settings**, choose **On movement**, save. Press **Move the puck** twice in a row, wait three seconds, press it again | Two more, not three: quick movements count as one |

**Six simple habits**

| | Do this | This should happen |
|---|---|---|
| 9 | Archive "Swear jar". Open the library and add six habits that you only tick off, e.g. "Floss", "Coffee", "Get some fresh air", "Make the bed", "Say thank you", "Write a journal" | Habits appear only after you chose an area. Afterwards the list has one line for each, and the puck six segments |
| 10 | Tap some of them, among them "Coffee" | Done ones are pale with a tick, and the band closes. "Coffee" has no target and shows a number instead |
| 11 | Press **Eight on a page**, look, and press **Six on a page** | Names get shorter and segments narrower. What a finger thinks of it will only show on the real displays |
| 12 | In the list, drag a habit to another place by the dots on its left | The others make room, and the puck changes its order as well |

**Habits with targets and reminders**

| | Do this | This should happen |
|---|---|---|
| 13 | **New habit** "Write": *Creative*, *Writing*. *Track*: **Count**, unit `words`. *Target*: **Do it regularly**, **A fixed number** of 1000. *Remind*: one or two minutes from now, "1000 words yet?". Save, put the puck away and wait | The tabs show their questions until you answer them, and can be used in any order. At that time the handle of the puck turns yellow and shows a bell |
| 14 | Open the puck. Tap play on the reminder and enter a number below 1000, then do it again with 1000 | The reminder is still there, in your words. Plus and minus move in steps of 50. The first number is logged as an attempt, the second counts |
| 15 | **New habit** "Read": *Mind*, *Learning*. *Track*: **Time**. *Target*: **Do it regularly**, **A fixed time** of 1 minute. On the puck, tap it, then **Go!**, then press **Fast-forward** | "Ready? Go!", strokes that go out one by one, a sound at the end and the question "Did you finish?" |
| 16 | Do "Read" once more and do not answer. Once it has counted by itself, open its settings, choose **As long as you like**, start it and stop it after a few seconds. Then start it again and swipe down | Now it is a stopwatch, and whatever it records counts. The last one is in the log as called off |
| 17 | **New habit** "Breathe": *Emotion*, *Mindfulness*. *Track*: **Intervals**, template *Box breathing* | On the puck a disc grows and shrinks, and it counts 1 to 4 in every step |
| 18 | **New habit** "Sweets": *Body*, *Food and drink*. *Target*: **Not too often**, at most 2 times a week. Tap it on the puck | It is dark in the circle and not part of what is left for today. The puck asks "Happened?", then says "Noted" |
| 19 | Edit "Floss": under *Target*, *Always after* "Read". Do "Read" on the puck, then go on | The puck offers "Floss" next |

**Everything around it**

| | Do this | This should happen |
|---|---|---|
| 20 | Press **Cut the Wi-Fi**, tick something off, press **Restore the Wi-Fi** | The puck works offline and shows a small symbol. It reaches the log once Wi-Fi is back |
| 21 | Click **Add another puck**, start another virtual one, call it "Bathroom". Create a habit there | Each has a handle of its own. Only "Bathroom" shows the new habit. Below the tabs you can put it on every puck |
| 22 | Open **About this puck** on "Bathroom", remove it | Its habit is listed under *Not on any puck*, log included |
| 23 | In the settings, tick **With the log** and click **Export everything**. Then create a habit, delete something in the log, and **Import a setup** with that file | It is back, once. The new habit is in the archive |
| 24 | Open the menu next to a habit, choose **Export**. Then choose **Import from file** in the menu at the top of the list | The habit is there a second time, because this file is for sharing |
| 25 | Switch to *Deutsch* in the settings, then back | Web app and pucks change together. Names of habits stay as they are |
| 26 | In the log, open **Download** and take **Habitons**, then **Progress** | One line for each time you did something, and one for each habit and day. Both can be read in a spreadsheet |
| 27 | Restart: `docker compose restart`, or stop and start `npm run dev`. Reload the page | Empty again, it starts with "Set up your first puck". The settings are still there |

At any time: the back button of the browser takes you one page back, and a large name becomes a field when you click it.

**For real**

| | Do this | This should happen |
|---|---|---|
| 28 | Go to the settings, choose **Production** under *Server* and save. With Node.js, run `npm start` instead of `npm run dev` | The line about deleting is gone. It asks for the first puck, because this mode has data of its own |
| 29 | Add a puck and a habit, tick it off. The controls for testing are gone. Restart and reload | Everything is still there, puck included |
| 30 | In the settings, choose **Demo** and save | A test puck is at the edge, with seven habits and a made-up year in the log. Nobody had to add it |
| 31 | Click "Plank", then **2026** | Twelve months with a percentage each. The small number next to the large one includes the attempts |
| 32 | Go back, click "Creative writing", then **2026**, and under *Compare with* choose "Coffee" | Small marks below the days, and a sentence: coffee is far more frequent on days with writing |
| 33 | Choose **Production** again and save | Your puck and your habit are back |
| 34 | Under *Virtual pucks*, choose **Not allowed**, save, and click **Add another puck** | The virtual one is not offered any more. The one you have still works |

## 3. Run the automatic checks

```sh
npm ci && (cd web && npm ci)
scripts/check.sh
```

It needs Node.js and, for the firmware core, a C++ compiler (on a Mac: `xcode-select --install`). At the end it says "All checks passed".

The same run as above, by a program in a real browser:

```sh
npx playwright install chromium
npm run e2e
```

What is tested where: [testing.md](planning/testing.md).

## Not part of this test

- **The real puck.** There is no firmware for the device yet, see [supported hardware](user/hardware.md). The virtual puck runs the same code for habits, screens, reminders and sync, but says nothing about battery, vibration or sleep.
- **Calendar of all habits, charts and the year in review.** So far there is only the page of a habit. The rest comes next, see [looking back](planning/looking-back.md).
- **MQTT, Home Assistant and setup over USB.** They follow in later [milestones](planning/roadmap.md).

## Start over

Development mode does that by itself at every start. Reload the page afterwards. Virtual pucks of the old database are cleared away, unless they still have something to hand in. To see "Set up HabitPuck" again, delete `habitpuck.ini` and restart.

## Something is wrong?

If it does not start, the reason is the last line of `docker compose logs habitpuck`, e.g. a setting that makes no sense.

Write down what you did, what you expected and what happened, plus the browser and `docker compose logs habitpuck`. Then [open an issue](https://github.com/habitpuck/habitpuck/issues).
