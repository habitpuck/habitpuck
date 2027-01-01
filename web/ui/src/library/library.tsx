// Ready-made habits to pick from, by domain. Nothing is chosen beforehand.
import { useState } from 'preact/hooks';
import { domains } from '../../generated/library.ts';
import type { Domain, Habit } from '../common/api.ts';
import { Options } from '../common/fields.tsx';
import { Disc, Icon } from '../common/look.tsx';
import { t, targetText, trackText } from '../common/text.ts';
import { DOMAINS, domainOf, isAvoided } from '../habits/habit.ts';
import { addIdeas, habitName, ideas } from './share.ts';

const inDomain = (d: Domain) => ideas().filter((x) => domainOf(x.habit.kind) === d);
const filled = DOMAINS.filter((d) => inDomain(d).length);

export function Library({
  habits,
  puck,
  onDone,
  onCancel,
  onError,
}: {
  habits: Habit[];
  puck?: string;
  onDone: (note: string) => void;
  onCancel: () => void;
  onError: (m: string) => void;
}) {
  const [domain, setDomain] = useState<Domain | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const have = new Set(habits.filter((h) => !h.archived).map((h) => h.name));
  const onAdded = () => onDone(t('web.habits.imported', { n: chosen.length }));
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const picked = (d: Domain) => inDomain(d).filter((x) => chosen.includes(x.id)).length;
  return (
    <section class="library">
      <h1>{t('web.library.title')}</h1>
      <p class="hint">{t('web.library.hint')}</p>
      <Options
        tiles
        name="domain"
        label={t('web.what.domain')}
        value={domain}
        pick={setDomain}
        options={filled.map((d) => ({
          id: d,
          label: t(`domain.${d}`),
          hint: picked(d) ? t('web.library.picked', { n: picked(d) }) : t('web.library.ideas', { n: inDomain(d).length }),
          icon: (
            <span class="swatch" style={{ background: domains[d].color, color: domains[d].on }}>
              <Icon set="domain" name={d} size={34} />
            </span>
          ),
        }))}
      />
      {domain && (
        <div class="picks">
          {inDomain(domain).map(({ id, habit }) => {
            const known = have.has(habitName(id));
            const on = chosen.includes(id);
            return (
              <button type="button" key={id} class="pick" aria-pressed={on} disabled={known} onClick={() => toggle(id)}>
                <Disc kind={habit.kind} mode={habit.mode} size={48} rim={false} avoid={isAvoided(habit)} />
                <span class="option-text">
                  <strong>{habitName(id)}</strong>
                  <small>{known ? t('web.library.have') : [trackText(habit), targetText(habit)].filter(Boolean).join(', ')}</small>
                </span>
                <span class="chosen">
                  <Icon name="check" size={14} />
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div class="actions sticky">
        <button
          type="button"
          class="primary"
          disabled={!chosen.length}
          onClick={() => addIdeas(chosen, puck).then(onAdded, (e) => onError(e.message))}
        >
          {chosen.length ? t('web.library.add', { n: chosen.length }) : t('web.library.none')}
        </button>
        <button type="button" onClick={onCancel}>
          {t('web.form.cancel')}
        </button>
        {chosen.length > 0 && (
          <ul class="basket" aria-label={t('web.library.basket')}>
            {chosen.map((id) => (
              <li key={id}>
                {habitName(id)}
                <button type="button" aria-label={t('web.library.drop', { name: habitName(id) })} onClick={() => toggle(id)}>
                  <Icon name="close" size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
