# Testing

How we make sure that a change breaks nothing. Decided in [E-43](decisions.md#e-43-tests-and-code-quality).

## What is tested where

| Level | What | Where | Takes |
|---|---|---|---|
| Rules | Progress, habit level, time zones, rhythms, what a habit looks like in words, what virtual pucks store | `web/tests/progress.test.ts`, `habit.test.ts`, `look-back.test.ts`, `order.test.ts`, `virtual.test.ts` | a second |
| Server | Settings, database, updates from every earlier version, every route, refused input, the made-up year | `web/tests/config.test.ts`, `store.test.ts`, `api.test.ts`, `demo.test.ts` | a second |
| Borders | Nobody imports what is not theirs, every table has one owner | `web/tests/modules.test.ts` | a second |
| Contract | Examples, server, design and library agree on the same shapes and names. Very different habits fit into the data that leaves HabitPuck | `web/tests/contract.test.ts`, `data.test.ts` | a second |
| Docs | Links, numbers of requirements, settings, boards and tests in the docs match the repo | `web/tests/docs.test.ts` | a second |
| Firmware core | Course of a habiton, rounds, signals, reminders, triggers, sync, storage, broken answers | `firmware/tests/core_test.cpp` | seconds |
| Browser | The way from an empty container to a finished habit, with the real server and the real firmware as virtual puck | `e2e/`. `use-cases.spec.ts` covers the three ways to use a puck | 8 minutes |
| By hand | Does it feel right? | [test-run.md](../test-run.md) | 40 minutes |
| Device | Sleep, wake-up, battery, sound, touch | checklist follows with M4 | |

As much as possible belongs to the upper levels, because they are fast and say precisely what is wrong. The browser tests cover each path once, not every variant.

## Run them

```sh
scripts/check.sh      # everything except the browser
npm run e2e           # in a browser, once before: npx playwright install chromium
npm run format        # formats everything
```

`CHROME_PATH=/path/to/chrome npm run e2e` uses an installed Chrome instead. `npx playwright test --ui` shows each step.

GitHub runs the same on every pull request, see [check.yml](../../.github/workflows/check.yml). In addition it builds the virtual puck from source and starts the container.

## Rules

1. **A bug gets a test first.** It fails, then comes the fix.
2. **New behaviour comes with a test** on the highest level of the table where it can be tested.
3. **Test names say what the user can rely on:** "a removed puck takes no habit with it", not "removePuck works".
4. **Tests are independent.** Every browser test has a server and a database of its own.
5. **No fixed date without a set clock.** Server and core get their time from outside.
6. **Coverage is a floor, not a goal:** 95% of the lines and 90% of the branches for server and logic. `scripts/test-core.sh --coverage` shows the firmware core.
7. **An ignored rule needs its reason** in the same line, for the linter as well as for skipped tests.

## What the tools look for

- **Biome:** format, unused code, `any`, functions that are too nested, missing dependencies in hooks.
- **TypeScript** in strict mode, also for tests.
- **C++ compiler:** all warnings are errors. The core tests run with checks for memory errors and undefined behaviour.
- **axe:** contrast, labels and roles on every page (WCAG 2.1 AA).
- **`build-locales.mjs`:** missing, unused and broken texts, characters that the puck cannot show.
- **`sim-stamp.sh`:** whether the virtual puck was built from the current firmware.

## Not covered yet

- The screens of the puck. Their code runs in the browser tests, but nobody checks the picture. A look at the virtual puck has to do.
- `boards/` for real devices.
- `scripts/update.sh`.
