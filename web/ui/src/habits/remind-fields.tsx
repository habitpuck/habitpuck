// The third tab, optional: when the puck speaks up, what it says, and how.
import type { Capabilities, HabitInput, Reminder } from '../common/api.ts';
import { Options, SignalFields } from '../common/fields.tsx';
import { Icon } from '../common/look.tsx';
import { t } from '../common/text.ts';
import { isAvoided, withReminder } from './habit.ts';

const MAX_TIMES = 8;

function Times({ times, set }: { times: string[]; set: (t: string[]) => void }) {
  return (
    <div class="sentence">
      {times.map((time, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the position is what identifies a time while it is being typed
        <span class="time" key={i}>
          <input
            type="time"
            required
            aria-label={t('web.when.time', { n: i + 1 })}
            value={time}
            onInput={(e) => set(times.map((x, j) => (j === i ? e.currentTarget.value : x)))}
          />
          {times.length > 1 && (
            <button
              type="button"
              class="tool"
              aria-label={t('web.when.dropTime', { n: i + 1 })}
              onClick={() => set(times.filter((_, j) => j !== i))}
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </span>
      ))}
      {times.length < MAX_TIMES && (
        <button type="button" onClick={() => set([...times, '20:00'])}>
          <Icon name="plus" size={16} />
          {t('web.when.addTime')}
        </button>
      )}
    </div>
  );
}

export function RemindFields({
  h,
  set,
  can,
  virtual,
}: {
  h: HabitInput;
  set: (h: HabitInput) => void;
  can: Capabilities;
  /** There are only virtual pucks. */
  virtual: boolean;
}) {
  const { reminder } = h;
  const change = (x: Partial<Reminder>) => reminder && set({ ...h, reminder: { ...reminder, ...x } });
  return (
    <>
      <h3>{t('web.remind.title')}</h3>
      <Options
        name="remind"
        label={t('web.remind.title')}
        value={reminder ? 'on' : 'off'}
        pick={(x) => set(withReminder(h, x === 'on'))}
        options={[
          { id: 'off', label: t('web.remind.off'), hint: t('web.remind.offHint') },
          { id: 'on', label: t('web.remind.on'), hint: t('web.remind.onHint') },
        ]}
      />
      {reminder && (
        <>
          <h3>{t('web.remind.times')}</h3>
          <Times times={reminder.times} set={(times) => change({ times })} />
          <label class="field">
            <span>{t('web.remind.words')}</span>
            <input
              type="text"
              maxLength={60}
              placeholder={t('web.remind.wordsExample')}
              value={reminder.text ?? ''}
              onInput={(e) => change({ text: e.currentTarget.value || null })}
            />
            <small class="hint">{t('web.remind.wordsHint')}</small>
          </label>
          <h3>{t('web.remind.signals')}</h3>
          <SignalFields value={reminder.signals} can={can} set={(signals) => change({ signals })} />
          <p class="hint">
            {t(isAvoided(h) ? 'web.remind.note' : 'web.remind.open')} {virtual && t('web.remind.virtual')}
          </p>
        </>
      )}
    </>
  );
}
