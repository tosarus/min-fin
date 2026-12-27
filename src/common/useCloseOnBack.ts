import { useEffect, useRef } from 'react';

/**
 * Makes the back button of a phone close a full screen dialog instead of leaving the page behind it.
 * The open dialog is an extra entry in the browser history with the same address.
 */
export const useCloseOnBack = (enabled: boolean, onClose: () => void) => {
  const close = useRef(onClose);
  const isOpen = useRef(false);

  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const hasEntry = () => !!window.history.state?.dialog;
    const handleBack = () => {
      if (!hasEntry()) {
        close.current();
      }
    };

    isOpen.current = true;
    if (!hasEntry()) {
      window.history.pushState({ ...window.history.state, dialog: true }, '');
    }
    window.addEventListener('popstate', handleBack);

    return () => {
      isOpen.current = false;
      window.removeEventListener('popstate', handleBack);
      // later, because in development React runs every effect twice
      setTimeout(() => {
        if (!isOpen.current && hasEntry()) {
          window.history.back();
        }
      });
    };
  }, [enabled]);
};
