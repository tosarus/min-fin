import { matchRoute, useLocation, useRouter } from 'wouter';
import { RoutablePage } from '../listViews';

/** Tells which menu item to highlight. */
export const useIsCurrentPage = () => {
  const { parser } = useRouter();
  const [location] = useLocation();
  return ({ route }: RoutablePage) => matchRoute(parser, route, location)[0];
};
