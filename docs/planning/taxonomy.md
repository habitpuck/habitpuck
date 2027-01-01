# Taxonomy of habits

A habit has three aspects: **track, target, remind**. They are the three tabs of the form, and the list says them in one line. Decided in [E-57](decisions.md#e-57-track-target-remind).

| Aspect | Question | Fields |
|---|---|---|
| **Track** | What do you want to track, and how? | domain, `kind`, name, `mode`, `unit`, `interval`, `endSignals`, `stopOnMotion` |
| **Target**, optional | What is your plan: how often, how much, and tied to what? | `goal`, `target`, `sets`, `trigger`, `attempts` |
| **Remind**, optional | Should the puck remind you: when, and with which words? | `reminder` |

The aspects never depend on each other. Reading can be time or a number of pages, daily, twice a week or without any target. Nothing in the software may assume that, say, everything social is weekly.

Which pucks show a habit is not part of its description. That choice sits below the three tabs and only appears with several pucks.

## Track: domain, then kind

You choose the domain first. Only then the kinds in it appear. Only the kind is stored, the domain follows from it and gives the colour.

| Domain | Kind | Belongs here |
|---|---|---|
| **Body**, orange | `move` | walk, cycle, take the stairs, dance |
| | `strength` | push-ups, plank, squats |
| | `mobility` | balance, hips, shoulders |
| | `stretch` | legs, back, neck |
| | `health` | teeth, skin, vitamins |
| | `nourish` | drink water, vegetables, cook fresh |
| | `rest` | sleep, a nap, a real break |
| | `otherBody` | anything else for the body |
| **Mind**, blue | `learn` | read, vocabulary, a course |
| | `focus` | one thing without interruption, phone away |
| | `otherMind` | anything else for the mind |
| **Emotion**, violet | `mindful` | meditate, breathe, do nothing |
| | `reflect` | journal, look back at the day |
| | `gratitude` | three good things |
| | `otherEmotion` | anything else about feelings |
| **Social**, pink | `contact` | call, write, ask how it is going |
| | `together` | eat, play, go out |
| | `kindness` | say thanks, help, give |
| | `otherSocial` | anything else with people |
| **Practical**, green | `home` | tidy, laundry, plants |
| | `organise` | plan, post, money |
| | `otherPractical` | anything else that needs doing |
| **Creative**, yellow | `music` | play, sing, listen |
| | `write` | stories, letters |
| | `make` | draw, paint, craft, build |
| | `otherCreative` | anything else you create |
| **Other**, grey | `other` | whatever fits nowhere else |

Every domain has an "Other", so nobody has to leave the right one because of a missing kind. It uses the picture of the domain. The web app calls domains *areas*.

## Track: the way to record it

| In the form | Mode | Signal at the end |
|---|---|---|
| Tick off | `check` | none, you are looking at the puck |
| Count | `count` | none, for the same reason |
| Time, without a length | `stopwatch` | none, you stop it yourself |
| Time, with a fixed length as target | `countdown` | yes, sound and vibration unless you switch them off. Nobody watches a countdown until it is over |
| Intervals | `interval` | yes, at every change and at the end, for the same reason |
| On movement | `motion` | none, you have opened the door yourself |

**On movement** counts once whenever the puck is moved, for example on the door of a fridge. A tap counts as well. Motion can also stop a time, when the puck is picked up or let go.

## Target: aim, rhythm, amount, trigger

| Aim | Goal | On the puck |
|---|---|---|
| No target | none | every time is counted, never open, never done |
| Do it regularly | a rhythm | open until it is done |
| Not too often | a limit, only for ticking off and movement | never open, never done, asks before it is noted |

| Rhythm | Goal |
|---|---|
| Daily | once a day |
| Several times a day | *n* times a day |
| On certain days | *n* times on these weekdays |
| Several times a week, or a month | *n* times in the calendar week or month |
| Every few days | due again *n* days after the last time |

| Limit ([E-50](decisions.md#e-50-habits-to-avoid)) | Goal |
|---|---|
| Not at all | at most 0 times |
| Now and then | at most *n* times a day, week or month |

**"Every few days" counts from the last time**, not from a fixed calendar. Whoever waters the plants a day late does not have to water them again two days later. The other rhythms follow the calendar.

**Amount:** a number or a length is optional as well. With one, less is an attempt. Without one, whatever you enter or measure counts.

| Trigger | Example | What the puck does with it |
|---|---|---|
| Whenever | whenever I come home | shows it |
| Always after | after breakfast | shows it. If it is another habit, the puck offers this one right after it |
| Always before | before going to bed | shows it |

## Remind: times, words, signals

A reminder has up to eight times a day, a sentence of your own if you like, and a choice of beeping and vibrating. The display always takes part, and so do lights if a puck has any.

| Aim | When the puck speaks up |
|---|---|
| Do it regularly | while it is open, at most three times per time |
| No target | until it has been done as often as there were times today |
| Not too often | once at each time, as a note |

**Reminder and signal at the end are two things.** The first calls you to a habit, the second tells you that you are done with it. Each has its own choice of signals.

## Rules

1. **Habits are actions.** "Get fitter" is a goal, "walk around the block" is a habit. If you cannot tell how to measure it, it is still too big.
2. **Exactly one kind.** A walk with a friend is `move` or `together`, whichever is the reason you go. The user decides, there is no wrong answer.
3. **Kinds describe, they do not rank.** No domain is worth more, no balance score, no hint that "Social" is empty.
4. **A new kind needs three habits that fit nowhere else.** Otherwise the list grows until choosing becomes work.
5. **Colour never stands alone.** The domain also has a name and every kind its own picture. Whatever is chosen carries a check mark, and whatever is done says so in words.
