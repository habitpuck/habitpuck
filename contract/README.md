# Contract

How the parts talk to each other. Whoever changes an interface changes these files first.

| File | Between | How |
|---|---|---|
| [openapi.yaml](openapi.yaml) | puck and web app | HTTPS. `announce` until the puck is added, then one call to `sync` at a time |
| [usb-provisioning.md](usb-provisioning.md) | browser and puck | USB-C, only during setup |
| [mqtt.md](mqtt.md) | web app and Home Assistant or others | MQTT, optional |
| [data.md](data.md), [data.yaml](data.yaml) | HabitPuck and everything that reads the log: spreadsheets, Grafana, R, and the web app itself | three tables as JSON and CSV |
| [openapi.yaml](openapi.yaml), schema `HabitFile` | habits to share and import | a JSON file, [example](examples/habit-file.json) |
| [openapi.yaml](openapi.yaml), schema `SetupFile` | backup, and moving to another HabitPuck | a JSON file with everything except tokens and passwords |

The files in [`examples/`](examples/) are test data for both sides. They must always match the schema. Habit names belong to the user and may contain any character.

**For other programs:** everything under `/api/data/v1/`, as described in the [data contract](data.md). How to use it: [user guide](../docs/user/your-data.md). Every other address under `/api/` that is not part of the device API belongs to the web app alone and changes without notice.

## Versions

The device API and the data carry their version in the path (`/api/device/v1`, `/api/data/v1`). New optional fields are allowed, and both sides ignore unknown fields. Anything else needs `v2`.

Interfaces carry codes and values, never sentences. Each side turns them into text in the user's language.
