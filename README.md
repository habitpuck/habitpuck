# HabitPuck

A round habit tracker you can touch. It helps you to track and build habits. Drink a glass of water, read a page, call a friend: pick it on the puck, do it, done. Set it up in the browser and look back there on what became of it.

> **Status:** First prototype. The web app works, the puck so far only as a [virtual puck in the browser](docs/user/hardware.md). English and German.

## Try it

```sh
mkdir habitpuck && cd habitpuck
curl -O https://raw.githubusercontent.com/habitpuck/habitpuck/main/compose.yaml
docker compose up -d
```

Then open http://localhost:8080, have a look at the settings and set up your first puck. The virtual one needs no hardware, and you can have several. [Get started](https://www.habitpuck.de/get-started.html) has the same step by step, also for Synology and Unraid.

To build it from the source, run `docker compose up -d --build` in a clone of this repo. Without Docker, use Node.js 22.18 or newer: `cd web && npm ci && npm run dev`.

The [test run](docs/test-run.md) leads you through everything that works so far in 40 minutes.

```text
 Browser ──────► Web app (one container) ──────► CSV and JSON,
 set up            habits + log                   later Home Assistant and others
                       ▲   │
            finished   │   │  habits
            sets       │   ▼
                    HabitPuck (ESP32)
```

## Layout

- [`web/`](web/README.md): setup of pucks and habits, device API
- [`design/`](design/README.md): colours, fonts and icons for web and puck
- [`firmware/`](firmware/README.md): puck software, on the device and in the browser
- [`contract/`](contract/README.md): interfaces between the parts
- [`locales/`](locales/README.md): all texts, one file per language
- [`library/`](library/README.md): habits to pick from
- [`e2e/`](docs/planning/testing.md): tests in a real browser
- [`docs/user/`](docs/user/README.md): user guide
- [`docs/planning/`](docs/planning/README.md): requirements and planning

Why HabitPuck works the way it does is in a repo of its own: [habitpuck/research](https://github.com/habitpuck/research).

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents read [AGENTS.md](AGENTS.md).

## Hardware

Firmware is planned for three round ESP32-S3 boards: Waveshare AMOLED 1.75, Waveshare LCD 1.85B and Elecrow CrowPanel 1.46. The software is cut so that others can follow, see [supported hardware](docs/user/hardware.md).

## License

© 2026 Stephan Hochhaus <habitpuck@yauh.de>. Licensed under the [EUPL-1.2](LICENSE): use it, change it, sell it, but whoever passes on a changed version must publish its source under the same license.

**The name HabitPuck and the logo are not part of the license.** Say that your project is based on HabitPuck, but give it a name and a logo of its own. Details in [NOTICE](NOTICE).

Bundled software and fonts by others keep their own licenses, see [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
