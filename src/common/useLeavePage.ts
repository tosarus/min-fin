import { useLocation } from 'wouter';
import { isOpenedInApp } from './FlexLink';
import { isDialogOpen } from './useCloseOnBack';

/**
 * Leaves a page that no longer exists, such as a removed account, for `href`.
 * On a phone its open dialog is an entry in the browser history too. Both are left by going back,
 * otherwise the back button would lead to the removed page.
 */
export const useLeavePage = (href: string) => {
  const [, setLocation] = useLocation();
  const replace = () => setLocation(href, { replace: true });

  return () => {
    if (!isDialogOpen()) {
      replace();
    } else if (isOpenedInApp()) {
      window.history.go(-2);
    } else {
      window.addEventListener('popstate', replace, { once: true });
      window.history.back();
    }
  };
};
