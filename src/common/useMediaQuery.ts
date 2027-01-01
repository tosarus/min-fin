import { useCallback, useSyncExternalStore } from 'react';

export const useMediaQuery = (query: string) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    [query]
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
};

/** Phones have tabs at the bottom instead of the header and the side menu. */
export const useIsPhone = () => useMediaQuery('(max-width: 767.98px)');

/** Below this width the side menu starts collapsed. */
export const useIsWide = () => useMediaQuery('(min-width: 1100px)');
