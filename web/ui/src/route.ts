// Where in the web app somebody is. It is in the address bar, so the back button of the browser works, and so does a reload.
import { useEffect, useRef, useState } from 'preact/hooks';

const PAGES = ['puck', 'log', 'settings', 'habit', 'edit', 'new', 'library', 'add'] as const;
export type Page = (typeof PAGES)[number];
export interface Route {
  page: Page;
  /** Of a puck or a habit, empty if there is none. */
  id: string;
  /** How far down the page was scrolled. */
  y: number;
}
/** Kept by the browser with every entry of its history. `depth` counts those that belong to us. */
interface Entry {
  depth?: number;
  y?: number;
}
const entry = (): Entry => history.state ?? {};

export function parseRoute(hash: string, y = 0): Route {
  const [page, id = ''] = hash.replace(/^#/, '').split('/');
  return PAGES.includes(page as Page) ? { page: page as Page, id, y } : { page: 'puck', id: '', y };
}
const hashOf = (page: Page, id: string) => `#${id ? `${page}/${id}` : page}`;

/** `onBack` is called when the browser changes the page, before the new one shows. */
export function useRoute(onBack: () => void) {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  const told = useRef(onBack);
  told.current = onBack;
  useEffect(() => {
    history.scrollRestoration = 'manual';
    const follow = () => {
      told.current();
      setRoute(parseRoute(location.hash, entry().y));
    };
    addEventListener('popstate', follow);
    return () => removeEventListener('popstate', follow);
  }, []);
  useEffect(() => scrollTo(0, route.y), [route]);

  const replace = (page: Page, id = '') => {
    history.replaceState({ depth: entry().depth }, '', hashOf(page, id));
    setRoute(parseRoute(location.hash));
  };
  return {
    route,
    go: (page: Page, id = '') => {
      if (location.hash === hashOf(page, id)) return;
      history.replaceState({ ...entry(), y: scrollY }, '');
      history.pushState({ depth: (entry().depth ?? 0) + 1 }, '', hashOf(page, id));
      setRoute(parseRoute(location.hash));
    },
    /** For pages that must not come back, e.g. one that has done its job. */
    replace,
    /** Back to where somebody came from. Without that, to the start. */
    leave: () => (entry().depth ? history.back() : replace('puck')),
  };
}
