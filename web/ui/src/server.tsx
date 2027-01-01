// The settings of the server as a form: on the first visit, and later under "Settings".
import { useState } from 'preact/hooks';
import { addressOf } from '../../shared/address.ts';
import type { Key } from '../generated/locales.ts';
import { call, type State } from './common/api.ts';
import { t } from './common/text.ts';

/** Adds what people leave out. What cannot be an address stays as it is, so that it can be corrected. */
const completed = (address: string) => (address.trim() && addressOf(address, location.origin)) || address;

type Server = State['server'];
type Setting = Server['settings'][number];
type Name = Setting['name'];
const choices: Partial<Record<Name, [value: string, label: Key][]>> = {
  HP_MODE: [
    ['production', 'web.server.production'],
    ['demo', 'web.server.demo'],
    ['development', 'web.server.development'],
  ],
  HP_SINGLEUSER: [
    ['true', 'web.server.onePerson'],
    ['false', 'web.server.severalPeople'],
  ],
  HP_VIRTUAL_PUCKS: [
    ['true', 'web.server.virtual'],
    ['false', 'web.server.onlyReal'],
  ],
};
/** Cannot be chosen yet. Shown all the same, so that nobody has to ask. */
const isPlanned = (name: Name, value: string) => name === 'HP_SINGLEUSER' && value === 'false';
const isOnlyHere = (address: string) => /^(https?:\/\/)?(localhost|127\.|\[::1\])/i.test(address.trim());

interface FieldProps extends Setting {
  set: (value: string) => void;
  /** Why it cannot be changed. */
  locked?: Key;
}
function Field({ name, value, set, locked }: FieldProps) {
  const options = choices[name];
  const own = { id: name, value, disabled: !!locked, 'aria-describedby': `${name}-hint` };
  return (
    <div class="setting">
      <label for={name}>{t(`web.server.${name}`)}</label>
      <code>{name}</code>
      {options ? (
        <select {...own} onChange={(e) => set(e.currentTarget.value)}>
          {options.map(([v, label]) => (
            <option key={v} value={v} disabled={isPlanned(name, v)}>
              {t(label)}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...own}
          type="text"
          inputMode={name === 'HP_PORT' ? 'numeric' : 'url'}
          onInput={(e) => set(e.currentTarget.value)}
          onBlur={() => name === 'HP_URL' && set(completed(value))}
        />
      )}
      <div id={`${name}-hint`}>
        {name === 'HP_URL' && isOnlyHere(value) && <p class="note">{t('web.server.onlyHere')}</p>}
        <p class="hint">{t(locked ?? `web.server.${name}.hint`)}</p>
      </div>
    </div>
  );
}

interface Props {
  server: Server;
  done: () => void;
  fail: (m: string) => void;
}
export function ServerForm({ server, done, fail }: Props) {
  const [values, setValues] = useState(() => {
    const now = Object.fromEntries(server.settings.map((x) => [x.name, x.value])) as Record<Name, string>;
    // The address that works for this browser is the best guess there is.
    return server.fresh && !now.HP_URL ? { ...now, HP_URL: location.origin } : now;
  });
  const lockOf = ({ name, fixed }: Setting): Key | undefined => {
    if (fixed) return name === 'HP_PORT' ? 'web.server.fixedPort' : 'web.server.fixed';
    return name === 'HP_VIRTUAL_PUCKS' && values.HP_MODE !== 'production' ? 'web.server.alwaysVirtual' : undefined;
  };
  const save = (e: Event) => {
    e.preventDefault();
    const wanted = { ...values, HP_URL: completed(values.HP_URL) };
    setValues(wanted);
    call<Server>('PUT', '/api/server', wanted).then(
      // Another mode means other data, pucks included. So everything starts over.
      ({ mode }) => {
        if (mode === server.mode) return done();
        history.replaceState(null, '', location.pathname);
        location.reload();
      },
      (x) => fail(x.message),
    );
  };
  return (
    <form class="form" onSubmit={save}>
      <p class="hint">{t('web.server.hint')}</p>
      {server.settings.map((x) => (
        <Field key={x.name} {...x} value={values[x.name]} set={(v) => setValues({ ...values, [x.name]: v })} locked={lockOf(x)} />
      ))}
      <div class="actions">
        <button type="submit" class="primary">
          {t(server.fresh ? 'web.server.start' : 'web.server.save')}
        </button>
      </div>
    </form>
  );
}

/** What everybody sees first. */
export const FirstSetup = (p: Props) => (
  <section class="first">
    <h1>{t('web.server.welcome')}</h1>
    <p class="state">{t('web.server.welcomeHint')}</p>
    <ServerForm {...p} />
  </section>
);
