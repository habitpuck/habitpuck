# Home Assistant

> Draft, applies from M7.

Home Assistant is one way to use your data. Other programs can read the same data over MQTT or as [CSV and JSON](your-data.md).

HabitPuck shows you today and, from M3, the past as well. Home Assistant shows them next to your other devices and can remind you on your phone, while the puck [reminds you by itself](using-the-puck.md#reminders). For looking back over a long time, use HabitPuck itself. There, every day is right.

## Connect

1. Set up the [MQTT integration](https://www.home-assistant.io/integrations/mqtt/) in Home Assistant if you do not have it yet.
2. In HabitPuck, go to **Settings → Outputs**, switch on MQTT and enter your broker. You can also use the `.env` file.
3. In Home Assistant, open **Settings → Devices & services → MQTT**. The device **HabitPuck** appears there.

## What you get

| Entity | Example | What for |
|---|---|---|
| *Habit* total | 5230 s | charts |
| *Habit* done | on or off | reminders |
| *Habit* level | 87% | display |
| Set finished | reading, 900 s | automation right after a set |
| Battery, last sync | 82% | charging hint |

## Chart: reading per day

Use the **statistics graph** card. The entity is a running total, so choose **change** as the value:

```yaml
type: statistics-graph
title: Reading per day
entities:
  - sensor.habitpuck_read_total
stat_types:
  - change
period: day
days_to_show: 30
chart_type: bar
```

## Automation: evening reminder

```yaml
triggers:
  - trigger: time
    at: "20:00:00"
conditions:
  - condition: state
    entity_id: binary_sensor.habitpuck_read_done
    state: "off"
actions:
  - action: notify.notify
    data:
      message: Time for a few pages?
```

The device page in Home Assistant shows the exact names of your entities. They depend on the language you use.

## Good to know

- Sets done away from home appear in the chart on the day the puck sends them. In HabitPuck they are on the right day.
- If you rename a habit, its history stays. If you archive it, it disappears from Home Assistant.
