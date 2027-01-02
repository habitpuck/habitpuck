# Install

HabitPuck is one container with one folder for your data. The image is ready-made, for 64-bit computers with an Intel, AMD or ARM processor. A Raspberry Pi 4, a NAS or an old laptop is enough.

Step by step, also for Synology and Unraid: [habitpuck.de/get-started.html](https://www.habitpuck.de/get-started.html). In short, on any computer with Docker:

```sh
mkdir habitpuck && cd habitpuck
curl -O https://raw.githubusercontent.com/habitpuck/habitpuck/main/compose.yaml
docker compose up -d
```

1. Open `http://<address of that computer>:8080`. The first time, HabitPuck shows its [settings](#settings) with everything filled in that it can find out by itself. Change what does not fit, then click **Save and continue**.
2. Go on with the [first steps](getting-started.md).
3. If you have a reverse proxy, let it point to the container, for example from `https://habitpuck.example.org`. Nothing else has to be set for that.

## Settings

You find them in the web app under **Settings → Server**. HabitPuck keeps them in `habitpuck.ini` in the data folder. You can also edit that file, then run `docker compose restart`.

Every name also works as an environment variable, e.g. in `.env`. Then run `docker compose up -d`. A variable wins over the file, and the web app only shows it.

| Setting | Default | Meaning |
|---|---|---|
| `HP_MODE` | `production` | what this HabitPuck is for, see below |
| `HP_URL` | the address you have open during the first setup | where real pucks report to, e.g. `https://habitpuck.example.org`. With a reverse proxy it can also be the IP address, e.g. `http://192.168.178.20:8080`. `localhost` does not work, because only the computer itself knows that address |
| `HP_SINGLEUSER` | `true` | one person, no login. There is no other way yet, and HabitPuck does not start with `false` |
| `HP_VIRTUAL_PUCKS` | `true` | `false` takes new pucks only if they are real ones. Virtual pucks that are already there keep working. In demo and development it is always `true` |

| Mode | Data | For |
|---|---|---|
| `production` | kept for good | your habits |
| `demo` | a test puck and a made-up year, kept until you delete `habitpuck-demo.db` | looking around |
| `development` | **deleted at every start** | testing and working on HabitPuck. The virtual puck gets extra controls |

Each mode has a database of its own. You can switch to the demo and back, and your own habits are still there. Real pucks and virtual ones in other browsers belong to one mode only. If they try to sync in another one, they have to be added again.

Two more are for Docker only, and the web app does not know them. Put them into a file `.env` next to `compose.yaml`. [`.env.example`](../../.env.example) shows all of them:

| Variable | Default | Meaning |
|---|---|---|
| `HP_DOCKER_PORT` | `8080` | port on the host, e.g. `127.0.0.1:8080` |
| `HP_DOCKER_DATA` | `./data` | folder for data and `habitpuck.ini`, on a disk of that computer |

**Keep the data folder off network shares** (SMB or NFS). The database is a single file that is written to all the time, and a share does not lock it reliably. In the end it may be damaged. On a NAS, a folder on its own disks is right. Backups can go wherever you like.

## Access

HabitPuck has no login. Make it reachable only in your home network or through a VPN, not openly on the internet.

## Back up and update

There are two ways to back up:

- **The whole folder.** All data is in `data`, `habitpuck.ini` included. Stop the container briefly and copy it. This is the complete backup, connected pucks included.
- **A file from the web app.** In the settings, **Export everything** saves habits, targets, reminders, pucks and settings, and the log if you tick it. You can read the file, and it also works with a newer version or on another server.

**Import a setup** in the settings reads such a file. What is in it wins, other habits go to the archive, and nothing is ever deleted from your log. Pucks have to be connected again afterwards, because the file holds no keys.

To update, run `docker compose pull && docker compose up -d`. The database adapts by itself. If you would rather decide yourself when something changes, write a version such as `:0.1.1` instead of `:latest` into `compose.yaml`.

**There is no way back:** an older version cannot read the database of a newer one. If you might want to return, copy the folder before you update.

## From the source

Instead of downloading the image, you can build it yourself:

```sh
git clone https://github.com/habitpuck/habitpuck && cd habitpuck
docker compose up -d --build
```

In a clone, `compose.override.yaml` takes care of that. `scripts/update.sh` fetches the newest version, builds and restarts. Once that works reliably, you can call it from cron.
