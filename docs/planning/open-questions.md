# Open questions

Every question comes with an assumption. We work with it until the maintainer says otherwise. Answered questions move to [decisions.md](decisions.md), numbers are not reused.

| No. | Question | Assumption | Needed by |
|---|---|---|---|
| 2 | P-07 allows lowering the target for today. Does the set count then? | Yes, it was a deliberate choice | M6 |
| 3 | Where is the puck during a dead hang: pocket, around the neck, or on the bar? | Pocket | M6 |
| 6 | Should HabitPuck work for people without a server (B-09)? | Later, but USB setup must not rule it out | M5 |
| 8 | Do the [kinds](taxonomy.md) fit, or is one missing? | They fit, check after the first weeks of use | M4 |
| 9 | A habit on several pucks reminds you on all of them. Should only one do it? | All do, until somebody has two real ones | M4 |
| 12 | Two people share an instance by keeping habits on different pucks. Do they also need separate logs before there are users? | No, the log names the puck | later |
| 14 | How do you mark holidays or illness: afterwards in the calendar, in advance, or on the puck? | In the calendar, both ways | M3 |
| 15 | What should Apple Health get, and is a shortcut good enough? | Mindful minutes and workouts, through a shortcut that fetches the JSON | M7 |
| 16 | Habits to avoid: would a second button help, for the moment you were tempted and resisted? | No, first see whether noting it is used at all | M6 |
| 18 | Which comes first after M3: the first real board or the phone? | The board, the phone is quicker but not the point | after M3 |
| 19 | Should other programs be able to tick something off, e.g. Home Assistant once the toothbrush stops? | Not yet. If so, as a way in of its own, and the log says where it came from | M7 |
| 20 | Six or eight habits on a page? | Six, until somebody has tried both on the real displays ([E-58](decisions.md#e-58-three-ways-to-use-a-puck-come-first)) | M4 |
| 21 | Is "Not too often" also wanted for amounts, e.g. at most 30 minutes? | No, only for ticking off and movement | M3 |
| 22 | Habit groups: how does somebody say that a walk, the balcony or a bike ride all count as fresh air, in one step? | Not decided, and nothing is built for it | later |
| 23 | How do you enter on the puck what you did earlier, e.g. yesterday? Perhaps by holding a habit for a moment. | In the web app first (K-05). On the puck only if that is missed in daily life | M6 |
| 24 | Browsers only talk to a USB device on a page with `https://`. At home, most people open HabitPuck as `http://192.168.…`. Should the first setup of a real puck happen on www.habitpuck.de instead, which has HTTPS? | Yes: the page installs the firmware and hands over Wi-Fi and server address, without sending anything anywhere. Would change [E-59](decisions.md#e-59-usb-once-wi-fi-from-then-on) | M5 |
