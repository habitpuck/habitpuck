# MQTT and Home Assistant

*Not built yet, comes with [M7](../docs/planning/roadmap.md#m7-outputs).*

**What it is for:** current state, reminders and automations. MQTT stores no history. Analysis over months and years reads the log directly from the web app.

The output has two layers:

- **Neutral topics** under `habitpuck/…`. Any program that speaks MQTT can read them.
- **Registration with Home Assistant** through [MQTT Discovery](https://www.home-assistant.io/integrations/mqtt/#mqtt-discovery). Only this part is specific to Home Assistant and can be switched off separately.

The puck itself does not speak MQTT. An existing broker is used. **HabitPuck only sends.** There is no topic to tick something off, and there will be none ([E-69](../docs/planning/decisions.md#e-69-the-mission-decides)).

## Topics

`<user>` and `<puck>` are fixed ids such as `u1` and `p1`. They are part of the path from the start, even while there is only one user, so nobody has to move topics later.

| Topic | Content | Retained |
|---|---|---|
| `habitpuck/status` | `online` or `offline` (last will) | yes |
| `habitpuck/<user>/habits/<id>` | `{"total":5230,"completions":2,"done":false,"level":87}` | yes |
| `habitpuck/<user>/event` | `{"event_type":"completed","habit":"stand-on-one-leg","duration":60,"endedAt":"…"}` | no |
| `habitpuck/pucks/<puck>` | `{"battery":82,"lastSync":"2027-01-20T07:21:11+01:00"}` | yes |

`total` adds up `duration` or `count` of everything finished, in seconds or in the unit of the habit, e.g. words. For a tap it is how often. Attempts are in `total`, as in the [data contract](data.md), but they are no `event`. What was canceled is in neither. `done` means the goal is met for the current day, week or month. The web app resets it when the next period begins. Habits without a goal have no `done`, and `completions` is how often it was today. `level` is how much of a habit it is, [in percent](../docs/planning/looking-back.md#habit-level), the same number as in the web app.

**Habits to avoid** have no `done`, because they are never open and never done. They report how often it happened and when last: `{"total":9,"completions":1,"lastDay":"2026-12-19","level":33}`. For them a falling level is the good news. Their event is `noted` instead of `completed`.

## In Home Assistant

There is one device per user ([example](examples/mqtt-discovery.json)) and one per puck ([example](examples/mqtt-discovery-puck.json)).

| Entity | What for |
|---|---|
| Habit total (`sensor`, `state_class: total`, with the unit of the habit) | simple trends, not guaranteed to be complete |
| Habit done (`binary_sensor`) | automations, reminders |
| Habit level (`sensor`, in percent) | display |
| Habiton finished (`event`) | automation right after it |
| Battery and last sync, per puck | charging hint, notice a silent puck |

**Why a running total and not a daily value:** Home Assistant derives values per hour, day and month from it and keeps them for good. A total that never resets also survives deleting a habiton later. New habits report `0` first, because the first value is the starting point.

## Behaviour

- Registration goes to `homeassistant/device/habitpuck_<user>/config` and `homeassistant/device/habitpuck_puck_<puck>/config`, not retained. It is sent on start, on changes, and whenever `homeassistant/status` says `online`.
- Archived habits are removed: their components are sent once with only `p`, then left out.
- Entities are tied to fixed ids. Renaming a habit does not lose history.
- Entity names are sent in the user's language. Ids and topics never change with it.

## Known limit

Home Assistant books a value at the time it arrives. Habitons from away therefore show up on the day of the sync. Our own log and the habit level use the real time. For looking back, the log is always right.
