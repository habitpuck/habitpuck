// A large name. It is a headline until somebody clicks it, and only then a field to type in.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './look.tsx';
import { t } from './text.ts';

const MAX = 40;

interface Props {
  name: string;
  /** What stands there as long as there is no name. */
  placeholder?: string;
  set: (name: string) => void;
  /** Tells about every letter instead of waiting until the name is complete. For forms with a button of their own. */
  live?: boolean;
  /** Opens the field whenever this goes up, and right away if it is not 0. */
  ask?: number;
}
export function Name({ name, placeholder = '', set, live, ask = 0 }: Props) {
  const [draft, setDraft] = useState<string | null>(ask ? name : null);
  const box = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const before = useRef(name);
  /** Set by Escape. Taking the field away also makes it lose the focus, and that must not save anything. */
  const dropped = useRef(false);
  const editing = draft !== null;
  const open = () => {
    before.current = name;
    dropped.current = false;
    setDraft(name);
  };
  /** The first time the field is open already, and somebody may be typing. */
  const asked = useRef(ask);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when somebody asks for it
  useEffect(() => {
    if (ask === asked.current) return;
    asked.current = ask;
    open();
  }, [ask]);
  useLayoutEffect(() => {
    if (!editing) return;
    box.current?.focus();
    box.current?.select();
  }, [editing]);

  const type = (x: string) => {
    setDraft(x);
    if (live) set(x);
  };
  const close = () => {
    if (draft === null || dropped.current) return;
    setDraft(null);
    const typed = draft.trim();
    if (!live && typed && typed !== name) set(typed);
  };
  const byKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Enter') close();
    else {
      dropped.current = true;
      if (live) set(before.current);
      setDraft(null);
    }
    requestAnimationFrame(() => button.current?.focus());
  };

  if (!editing) {
    return (
      <button type="button" class="name" ref={button} title={t('web.name.edit')} onClick={open}>
        <span class={name ? 'name-text' : 'name-text none'}>{name || placeholder}</span>
        <Icon name="pencil" size={26} />
        <span class="hidden">, {t('web.name.edit')}</span>
      </button>
    );
  }
  return (
    <span class="name">
      {/* The text behind it is the same, so the field is always as large as the name. */}
      <span class="name-text field-of" data-text={draft || placeholder}>
        <textarea
          ref={box}
          aria-label={t('web.setup.name')}
          rows={1}
          cols={1}
          maxLength={MAX}
          value={draft}
          placeholder={placeholder}
          spellcheck={false}
          onInput={(e) => type(e.currentTarget.value.replace(/\n/g, ' '))}
          onKeyDown={byKey}
          onBlur={close}
        />
      </span>
    </span>
  );
}
