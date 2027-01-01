# Web app

**Job:** setting up pucks and habits in the browser, sync with the puck, looking back on what was done, handing data to other programs. All in one container.

```text
web/
├── shared/        rules for both sides: days, progress, habit level, interval timers, the shape of a habit
├── server/        HTTP server, device API, SQLite. TypeScript, runs without a build step
├── tests/         tests for server, contract and the logic of the interface
└── ui/
    ├── src/       interface with Preact
    ├── generated/ comes from design/ and locales/, do not edit
    └── public/sim virtual puck, comes from firmware/ via scripts/build-sim.sh
```

**Server:** one file per module, each with its own tables: `pucks.ts`, `habits.ts`, `log.ts`. `store.ts` puts them together, `setup.ts` takes everything out and in again. `app.ts` is the list of calls, `http.ts` the machinery behind it, `validate.ts` decides what gets in. `config.ts` reads the settings, `migrations.ts` brings old databases up to date, `demo.ts` makes up a year to look back on, `csv.ts` writes the export.

**Interface:** one folder per module. `state.ts` holds what all pages share, `route.ts` which page is open, `server.tsx` the settings of the server, for the first visit and later.

| Folder | Content |
|---|---|
| `pucks/` | setup, the page of a puck, `puck.tsx` with the virtual pucks that slide in from the edge, `virtual.ts` that keeps them apart, `firmware.ts` that runs them |
| `habits/` | the form with one file per tab (`track-fields.tsx`, `target-fields.tsx`, `remind-fields.tsx`, the name above them is `common/name.tsx`), the list of a puck and how it is put in order (`habit-list.tsx`, `reorder.ts`), and the page that looks back (`habit-page.tsx`, `months.tsx`). What they have to think about is in `habit.ts`, `look-back.ts` and `order.ts`, without a browser and therefore easy to test |
| `library/` | habits to pick from, and `share.ts` that reads and writes files |
| `log/` | the log as a list, and the export |
| `common/` | calls to the server, fields, how a habit reads in words |

What may use what: [architecture.md](../docs/planning/architecture.md#modules).

At runtime the server needs no packages, only Node.js 22.18 or newer. The `Dockerfile` is in the root of the repo.

Why it is built this way: [architecture.md](../docs/planning/architecture.md). Interface to the puck: [openapi.yaml](../contract/openapi.yaml).
