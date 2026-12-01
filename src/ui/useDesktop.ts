import { useEffect, useState } from 'preact/hooks';

/** Desktop gets its own interface (not a stretched phone one): wide, tall enough, a real mouse not required. */
export const DESKTOP_QUERY = '(min-width: 1024px) and (min-height: 560px)';

export function useDesktop(): boolean {
  const [desk, setDesk] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const m = window.matchMedia(DESKTOP_QUERY);
    const on = () => setDesk(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return desk;
}
