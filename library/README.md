# Library

Good habits to pick from in the web app. They are ideas, not a catalogue: a short list from every area of life, and sport is only one of them.

## Add a habit

1. Add a line to [habits.json](habits.json), next to others of its domain.
2. Give it a name in every language: `library.habit.<id>` in [`locales/`](../locales/README.md). A missing translation shows up in English.
3. Run `node scripts/build-locales.mjs`. It tells you what is missing.

```json
{"id": "drink-water", "kind": "nourish", "mode": "check", "goal": {"times": 8, "period": "day"}}
```

| Field | Meaning |
|---|---|
| `id` | unique, never changes |
| `kind` | what it is about, see [taxonomy](../docs/planning/taxonomy.md#track-domain-then-kind). The domain follows from it |
| `mode` | `check`, `count`, `countdown`, `stopwatch`, `interval` or `motion`, which counts whenever the puck is moved |
| `target` | seconds for a countdown, a number for `count` |
| `unit` | what is counted, a key under `library.unit.*` in `locales/` |
| `template` | for `interval`: `work`, `workout` or `box` |
| `goal` | the target, as in the [contract](../contract/openapi.yaml). Leave it out if the habit is only tracked |
| `times`, `signals` | a reminder, and whether it beeps (`sound`) or vibrates (`vibration`). Use it only where the habit makes no sense without |

## What fits

- **An action, small enough for a bad day.** "Get fitter" is a wish, "walk around the block" is a habit.
- **Something many people would pick.** Everything else is quickly typed in.
- **No health promises** and nothing that can hurt if done wrong.
- **No verdict.** "Coffee" is there to be counted, not to be given up. Whoever wants a limit sets one.
