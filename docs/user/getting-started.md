# First steps

> The virtual puck works. Connecting a real one follows with M5.

## 1. Set up your first puck

When you open HabitPuck for the first time, it shows its [settings](installation.md#settings). After that it asks for your puck.

**Virtual puck:** It lives in your browser and does what a real one does. Good for trying things out, or if you have no device.

1. Click **Start virtual puck**. It slides in and shows a code.
2. The web app finds it and shows the same code, plus what the puck can do: sound, vibration, motion and so on. The puck checks that once, by itself. From then on you are only offered what it can do.
3. Give it a name and click **Add this puck**. It goes to its place at the right edge. Click its handle there whenever you want to use it.

It stays in this browser. In another browser you can change its habits but not use it.

**Real puck** *(from M5)*

1. Open the web app on a computer in Chrome, Edge or Firefox (151 or newer). It has to be an address with `https://`, or `localhost` on the computer that runs HabitPuck.
2. Connect the puck with a USB-C data cable and switch it on.
3. Click **Connect puck** and choose it from the list. If it has no firmware yet, it gets it now.
4. Enter your Wi-Fi and password. The password goes straight to the puck, the server does not see it.
5. The puck beeps, lights up and asks you to press a button, as far as it has any. So the web app knows what it can do.
6. Give it a name. Then unplug the cable, you only need it for charging from now on. Everything you change in the browser reaches the puck over Wi-Fi.

| Message | What helps |
|---|---|
| The puck is not in the list | Try another cable, some can only charge |
| Wi-Fi not found | The puck only does 2.4 GHz, not 5 GHz |
| Wrong password | Enter it again, upper and lower case matter |
| Server not reachable | Open the address on your phone in the same Wi-Fi. If that fails too, the problem is the server or the address |

## 2. Pick your habits

The page is empty at the start and offers two ways: **New habit** or **Pick from the library**. In the library you choose an area first, then you see the habits in it. Two or three are plenty to start with.

Start with the **name**, the cursor is there already. Wherever you see a pencil next to a large name, a click changes it.

Below are three tabs: **Track, Target, Remind**. Only the first one is needed. You can save after it, and add a target or a reminder once you know more.

### Track: what do you want to track?

Choose an area, e.g. *Mind*, then the kind, e.g. *Learning*. They decide colour and picture. If two fit, take the one that is your reason for doing it. If none fits, every area has an *Other*.

Then choose how you track it:

| Way | How it runs | Good for |
|---|---|---|
| Tick off | one tap | a glass of water, a call, a swear word |
| Count | you confirm how many it was | pages, words, push-ups |
| Time | runs until you stop it, or until a time you set is over | reading, a walk, an instrument |
| Intervals | several times in turn, repeated in rounds | work and break, box breathing, a workout |
| On movement | counts by itself whenever the puck is moved, a tap counts as well | the door of your fridge |

**Count** has a unit. Choose one from the list or type your own.

**Intervals** start with a template: *Work and break*, *Workout* or *Box breathing*. Then change whatever you like: up to eight steps, how long each one takes, what it is called, how many rounds. Lengths are in minutes, seconds or counts. One count takes a second, and the puck counts it up.

**Time** can also stop by itself when you pick the puck up or let go of it.

### Target: what is your plan?

| Your plan | What it means |
|---|---|
| No target | Every time is counted, and that is all. Good for finding out how things are |
| Do it regularly | Daily, several times a day, on certain days, several times a week or month, or every few days. The puck shows it as open until it is done |
| Not too often | At most so often, or not at all. For ticking off and movement, e.g. sweets, alcohol or the fridge. You note it when it happens, there is nothing to do on all the other days |

"Every few days" counts from the last time: if you water the plants a day late, the next date moves too.

**How much?** is optional as well, and so are several rounds of it, such as three times 60 seconds. With a target, less is logged as an attempt, and numbers do not add up over the day: you enter your 1000 words once you have them. A time with a fixed length runs down and asks "Did you finish?" at the end. Countdown and intervals beep and vibrate unless you switch that off.

**What starts it** ties a habit to something you do anyway: *always after* breakfast, *always before* going to bed, or *whenever* you come home. If it is another habit of yours, the puck offers this one right after it.

### Remind: should the puck speak up?

Choose one or several times of the day, and what it should say, e.g. "Time for a stretch!". It always shows up on the display. Beeping and vibrating are up to you. More in [Use the puck](using-the-puck.md#reminders).

## 3. How is it going?

The list shows the **habit level** of the last 30 days: how much of a habit is it, from 0 to 100%? Click a habit for more: a calendar of 30, 60 or 90 days, or a whole year with the level of every month.

- **With a target,** it is what you did, divided by what you planned. 26 of 30 evenings are 87%, six of eight glasses are 75% of a day. More than planned does not count extra.
- **With a limit,** it is how much of the time you went over it. Sugar every day is 100% habit. Here you want the number to fall.
- **Without a target,** it is on how many days it happened, and next to it in how many weeks.
- **Attempts,** such as four of five pull-ups or 40 of 60 seconds, always show in the calendar as *not quite*. Under *Target*, *Advanced* you can include them in the habit level. A small number next to the large one then tells what it would be with them.

A new habit starts low and grows, because three days are not a habit yet. If you change the target, the past is read with the new one. Whatever you got done stays done.

**Does it go together?** Under *Compare with*, pick up to three other habits. They show up as small marks below each day, and a sentence tells how often both were done on the same day.

There are no streaks. One missed day costs you a few percent, not everything.

## 4. Connect other programs

This step is optional. See [Home Assistant](home-assistant.md).

## Changing things later

- **Habits:** change them in the browser at any time. The puck picks up the change the next time it wakes up and reaches your Wi-Fi.
- **Share habits:** open the menu next to one and choose **Export**, or **Export all** at the top of the list for all habits of this puck. Whoever gets the file chooses **Import from file**. It holds the habits, not your log and not your settings.
- **Back up or move everything:** see [Back up](installation.md#back-up-and-update).
- **Order:** drag a habit by the dots on its left, or use the arrow keys there. The puck shows them in the same order.
- **Settings of a habit:** click it, then **Update habit settings**.
- **Another puck:** click **Add another puck**. As soon as you have several, every habit has a choice below the tabs: on every puck, or only on some. A new habit starts on the puck you are looking at.
- **Several virtual pucks:** up to six fit in one browser. All of them keep running, and each has its own handle at the edge.
- **Remove a puck:** open **About this puck**. Your habits and the log stay. Habits that were only on this puck are listed under *Not on any puck*. Habitons it has not sent yet stay on the puck until you add it again.
- **Replace a puck:** connect the new one, and under *Which puck is this?* choose the old one. It gets the same name and habits.
