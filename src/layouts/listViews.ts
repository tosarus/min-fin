import AppsIcon from '@mui/icons-material/Apps';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import SettingsIcon from '@mui/icons-material/Settings';
import { SvgIcon } from '@mui/material';
import { Accounts } from './Accounts';
import { Budgets } from './Budgets';
import { NewUserWarning } from './NewUserWarning';
import { NotFound } from './NotFound';
import { Overview } from './Overview';
import { Settings } from './Settings';
import { WelcomeScreen } from './WelcomeScreen';

export const Links = {
  accounts: () => '/accounts',
  accountsView: (id: string) => `/accounts/${id}`,
  accountsViewMonth: (id: string, month: string) => `/accounts/${id}/${month}`,
  budgets: () => '/budgets',
  budgetsForMonth: (month: string) => `/budgets/${month}`,
  home: () => '/',
  settings: () => '/settings',
  transactions: () => '/transactions',
  notFound: () => '/404',
} as const;

export const Routes = {
  Accounts: '/accounts/*?',
  AccountsView: '/accounts/:id/:month?',
  Budgets: '/budgets/:month?',
  Home: Links.home(),
  Settings: Links.settings(),
  Transactions: Links.transactions(),
  NotFound: '/:rest',
} as const;

const createRoutablePage = (
  link: string,
  route: string,
  component: React.ComponentType,
  name: string,
  icon?: typeof SvgIcon
) => {
  return { link, component, name, icon, route };
};

export type RoutablePage = ReturnType<typeof createRoutablePage>;

const _newUserPages = [createRoutablePage(Links.home(), Routes.Home, NewUserWarning, 'Home', AppsIcon)];

const _systemPages = [createRoutablePage(Links.settings(), Routes.Settings, Settings, 'Settings', SettingsIcon)];

const _homePage = createRoutablePage(Links.home(), Routes.Home, Overview, 'Overview', AppsIcon);

// not in the menu: Accounts shows the same list, so the old address leads there
const _transactionsPage = createRoutablePage(Links.transactions(), Routes.Transactions, Overview, 'Transactions');

const _privatePages = [
  createRoutablePage(Links.accounts(), Routes.Accounts, Accounts, 'Accounts', MenuBookIcon),
  createRoutablePage(Links.budgets(), Routes.Budgets, Budgets, 'Budgets', AssignmentOutlinedIcon),
];

const _publicPages = [createRoutablePage(Links.home(), Routes.Home, WelcomeScreen, 'Home', AppsIcon)];

const _notFound = createRoutablePage(Links.notFound(), Routes.NotFound, NotFound, '404');

export const listSystemPages = (isAuthenticated: boolean) => {
  return isAuthenticated ? _systemPages : [];
};

export const listViewPages = (isAuthenticated: boolean, fullContent: boolean) => {
  return isAuthenticated ? (fullContent ? _privatePages : _newUserPages) : _publicPages;
};

export const listRoutedPages = (isAuthenticated: boolean, fullContent: boolean) => {
  const routedPages = [];
  if (!isAuthenticated) {
    routedPages.push(..._publicPages);
  } else if (fullContent) {
    routedPages.push(_homePage);
    routedPages.push(..._privatePages);
    routedPages.push(_transactionsPage);
    routedPages.push(..._systemPages);
  } else {
    routedPages.push(..._newUserPages);
    routedPages.push(..._systemPages);
  }
  routedPages.push(_notFound);
  return routedPages;
};
