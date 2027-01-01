import { useRef, useState } from 'preact/hooks';
import { call, type State } from './common/api.ts';
import { Tick } from './common/fields.tsx';
import { language, languages, t } from './common/text.ts';
import { readSetup } from './library/share.ts';
import { ServerForm } from './server.tsx';

export const Language = ({ pick }: { pick: (id: string) => void }) => (
  <select aria-label={t('web.settings.language')} value={language()} onChange={(e) => pick(e.currentTarget.value)}>
    {languages.map((l) => (
      <option key={l.id} value={l.id}>
        {l.name}
      </option>
    ))}
  </select>
);

type Act = (f: () => Promise<unknown>) => void;

/** Everything out as one file, and in again. */
function Backup({ act, notify }: { act: Act; notify: (m: string) => void }) {
  const [log, setLog] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const load = (f?: File) => f && act(() => readSetup(f).then(() => notify(t('web.backup.done'))));
  return (
    <>
      <h2>{t('web.backup.title')}</h2>
      <p class="hint">{t('web.backup.hint')}</p>
      <div class="backup">
        <Tick checked={log} set={setLog}>
          {t('web.backup.log')}
        </Tick>
        <div class="actions">
          <a class="button" href={`/api/setup.json${log ? '?log' : ''}`}>
            {t('web.backup.export')}
          </a>
          <button type="button" onClick={() => file.current?.click()}>
            {t('web.backup.import')}
          </button>
        </div>
        <p class="hint">{t('web.backup.importHint')}</p>
      </div>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        aria-label={t('web.backup.import')}
        hidden
        onChange={(e) => {
          load(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
    </>
  );
}

interface Props {
  s: State;
  act: Act;
  notify: (m: string) => void;
  fail: (m: string) => void;
}
export function Settings({ s, act, notify, fail }: Props) {
  const saved = () => act(async () => notify(t('web.server.saved')));
  const save = (change: Partial<State['settings']>) => act(() => call('PUT', '/api/settings', { ...s.settings, ...change }));
  const zones = new Set([s.settings.timezone, ...Intl.supportedValuesOf('timeZone')]);
  return (
    <section>
      <h1>{t('web.nav.settings')}</h1>
      <div class="form">
        <div class="field">
          <span>{t('web.settings.language')}</span>
          <Language pick={(l) => save({ language: l })} />
        </div>
        <label class="field">
          <span>{t('web.settings.timezone')}</span>
          <select value={s.settings.timezone} onChange={(e) => save({ timezone: e.currentTarget.value })}>
            {[...zones].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
      </div>
      <Backup act={act} notify={notify} />
      <h2>{t('web.server.title')}</h2>
      <ServerForm server={s.server} done={saved} fail={fail} />
      <h2>{t('web.settings.about')}</h2>
      <p>
        {t('web.settings.license')} <a href="https://github.com/habitpuck/habitpuck">{t('web.settings.source')}</a>
      </p>
    </section>
  );
}
