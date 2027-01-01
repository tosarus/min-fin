import { BankOutlined, BarChartOutlined, HomeOutlined, ReadOutlined } from '@ant-design/icons';
import { SettingsIcon } from '../common';
import { BANK_SIGN_IN_PATH } from '../types';
import { Accounts } from './Accounts';
import { Budgets } from './Budgets';
import { Connections, SignIn } from './Connections';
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
  connections: () => '/connections',
  connection: (id: string) => `/connections/${id}`,
  /** To open with a full page load. Without an id, it connects a new bank. */
  connectionSignIn: (id?: string) => BANK_SIGN_IN_PATH + (id ? `?connection=${id}` : ''),
  home: () => '/',
  settings: () => '/settings',
  transactions: () => '/transactions',
  notFound: () => '/404',
} as const;

export const Routes = {
  /** The list, an account, a month of an account, and all transactions, which are a separate page on a phone only. */
  Accounts: /^\/(accounts(\/[^/]+){0,2}|transactions)\/?$/i,
  AccountsView: '/accounts/:id/:month?',
  Budgets: '/budgets/:month?',
  Connections: '/connections/:id?',
  ConnectionsView: '/connections/:id',
  ConnectionSignIn: BANK_SIGN_IN_PATH,
  Home: Links.home(),
  Settings: Links.settings(),
  Transactions: Links.transactions(),
  NotFound: '/*',
} as const;

const createRoutablePage = (
  link: string,
  route: string | RegExp,
  component: React.ComponentType,
  name: string,
  icon?: React.ComponentType
) => {
  return { link, component, name, icon, route };
};

export type RoutablePage = ReturnType<typeof createRoutablePage>;

const _newUserPages = [createRoutablePage(Links.home(), Routes.Home, NewUserWarning, 'Home', HomeOutlined)];

const _systemPages = [createRoutablePage(Links.settings(), Routes.Settings, Settings, 'Settings', SettingsIcon)];

const _homePage = createRoutablePage(Links.home(), Routes.Home, Overview, 'Overview', HomeOutlined);

const _privatePages = [
  createRoutablePage(Links.accounts(), Routes.Accounts, Accounts, 'Accounts', ReadOutlined),
  createRoutablePage(Links.budgets(), Routes.Budgets, Budgets, 'Budgets', BarChartOutlined),
];

const _connectionsPage = createRoutablePage(
  Links.connections(),
  Routes.Connections,
  Connections,
  'Connections',
  BankOutlined
);

const _signInPage = createRoutablePage(Links.connectionSignIn(), Routes.ConnectionSignIn, SignIn, 'Connect a bank');

const _publicPages = [createRoutablePage(Links.home(), Routes.Home, WelcomeScreen, 'Home', HomeOutlined)];

const _notFound = createRoutablePage(Links.notFound(), Routes.NotFound, NotFound, '404');

export const listSystemPages = (isAuthenticated: boolean) => {
  return isAuthenticated ? _systemPages : [];
};

/** The pages in the menu. */
export const listViewPages = (fullContent: boolean, bankSync = false) => {
  if (!fullContent) {
    return _newUserPages;
  }
  return bankSync ? [..._privatePages, _connectionsPage] : _privatePages;
};

export const listRoutedPages = (isAuthenticated: boolean, fullContent: boolean) => {
  const routedPages = [];
  if (!isAuthenticated) {
    routedPages.push(..._publicPages);
  } else if (fullContent) {
    routedPages.push(_homePage);
    routedPages.push(..._privatePages);
    // the first match counts
    routedPages.push(_signInPage, _connectionsPage);
    routedPages.push(..._systemPages);
  } else {
    routedPages.push(..._newUserPages);
    routedPages.push(..._systemPages);
  }
  routedPages.push(_notFound);
  return routedPages;
};
