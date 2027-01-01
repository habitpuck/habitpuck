# Hardware

Four boards are planned, all with ESP32-S3R8, 16 MB flash, 8 MB PSRAM and Wi-Fi on 2.4 GHz. The maintainer has ordered one of each ([E-71](decisions.md#e-71-four-boards-and-the-stopwatch-is-back)). Everything here comes from data sheets and other people's reports. Nothing has been checked on our own devices yet.

| Priority | Board | Bought as | Expected |
|---|---|---|---|
| 1 | M5Stack StopWatch | [OpenELAB](https://openelab.de/products/m5stack-stopwatch-dev-kit-esp32-s3) | open, probably the last one |
| 2 | LCD 1.85B | [Amazon B0HKSHR2RK](https://www.amazon.de/dp/B0HKSHR2RK) | end of January 2027 |
| 3 | CrowPanel 1.46 | [Amazon B0H4PDC3TG](https://www.amazon.de/dp/B0H4PDC3TG) | about 8 January 2027 |
| 4 | AMOLED 1.75 | [Amazon B0HR99TYML](https://www.amazon.de/dp/B0HR99TYML) | about 8 January 2027 |

The pages on Amazon could not be read by our tools. That the second one is the Waveshare LCD 1.85**B**, and not its sister 1.85 or 1.85C, is an **assumption**. They use other pins, so look at the print on the board first.

| | StopWatch | LCD 1.85B | CrowPanel 1.46 | AMOLED 1.75 |
|---|---|---|---|---|
| Board id | `m5stack-stopwatch` | `waveshare-lcd-1.85b` | `crowpanel-1.46` | `waveshare-amoled-1.75` |
| Display | 466 × 466 AMOLED, CO5300, QSPI | 360 × 360 LCD, ST77916, QSPI | 360 × 360 LCD, JD9855, SPI | 466 × 466 AMOLED, CO5300, QSPI |
| Touch | CST820B | CST816S | CST816T | CST9217 |
| Input | 2 buttons, power button | PWR and BOOT buttons | knob that turns and can be pressed | PWR and BOOT buttons |
| Sound | speaker, 1 W | speaker | **none** | speaker connector |
| Vibration | **motor** | none | none | none |
| Light | none | none | 8 × WS2812 | none |
| Motion | BMI270 | QMI8658 | none | QMI8658 |
| Clock | RX8130CE | PCF85063 | none | PCF85063 |
| Power | M5PM1, 450 mAh built in | battery connector, gauge BQ27220 | 5 V cable only | AXP2101, battery connector |

**What follows from this**

- **Two displays are the same.** StopWatch and AMOLED 1.75 have the same size, the same pixels and the same controller. What we learn on the AMOLED 1.75 in January helps the StopWatch when it arrives. Touch, power and motion are different chips.
- **Only the StopWatch can vibrate.** On the others sound is the main signal, and the CrowPanel does not have that either. There, the lights around the display have to do, see [E-40](decisions.md#e-40-reminder-and-signal-at-the-end-are-two-things).
- **Two of four have 360 × 360 pixels.** `firmware/ui` places everything relative to the diameter, but `design/build.mjs` makes fonts and icons in fixed sizes for 466 pixels. We need a second set.
- **Reminders while asleep** need a clock that wakes the chip. Three boards have one, and the ESP32-S3 could also use its own, less accurate timer. The CrowPanel stays on its cable and need not sleep. It has to take the time from the server, which the core [cannot do yet](architecture.md#boards).
- **Ending a set by motion** works on three boards, not on the CrowPanel.
- **Battery life is unknown.** There are no figures from the manufacturers for our case, so we measure it (B-08).

## StopWatch

SKU C152, 52 × 52 × 15.5 mm, 39 g. A finished device with a case, and with magnets in the back: the candidate for the door of the fridge.

| Part | Pins |
|---|---|
| Display | CS 39, SCK 40, data 41 / 42 / 46 / 45, TE 38 |
| I²C | SDA 47, SCL 48, shared by touch, motion, clock, sound and both power chips |
| Touch | INT 13 |
| Buttons | yellow 2, blue 1 |
| Sound (ES8311) | MCLK 18, BCLK 17, LRCK 15, DIN 21, DOUT 16 |
| Power chip (M5PM1) | INT 12 |

- **Much hangs on two helper chips.** M5IOE1 switches display power and reset, touch reset, speaker and the motor. The interrupts of clock and motion sensor go through M5PM1. Without their drivers, [M5PM1](https://github.com/m5stack/M5PM1) and [M5IOE1](https://github.com/m5stack/M5IOE1), the display stays dark and nothing wakes the puck.
- **Do not connect a battery to the back** before checking the version: on v1.0 the pin labelled BAT is a 5 V input.
- The data sheet names neither standby current nor runtime.

Source: [M5Stack documentation](https://docs.m5stack.com/en/core/StopWatch)

## LCD 1.85B

Aluminium case. Sold with battery (`1.85B`) and without (`1.85B-EN`).

| Part | Pins |
|---|---|
| Display | CS 21, PCLK 40, data 46 / 45 / 42 / 41, RST 3, backlight 5 |
| I²C | SCL 10, SDA 11 |
| Touch | RST 1, INT 4 |
| Clock | INT 6 |
| Sound (ES8311) | MCLK 2, BCLK 48, LRCK 38, DOUT 47, DIN 39, amplifier on 9 |

- Espressif has a [driver for the display](https://components.espressif.com/components/espressif/esp_lcd_st77916).
- The backlight is always on when the display is, so a dark interface saves nothing here. Dim it and switch it off early.

Source: [Waveshare documentation](https://docs.waveshare.com/ESP32-S3-Touch-LCD-1.85B)

## CrowPanel 1.46

Model DHR55146D, 60 × 60 × 27.5 mm. Stands on a desk, on a cable.

| Part | Pins |
|---|---|
| Display | SCLK 10, MOSI 11, CS 9, DC 3, RST 14, backlight 46 |
| Touch | SDA 6, SCL 7, INT 5, RST 13 |
| Knob | A 45, B 42, press 41 |
| Lights | data 48, power on 17 |

- **The display driver is the risk.** The product page names a JD9855, Elecrow's own examples use the class for the ST77961, and [one report](https://www.xda-developers.com/connected-local-llm-esp32-display-designs-new-screen-every-question/) says that Elecrow changed that class in its own copy of the library. Start with Elecrow's version and take over its start sequence.
- The lights stay dark until pin 17 is high ([source](https://www.makerguides.com/getting-started-with-crowpanel-1-46inch-hmi-esp32-rotary-display/)).
- Turning the knob means *back* and *forward*, pressing means *select*.

Source: [Elecrow wiki](https://www.elecrow.com/wiki/CrowPanel_1.46-inch-HMI_ESP32_Rotary_Display_360x360_IPS_Round_Touch_Knob_Screen.html)

## AMOLED 1.75

Bought from *wottzentic* (Amazon B0HR99TYML). The key data matches the [Waveshare ESP32-S3-Touch-AMOLED-1.75](https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.75). **That it is the same board is an assumption**, so compare the pins before anything else.

- Waveshare publishes a [board package](https://components.espressif.com/components/waveshare/esp32_s3_touch_amoled_1_75) for ESP-IDF, Espressif a [driver for the display](https://components.espressif.com/components/espressif/esp_lcd_co5300) that needs ESP-IDF 5.4 or newer.
- Whether a speaker and a battery come with it is not clear from the pages. Without a speaker it has no signal at all.
- On AMOLED, black areas cost almost no power, and our interface is mostly black.
