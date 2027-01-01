# Supported hardware

**No device is supported yet.** So far HabitPuck runs as a virtual puck in your browser. Firmware is planned for the three boards below. Please do not buy a board for HabitPuck until it says **supported** here.

Checked against the manufacturers' pages on 2026-12-31.

## Overview

| Board | Display | Signal | Power | Status |
|---|---|---|---|---|
| Virtual puck in the browser | 466 × 466 | sound, picture shakes | – | **works** |
| [Waveshare ESP32-S3-Touch-AMOLED-1.75](https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.75) | 1.75" AMOLED, 466 × 466 | sound, with a speaker connected | cable, battery connector | planned, comes first |
| [Waveshare ESP32-S3-Touch-LCD-1.85B](https://docs.waveshare.com/ESP32-S3-Touch-LCD-1.85B) | 1.85" LCD, 360 × 360 | sound | cable, battery connector or built in | planned |
| [Elecrow CrowPanel 1.46" Rotary Display](https://www.elecrow.com/wiki/CrowPanel_1.46-inch-HMI_ESP32_Rotary_Display_360x360_IPS_Round_Touch_Knob_Screen.html) | 1.46" LCD, 360 × 360, inside a knob | ring of lights, no sound | cable only | planned |

This table is what the manufacturers promise. Every puck also checks itself when you set it up and tells the web app what it found, so you see there what yours can really do.

All of them are round, have a touchscreen and use the ESP32-S3 chip. None of them can vibrate.

The first board is also sold under other names. Such copies often work the same, but only one we have tested can be called supported.

**Supported** means: tested on the real thing, and every release is built for it.

## What a board needs

**Must have**

- ESP32-S3 and 2.4 GHz Wi-Fi
- a round display with at least 240 × 240 pixels
- touch, or a knob or buttons for *back*, *forward* and *select*
- vibration, sound or a light you notice from the side. Otherwise you would have to watch the countdown until it ends

**Good to have**

- a battery, so you can take it along. Without one it works on a cable
- a clock chip with an alarm, so the sleeping puck can remind you
- a motion sensor, to wake up when lifted and to stop when you let go

## Bring your own board

Have a candidate at home and know your way around C++? The part that depends on the board is one folder. The [firmware guide](../../firmware/README.md#a-new-board) explains what goes into it. A board becomes **supported** once someone has used it for a week and wants to keep testing it.
