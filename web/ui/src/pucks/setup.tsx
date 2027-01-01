// Adding a puck in three steps: connect it, check once what it can do, give it a name.
import { useEffect, useState } from 'preact/hooks';
import { type Capabilities, call, type Hello, type Puck } from '../common/api.ts';
import { Icon } from '../common/look.tsx';
import { Name } from '../common/name.tsx';
import { boardName, t } from '../common/text.ts';
import { boards } from './boards.ts';

const ABILITIES = ['sound', 'vibration', 'light', 'touch', 'buttons', 'motion', 'battery', 'clock'] as const;
export function Abilities({ can }: { can: Capabilities }) {
  return (
    <ul class="abilities">
      {ABILITIES.map((k) => (
        <li key={k} class={can[k] ? undefined : 'lacks'}>
          <Icon name={can[k] ? 'check' : 'close'} size={14} />
          {t(can[k] ? `web.can.${k}` : `web.cannot.${k}`)}
        </li>
      ))}
    </ul>
  );
}

function Found({
  puck,
  pucks,
  place,
  onAdded,
  onError,
}: {
  puck: Hello;
  pucks: Puck[];
  place: string;
  onAdded: (id: string) => void;
  onError: (m: string) => void;
}) {
  const fresh = pucks.length ? t('web.setup.another', { n: pucks.length + 1 }) : t('web.nav.puck');
  const nameOf = (id: string) => pucks.find((p) => p.id === id)?.name ?? fresh;
  const [replaces, setReplaces] = useState(place);
  const [name, setName] = useState(nameOf(place));
  const add = (e: Event) => {
    e.preventDefault();
    call<{ id: string }>('POST', '/api/pucks', { announcement: puck.id, name: name.trim() || nameOf(replaces), replaces }).then(
      (r) => onAdded(r.id),
      (x) => onError(x.message),
    );
  };
  return (
    <form class="found" onSubmit={add}>
      <div class="code" aria-hidden="true">
        {puck.code}
      </div>
      <div>
        <h2>{t('web.setup.found', { board: boardName(puck.board) })}</h2>
        <p>{t('web.setup.compare', { code: puck.code })}</p>
        <h3>{t('web.setup.can')}</h3>
        <Abilities can={puck.capabilities} />
        <p class="hint">{t('web.setup.canHint')}</p>
        {pucks.length > 0 && (
          <label class="field">
            <span>{t('web.setup.place')}</span>
            <select
              value={replaces}
              onChange={(e) => {
                setReplaces(e.currentTarget.value);
                setName(nameOf(e.currentTarget.value));
              }}
            >
              <option value="">{t('web.setup.placeNew')}</option>
              {pucks.map((p) => (
                <option key={p.id} value={p.id}>
                  {t('web.setup.placeOf', { name: p.name })}
                </option>
              ))}
            </select>
          </label>
        )}
        <h3>{t('web.setup.name')}</h3>
        <Name key={replaces} live name={name} placeholder={t('web.nav.puck')} set={setName} />
        <button type="submit" class="primary">
          {t('web.setup.add')}
        </button>
      </div>
    </form>
  );
}

interface Props {
  /** Those that are here already. */
  pucks: Puck[];
  /** Id of the one whose place the new device takes, empty for a new one. */
  place: string;
  /** A new virtual puck is waiting to be added. */
  waiting: boolean;
  /** Sets that it still has from before it was removed. */
  unsent: number;
  /** Whether this server allows pucks that only live in a browser. */
  virtual: boolean;
  /** Undefined if there is no room for another one in this browser. */
  start?: () => void;
  onAdded: (id: string) => void;
  onCancel?: () => void;
  onError: (m: string) => void;
}
export function Setup({ pucks, place, waiting, unsent, virtual, start, onAdded, onCancel, onError }: Props) {
  const count = pucks.length;
  const [found, setFound] = useState<Hello[]>([]);
  const [board, setBoard] = useState(boards[0].id);
  useEffect(() => {
    const ask = () => {
      call<Hello[]>('GET', '/api/announcements').then(setFound, () => setFound([]));
    };
    ask();
    const timer = setInterval(ask, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section class="setup">
      <h1>{t(count ? 'web.setup.titleMore' : 'web.setup.title')}</h1>
      <div class="kinds">
        {virtual && (
          <div class={waiting ? 'kind on' : 'kind'}>
            <Icon name="puck" size={40} />
            <h2>{t('web.setup.virtual')}</h2>
            <p>{t('web.setup.virtualHint')}</p>
            {waiting && <p class="waits">{t('web.setup.virtualWaits')}</p>}
            {unsent > 0 && <p>{t('web.setup.unsent', { n: unsent })}</p>}
            {!waiting && start && (
              <button type="button" class="primary" onClick={start}>
                {t(count ? 'web.setup.virtualMore' : 'web.setup.virtualStart')}
              </button>
            )}
            {!waiting && !start && <p>{t('web.setup.virtualFull')}</p>}
          </div>
        )}
        <div class="kind off">
          <Icon name="puck" size={40} />
          <h2>{t('web.setup.real')}</h2>
          <p>{t('web.setup.realHint')}</p>
          <label class="field">
            <span>{t('web.setup.board')}</span>
            <select value={board} onChange={(e) => setBoard(e.currentTarget.value)}>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled>
            {t('web.setup.realStart')}
          </button>
        </div>
      </div>
      {found.map((p) => (
        <Found key={p.id} puck={p} pucks={pucks} place={place} onAdded={onAdded} onError={onError} />
      ))}
      {waiting && !found.length && (
        <p class="hint" role="status">
          {t('web.setup.waiting')}
        </p>
      )}
      {onCancel && (
        <div class="actions">
          <button type="button" onClick={onCancel}>
            {t('web.form.cancel')}
          </button>
        </div>
      )}
    </section>
  );
}
