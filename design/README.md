# Design

One source for web and puck. `npm install && npm run build` generates `web/ui/generated/`, `firmware/ui/generated/` and `firmware/core/generated/` from it. The generated files are checked in, so nobody else needs this tool.

## The idea

The puck has a face. On the logo, in the web app and while the puck says hello, its rim shows progress, and progress is a smile: every finished habit adds a piece, from the bottom up. When everything for today is done, the ring closes and the eyes smile too. Without progress there is no smile yet, but never a sad face.

The pieces have the colour of their domain, so a day also shows what it was made of.

| Domain | Colour | Kinds |
|---|---|---|
| Body | orange | move, strength, mobility, stretch, health, nourish, rest |
| Mind | blue | learn, focus |
| Emotion | violet | mindful, reflect, gratitude |
| Social | pink | contact, together, kindness |
| Practical | green | home, organise |
| Creative | yellow | music, write, make |
| Other | grey | other |

**Colour says what a habit is about, never how well you are doing.** There is no red. What belongs where: [taxonomy.md](../docs/planning/taxonomy.md).

**Colour never stands alone.** Every domain and every kind has a picture and a name. Whatever is chosen carries a check mark, whatever is done has a tick and a word.

**It is for everyone.** Pictures and examples show all domains. Exercise is one of them and never the first thing you see.

## The wheel

The puck opens with today's habits in a circle, six at a time, each in its colour. When one is done, its colour moves from the segment to the band around it: what is left to do shines, what is done is pale with a tick, and the band slowly closes. There is no room for a smile on the rim here, so the face in the middle starts to smile. Decided in [E-46](../docs/planning/decisions.md#e-46-the-day-as-a-wheel).

Something to avoid is dark as well, but keeps its colour and has a crossed-out circle. It is neither open nor done, so it must not look like either. A habit without a target is in full colour and carries the number of today instead of a tick, and its part of the band stays empty.

While time runs, the band turns into strokes like on a watch. They go out one by one.

## The mark

The face with a smile. The files are in `brand/`: `logo.svg` for use on any background, `avatar.png` (1024 × 1024) on yellow for profile pictures. Both stay readable down to 20 pixels. The website repo has its own copy of `logo.svg`.

## Combining icons

27 kinds times six ways to measure give 162 combinations from 33 drawings: the kind sits large in the middle, the way to measure is a small badge at the bottom right. There is no icon per habit.

- `icons/domain/`: domain, also for the "Other" in it
- `icons/kind/`: kind of habit
- `icons/mode/`: way to measure
- `icons/control/`: controls

`tokens.json` assigns each kind to a domain. The build turns that into `firmware/core/generated/kinds.h`, so web and puck always agree.

**Rules for new drawings:** 96 × 96 canvas, one colour (`currentColor`), solid shapes or strokes of 7 to 15, round ends. No letters or numbers, they cannot be translated. Check them at 19 pixels, that is how small the badge gets.

## Type

Unbounded for headings and digits, Familjen Grotesk for everything else. Both are licensed under the SIL Open Font License. The generated fonts cover Western European languages. Other scripts need more glyphs or another typeface.
