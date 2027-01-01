# Languages

One file per language, for the web app and the puck together. English is the source, everything else is a translation.

| Keys | Used by |
|---|---|
| `web.*` | web app |
| `library.*` | web app, names and units of habits to pick from |
| `puck.*` | puck |
| `domain.*`, `kind.*`, `mode.*`, `step.*`, `amount.*` | both |

## Add a language

1. Copy `en.json` to a file named after the language code, e.g. `fi.json`, and translate the values. Set `language.name` to what the language calls itself.
2. Run `node scripts/build-locales.mjs`. It lists what is missing or wrong.
3. For the puck, rebuild the simulator with `scripts/build-sim.sh`.

No code needs to change. The language then appears in the settings.

## Rules

- Keep every placeholder such as `{n}`. Move it wherever your language needs it.
- Some `web.*` texts come in forms, e.g. `one` and `other`. Use the forms your language has, `other` is required ([list per language](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)).
- The puck has no plural forms and little space. Aim for 18 characters or fewer.
- Missing texts appear in English, so an unfinished translation is welcome too.
- The puck's fonts cover Western European languages. The script tells you if a character is missing.
- Tone: friendly, short, never blaming. See [requirements](../docs/planning/requirements.md#tone).
