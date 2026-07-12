import { AsyncLocalStorage } from 'async_hooks';
import { QueryManager } from './QueryManager';

// Holds the transaction-scoped QueryManager for the current async call chain,
// so concurrent requests never see each other's transaction.
export const transactionContext = new AsyncLocalStorage<QueryManager>();
