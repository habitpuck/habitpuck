# Our mission

**HabitPuck is a simple but powerful habit tracker.** A dedicated device that shows your planned habits, is even capable of reminding you, but is first and foremost your tracking buddy. One tap, and it is logged. Fully open, fully yours.

HabitPuck does not intend to judge. Missed days or lost streaks are part of life and don't need to be punished. It tracks and gives you an honest overview. You can use it for simple tracking, habit building, or even habit breaking. **Building and breaking habits are the goals. Tracking and reviewing your log are the ways to get there,** and for some the way is the whole goal. For all of these the first step is to be aware of how often you're doing it. Step 2 is to set a target or goal: How often do you wish to be doing it? Daily, as often as possible, or even not at all? Let HabitPuck help you by setting up reminders to support you in your daily efforts.

Last but not least, HabitPuck plays well with others. Making data accessible and reviewing it is built into it. Your data is yours: it lives on your own computer, never in our cloud, and sharing it into other apps or systems is built in, not a feature you have to fight for.

**This is the core, and it is not up for negotiation.** Everything below follows from it.

## The four pillars

Building and breaking habits are the goals. Tracking and reviewing your log are the ways to get there. The review exists so that you can see your own patterns and act on them: HabitPuck makes patterns visible, it does not tell you what they mean.

```mermaid
flowchart LR
    T["Track<br>one tap, and it is logged"] --> R["Review<br>your patterns, visible"]
    R --> Y{"You draw the conclusions"}
    Y -->|set or change a target| B["Build"]
    Y -->|change a cue or the setting| X["Break"]
    B --> T
    X --> T
```

## Six promises

If two of them get in each other's way, the upper one wins.

1. **Tracking comes first.** One tap is enough, and no tap gets lost. It works without a target, without a phone and without Wi-Fi. Targets, reminders and charts build on that, and none of them may make it slower.
2. **Honest, never judging.** Four times is four. Not "amazing", and not "failed". No points, no penalties, no sad face. Whoever comes back after a break simply goes on.
3. **You set the pace.** Be aware, set a target, get support, in this order, and you can stop after the first. Just tracking is not the beginner's version. Breaking a habit is worth as much as building one.
4. **One thing, one job.** The puck shows, it reminds, it tracks. Setting up and looking back belong in the browser, where there is room for it. What a puck is made of comes second: a small board, an old phone, a hacked e-reader.
5. **Fully open, fully yours.** Your data is on your own computer, and you own all of it. No account, no subscription, no cloud. The code is open, and the [license](../LICENSE) makes sure that nobody can close it.
6. **Plays well with others.** We help you generate insights. For that there is a review in our app, and a way into other systems, wherever you want to look for them. All of your data gets out, at any time, in [formats that are documented](user/your-data.md). You do not have to ask us, or give a reason. It is a one-way street: HabitPuck sends, and the only thing it listens to is a puck or you.

## The test for every idea

Does it

- make tracking quicker or more reliable?
- make the review clearer or more honest?
- help somebody to set a target, or support them on the way, in building a habit or in breaking one?
- make it easier to get the data out?

The first question serves tracking, the second the review, the third building and breaking habits, and the last every one of them. One yes is needed, and no promise may be broken. Otherwise it does not belong here, however good it is. That goes for new ideas and for everything that is already built.

## That is a different product

| Idea | Why it is not HabitPuck |
|---|---|
| Coach, training plans, good advice | We show what you did, not what you should do |
| Points, badges, leagues, comparing with friends | That is a verdict, only with confetti |
| Tasks, notes, appointments | They need to be looked after. A habit needs a tap |
| Import from other trackers, habits ticked off by other systems, one place for all your health data | HabitPuck is where your log begins. Data flows out of it, never in |
| Medical product, or the promise that it works | Nobody has shown that a device builds better habits than an app, [and we say so](https://github.com/habitpuck/research/blob/main/evidence.md#physical-devices) |

Each of them can be built *next to* HabitPuck. The data is there for it. Your own backup can of course be [brought back](user/installation.md#back-up-and-update), and habits can be shared as a file.

## What you can hold us to

- **You use HabitPuck:** If a tap takes too long, a number is wrong or your data does not get out, that is a bug and not a matter of taste. [Tell us](https://github.com/habitpuck/habitpuck/issues).
- **You want to contribute:** Say which promise your idea serves. If there are two ways, the simpler one wins. Taking something away is a contribution, too. [How to start](../CONTRIBUTING.md)
- **You build a habit tracker yourself:** Take what helps you, the license says how. And compete with us: on how fast a tap is, on how honest the overview is, and on how easy it is to leave. Whoever wins, people with habits do.

## How far we are

This is what we build towards, and not all of it is there yet. The web app, the virtual puck and the export as a file work. Still missing are the firmware for real boards and live data for other systems. We build for small ESP32 boards first, other devices are open for whoever brings them. The [roadmap](planning/roadmap.md) has the order.
