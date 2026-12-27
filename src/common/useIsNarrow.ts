import { RefObject, useLayoutEffect, useState } from 'react';

/** Tells if an element is narrower than `width`. The window alone doesn't tell, because the side menu can be open or closed. */
export const useIsNarrow = (ref: RefObject<HTMLElement | null>, width: number) => {
  const [isNarrow, setIsNarrow] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const update = () => setIsNarrow(element.clientWidth < width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, width]);

  return isNarrow;
};
