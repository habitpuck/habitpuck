# Firmware

Core, interface and virtual puck work. The first real board follows in [M4](../docs/planning/roadmap.md).

**Job:** the software on the puck. The same code runs in the browser as the virtual puck.

```text
firmware/
├── core/               everything the puck decides
│   ├── model           what a habit is, read from the contract
│   ├── app             course of a habiton, what is open, what comes next
│   ├── interval        where a running interval timer is
│   ├── reminders       when to remind, and what of
│   ├── sync            saying hello, sending, receiving
│   │                   and storing both queue and habits
│   ├── state           what is open, done or due today
│   ├── calendar        days, weeks and months in the user's time zone
│   └── generated/      kinds of habits, comes from design/
├── tests/              tests for core/, run on your computer
├── ui/                 screens with LVGL
├── hal/                what a board has to provide (abilities, clock, signal, storage, network)
└── boards/
    └── sim/            virtual puck in the browser (WebAssembly)
```

`core/` and `ui/` know nothing about ESP-IDF. That makes them testable without a device, and a new board only needs another folder in `boards/`.

Four boards are planned: M5Stack StopWatch, LCD 1.85B, CrowPanel 1.46 and AMOLED 1.75. Facts and pins: [hardware.md](../docs/planning/hardware.md).

## A new board

Whether your board fits: [supported hardware](../docs/user/hardware.md). To add it:

1. Create `boards/<name>/` and implement `Hal` from [`hal/hal.h`](hal/hal.h): time, storage, signal, battery, `post`. `boards/sim/main.cpp` is a short example.
2. In `capabilities()`, report what the board really has. The server hears it during setup and after an update. Ask the chips, do not just return a list, so a broken or missing part shows up. Lights count as `light`.
   `signal()` is called for every event, with what the user wants. Always show it, with lights if there are any. Sound and vibration only if they are asked for.
3. Connect display and touch to LVGL and call `uiInit(app, diameter)`.
4. Pass buttons on to the core: `next()`, `prev()`, `select()`, `back()`. A knob works the same way. Call `motion()` when the puck is moved.
5. Create one `App`, it starts by itself and says hello. Then call `app.tick()` and `uiUpdate()` regularly.
6. Before sleeping, set the alarm of the clock to `app.nextReminder()`.
7. Add the board to `web/ui/src/pucks/boards.ts` and to the [list](../docs/user/hardware.md).
8. Fonts and icons exist for 466 pixels only. For another size, `design/build.mjs` has to make a second set.
9. Try every mode, restart in the middle of a round, and use it without Wi-Fi for a day.

`core/` and `ui/` should not need any change. If they do, open an issue first.
