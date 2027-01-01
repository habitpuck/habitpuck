# Contributing

Thank you for wanting to help. HabitPuck is a hobby project, so answers may take a few days.

## Good ways to start

- **Try it and tell us what confused you.** The [test run](docs/test-run.md) takes 40 minutes.
- **Translate.** One file per language, no code: [locales/README.md](locales/README.md).
- **Bring a device.** Another board, an old phone, a hacked Kindle: [supported hardware](docs/user/hardware.md) says what is needed. We build for ESP32 ourselves, the rest is up to you.
- **Add to the library.** Good habits to pick from, one line each: [library/README.md](library/README.md).
- **Correct us.** Studies and reasons are in [habitpuck/research](https://github.com/habitpuck/research).

## Before you write code

Read [our mission](docs/what-is-habitpuck.md). It is one page, and it decides what gets in: every idea has to pass [four questions](docs/what-is-habitpuck.md#the-test-for-every-idea).

For anything larger than a fix, open an issue first and say which promise it serves. HabitPuck stays small on purpose, and some ideas were left out for a [reason](https://github.com/habitpuck/research/blob/main/decisions.md#what-we-left-out).

How the repo works, its fixed rules and all commands are in [AGENTS.md](AGENTS.md). It is written for people and coding agents alike.

## Pull requests

- One topic per pull request, with a sentence on why.
- `scripts/check.sh` passes, and `npm run e2e` if anyone can see the change. GitHub runs both as well.
- New behaviour and fixed bugs come with a test. Which level: [testing.md](docs/planning/testing.md).
- Text goes into `locales/`, examples come from different areas of life, not mainly from sport.
- If you used an AI model, that is fine. You are responsible for the result, and you have read it.

## License of your contribution

By contributing you agree that your work is published under the [EUPL-1.2](LICENSE), like the rest. You keep your copyright. Only send what you are allowed to pass on, and name the source if it is not your own.
