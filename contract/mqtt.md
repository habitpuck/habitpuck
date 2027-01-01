# MQTT and Home Assistant

*Not built yet, comes with [M7](../docs/planning/roadmap.md#m7-outputs).*

**What it is for:** current state, reminders and automations. MQTT stores no history. Analysis over months and years reads the log directly from the web app.

The output has two layers:

- **Neutral topics** under `habitpuck/…`. Any program that speaks MQTT can read them.
- **Registration with Home Assistant** through [MQTT Discovery](https://www.home-assistant.io/integrations/mqtt/#mqtt-discovery). Only this part is specific to Home Assistant and can be switched off separately.

The puck itself does not speak MQTT. An existing broker is used.

## Topics

`<user>` and `<puck>` are fixed ids such as `u1` and `p1`. They are part of the path from the start, even while there is only one user, so nobody has to move topics later.

| Topic | Content | Retained |
|---|---|---|
| `habitpuck/status` | `online` or `offline` (last will) | yes |
| `habitpuck/<user>/habits/<id>` | `{"total":5230,"completions":2,"done":false,"streak":5}` | yes |
| `habitpuck/<user>/event` | `{"event_type":"completed","habit":"stand-on-one-leg","value":60,"finishedAt":"…"}` | no |
| `habitpuck/pucks/<puck>` | `{"battery":82,"lastSync":"2027-01-20T07:21:11+01:00"}` | yes |

`total` adds up `value` of all sets that counted, in the unit of the habit: seconds, times, or whatever it names, e.g. words. A set that missed its target or was answered with no is in the log, but neither here nor in `event`. `done` means the goal is met for the current day, week or month. The web app resets it when the next period begins. Habits without a goal have neither `done` nor `streak`, and `completions` is how often it was today.

**Habits to avoid** have neither of them either, because they are never open and never done. They report how often it happened and when last: `{"total":9,"completions":1,"lastDay":"2026-12-19"}`. Their event is `noted` instead of `completed`.

## In Home Assistant

There is one device per user ([example](examples/mqtt-discovery.json)) and one per puck ([example](examples/mqtt-discovery-puck.json)).

| Entity | What for |
|---|---|
| Habit total (`sensor`, `state_class: total`, with the unit of the habit) | simple trends, not guaranteed to be complete |
| Habit done (`binary_sensor`) | automations, reminders |
| Habit streak (`sensor`) | display |
| Set finished (`event`) | automation right after a set |
| Battery and last sync, per puck | charging hint, notice a silent puck |

**Why a running total and not a daily value:** Home Assistant derives values per hour, day and month from it and keeps them for good. A total that never resets also survives deleting a set later. New habits report `0` first, because the first value is the starting point.

## Behaviour

- Registration goes to `homeassistant/device/habitpuck_<user>/config` and `homeassistant/device/habitpuck_puck_<puck>/config`, not retained. It is sent on start, on changes, and whenever `homeassistant/status` says `online`.
- Archived habits are removed: their components are sent once with only `p`, then left out.
- Entities are tied to fixed ids. Renaming a habit does not lose history.
- Entity names are sent in the user's language. Ids and topics never change with it.

## Known limit

Home Assistant books a value at the time it arrives. Sets done away from home therefore show up on the day of the sync. Our own log and the streak use the real time. For looking back, the log is always right.
