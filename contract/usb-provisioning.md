# Setup over USB

During setup the puck is connected by USB-C to the computer that shows the web app. The browser talks to it over Web Serial: it installs the firmware, hands over Wi-Fi and server address and checks with the user what the puck can do. After that the puck says hello to the server like any new puck, see `announce` in [openapi.yaml](openapi.yaml), and the cable is only for charging. Why and in which order: [E-59](../docs/planning/decisions.md#e-59-usb-once-wi-fi-from-then-on). *Not built yet, comes with M5.*

## Installing the firmware

This part needs nothing of ours on the puck. ESP32 chips have a loader of their own that takes new firmware over USB, and browsers can use it, e.g. with [ESP Web Tools](https://esphome.github.io/esp-web-tools/). The web app offers it if the puck does not answer `hello` or names an older version than the one in the image.

The memory is divided on the first installation, with room for two versions. Later versions can then arrive over Wi-Fi.

## Format

One message per line, UTF-8, JSON. Every line starts with `@hp ` to tell it apart from normal log lines. The browser ignores everything without this prefix.

## Sequence

```text
Browser → @hp {"cmd":"hello"}
Puck    → @hp {"event":"hello","board":"waveshare-amoled-1.75","firmware":"0.1.0","provisioned":false}

Browser → @hp {"cmd":"check","what":"sound"}
Puck    → @hp {"event":"check","what":"sound","found":true}

Browser → @hp {"cmd":"provision","ssid":"…","password":"…","serverUrl":"https://habitpuck.example.org","without":["vibration"]}
Puck    → @hp {"event":"progress","step":"wifi"}
Puck    → @hp {"event":"progress","step":"server"}
Puck    → @hp {"event":"done","code":"4711"}
```

**`check`** tries one thing so that the user can confirm it: `sound`, `vibration`, `light`. For `buttons`, `touch` and `motion` the puck waits up to ten seconds for the user to do something. `found` is what the puck noticed. Whatever the user did not hear, see or feel goes along with `provision` as `without`, and the puck leaves it out of its `capabilities`, e.g. a speaker that is not connected.

`code` is the number the puck also shows on its display. Over the cable nobody has to compare it: the browser finds the puck with this code in its list and adds it. The puck only stores the data permanently once the server has answered its first `announce`. Until then the old values stay in place.

## Errors

`@hp {"event":"error","code":"…"}`

| Code | Meaning | Hint in the browser |
|---|---|---|
| `wifi_not_found` | Wi-Fi not visible | check the name, the puck only does 2.4 GHz |
| `wifi_auth` | wrong password | enter the password again |
| `server_unreachable` | address not reachable | is the address reachable from this Wi-Fi? |
| `server_tls` | certificate not accepted | check the server's certificate |
| `bad_request` | message not understood | reload the page |

## Rules

- The password never appears in a log, neither on the puck nor in browser or server.
- The Wi-Fi password only goes from browser to puck. The server never sees it.
- The server address is filled in with the one in the address bar. `localhost` is refused, because on the puck that would be the puck itself.
- Browsers allow this only through HTTPS or on `localhost`, and only on a computer in Chrome, Edge or Firefox 151 and newer. Everywhere else the web app says so.
