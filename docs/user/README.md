# Using HabitPuck

What it is for, and what you can expect from it: [our mission](../what-is-habitpuck.md).

> **Draft.** These pages describe how HabitPuck is meant to work. The web app, the virtual puck and looking back on a habit work. The real puck, connecting it over USB and MQTT are not there yet. Every page says from which [milestone](../planning/roadmap.md) on it applies.

1. [Install](installation.md): start the container
2. [First steps](getting-started.md): set up a puck and pick your habits
3. [Use the puck](using-the-puck.md): do sets and tick them off
4. [Home Assistant](home-assistant.md): see the state and build automations
5. [Your data](your-data.md): CSV, JSON and live data for your own analysis
6. [Supported hardware](hardware.md): which devices work

**You need**
- a computer or home server with Docker. For the virtual puck that is all

**For a real puck you also need**
- a reverse proxy with HTTPS, otherwise the browser cannot talk to the puck over USB
- Wi-Fi with 2.4 GHz
- once: Chrome, Edge or Firefox (151 or newer) on a computer, and a USB-C data cable

Curious why it works this way? The [research repo](https://github.com/habitpuck/research) has the reasons.
