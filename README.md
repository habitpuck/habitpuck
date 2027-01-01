# HabitPuck

**[www.habitpuck.de](https://www.habitpuck.de)** shows what it is, how it works and how to get it running.

> **A simple but powerful habit tracker.** A dedicated device that shows your planned habits and can remind you, but is first and foremost your tracking buddy. One tap, and it is logged. No verdict, just an honest overview. Your data goes wherever you want it. Fully open, fully yours.

That is [our mission](docs/what-is-habitpuck.md), and it decides what gets in.

**Status:** First version. The web app and a virtual puck in the browser work, firmware for real boards is next.

## Run it

```sh
mkdir habitpuck && cd habitpuck
curl -O https://raw.githubusercontent.com/habitpuck/habitpuck/main/compose.yaml
docker compose up -d
```

Then open http://localhost:8080. Synology, Unraid and everything else: [get started](https://www.habitpuck.de/get-started.html).

## Find your way

- **Use it:** [user guide](docs/user/README.md), [your data](docs/user/your-data.md), [hardware](docs/user/hardware.md)
- **Help:** [CONTRIBUTING.md](CONTRIBUTING.md), and [AGENTS.md](AGENTS.md) for how the repo works
- **See what comes next:** [roadmap](docs/planning/roadmap.md)
- **Read why:** [habitpuck/research](https://github.com/habitpuck/research)

## License

© 2026 Stephan Hochhaus <habitpuck@yauh.de>, [EUPL-1.2](LICENSE). Name and logo are [not included](NOTICE). Software and fonts by others: [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
