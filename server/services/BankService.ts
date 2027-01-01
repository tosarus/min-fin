import dayjs from 'dayjs';
import { Service } from 'typedi';
import { valueToAmount, strToCents } from '@shared/calcs';
import { BankAccountChoice, BankInfo, BankLink, getAssetAccountTypes, NewBankConnection } from '@shared/types';
import { getBank, PLAID_SCRIPT, PlaidAccount, PlaidError } from '../bank';
import { AppError } from '../errors';
import { AccountRepository, BankRepository, NewBankAccount, SavedConnection, WorkbookRepository } from '../repositories';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';
import { checkOwner } from './userRights';

const SIGN_IN_ERROR = 'ITEM_LOGIN_REQUIRED';

type ConnectionToRemove = SavedConnection & { workbookId: string };

/** On PPE, scripts/copy-to-ppe.sh empties the tokens. The connection belongs to production, so nothing is to remove at Plaid. */
const isCopy = ({ access_token }: SavedConnection) => !access_token;

/** Turns an error from Plaid into one that is shown. Others stay as they are. */
const explain = (error: unknown, bankName: string) => {
  if (!(error instanceof PlaidError)) {
    return error;
  }
  const text = {
    UNREACHABLE: "Plaid can't be reached. Please try again later",
    [SIGN_IN_ERROR]: `${bankName} needs a new sign-in`,
    INVALID_FIELD:
      "Plaid refused this (INVALID_FIELD). Is the address of this page allowed in Plaid's dashboard? See the README",
  }[error.code];
  // 424: failed because something else did
  return new AppError(424, text ?? `Plaid refused this for ${bankName} (${error.code})`);
};

const toCents = (value: number | null) => (value === null ? null : strToCents(valueToAmount(value)));

const toBankAccount = ({ account_id, name, mask, type, balances }: PlaidAccount): NewBankAccount => {
  const balance = toCents(balances.current);
  return {
    plaid_account_id: account_id,
    name,
    mask,
    // the debt of a card is above zero at Plaid, but below zero in Min Fin
    balance_cent: type === 'credit' && balance ? -balance : balance,
    credit_limit_cent: type === 'credit' ? toCents(balances.limit) : null,
  };
};

const isDate = (date?: string | null): date is string =>
  /^\d{4}-\d\d-\d\d$/.test(date ?? '') && dayjs(date).format('YYYY-MM-DD') === date;

@Service()
export class BankService extends BaseService {
  async getInfo(workbookId: string): Promise<BankInfo> {
    return { connections: await this.resolve(BankRepository).getConnections(workbookId) };
  }

  /** Creates the token for Plaid's window, to connect a bank, or to sign in again and change accounts at a connected one. */
  async createLink(email: string, workbookId: string, connectionId?: string): Promise<BankLink> {
    await this.checkOwner(email, workbookId);
    const { plaid } = this.requireBank();
    if (!connectionId) {
      const token = await plaid.createLinkToken(workbookId).catch((error) => Promise.reject(explain(error, 'the bank')));
      return { token, script: PLAID_SCRIPT };
    }
    const connection = await this.resolve(BankRepository).getSaved(workbookId, connectionId);
    const token = await this.callFor(connection, (accessToken) => plaid.createLinkToken(workbookId, accessToken));
    return { token, script: PLAID_SCRIPT };
  }

  /**
   * Saves the connection as soon as the sign-in is finished, because it counts at Plaid from then on.
   * After an error or a lost answer, it can be called again with the same token.
   */
  async connect(email: string, workbookId: string, connection?: NewBankConnection): Promise<BankInfo> {
    await this.checkOwner(email, workbookId);
    const { plaid, encrypt } = this.requireBank();
    const { public_token, institution_id, institution_name } = connection ?? {};
    if (!public_token || !institution_id || !institution_name) {
      throw AppError.badRequest('Connect a bank: should have a token and the bank');
    }
    const { access_token, item_id } = await plaid
      .exchangePublicToken(public_token)
      .catch((error) => Promise.reject(explain(error, institution_name)));
    const id = await this.resolve(BankRepository)
      .create(workbookId, {
        plaid_item_id: item_id,
        access_token: encrypt(item_id, access_token),
        institution_id,
        institution_name,
      })
      .catch((error) => {
        // it isn't removed at Plaid, because trying again returns the same connection, and a new one would count again
        console.error(`The connection ${item_id} is at Plaid, but couldn't be saved`);
        throw error;
      });
    if (!id) {
      // the same request came twice
      return await this.getInfo(workbookId);
    }
    try {
      return await this.loadAccounts(email, workbookId, id);
    } catch (error) {
      // the bank is connected. After an error, one would connect it again, which takes another connection
      console.error(error);
      return await this.getInfo(workbookId);
    }
  }

  /** Gets the list of accounts from the bank again. */
  async loadAccounts(email: string, workbookId: string, id: string): Promise<BankInfo> {
    await this.checkOwner(email, workbookId);
    const { plaid } = this.requireBank();
    const connection = await this.resolve(BankRepository).getSaved(workbookId, id);
    const accounts = await this.callFor(connection, (token) => plaid.getAccounts(token));
    await this.saveAccounts(
      id,
      // other currencies can't be compared, and investments have no transactions like these
      accounts.filter(
        ({ type, balances }) => ['depository', 'credit'].includes(type) && balances.iso_currency_code === 'USD'
      )
    );
    return await this.getInfo(workbookId);
  }

  @InTransaction()
  private async saveAccounts(id: string, accounts: PlaidAccount[]) {
    await this.resolve(BankRepository).saveAccounts(id, accounts.map(toBankAccount));
  }

  /** Sets which account in Min Fin belongs to each bank account, and from when on. The ones left out stay as they are. */
  @InTransaction()
  async chooseAccounts(email: string, workbookId: string, id: string, choices?: BankAccountChoice[]): Promise<BankInfo> {
    await this.checkOwner(email, workbookId);
    await this.resolve(WorkbookRepository).lock(workbookId);
    const repository = this.resolve(BankRepository);
    const connections = await repository.getConnections(workbookId);
    const saved = new Map(connections.find((connection) => connection.id === id)?.accounts.map((acc) => [acc.id, acc]));
    if (!Array.isArray(choices) || choices.some((choice) => !saved.has(choice?.id))) {
      throw AppError.badRequest('This bank account is no longer there. Please reload the page');
    }
    await this.checkChoices(workbookId, choices, connections);

    const changed = choices.filter((choice) => saved.get(choice.id)!.account_id !== (choice.account_id ?? null));
    // first all of them, because two accounts may be swapped
    await repository.unlink(changed.map((choice) => choice.id));

    for (const { id, account_id, start_date } of choices) {
      if (account_id && start_date) {
        const { account_id: oldAccount, start_date: oldDate } = saved.get(id)!;
        const isSame = oldAccount === account_id && !!oldDate;
        await repository.link(id, account_id, start_date, !isSame || start_date < oldDate);
        if (isSame && start_date > oldDate) {
          await repository.removeOpenTransactions([id], start_date);
        }
      }
    }
    return await this.getInfo(workbookId);
  }

  private async checkChoices(workbookId: string, choices: BankAccountChoice[], connections: BankInfo['connections']) {
    const linked = choices.filter((choice) => choice.account_id);
    if (linked.some((choice) => !isDate(choice.start_date))) {
      throw AppError.badRequest('Choose a date to start from');
    }
    const accounts = await this.resolve(AccountRepository).getByTypes(workbookId, getAssetAccountTypes());
    if (linked.some((choice) => !accounts.some((account) => account.id === choice.account_id))) {
      throw AppError.badRequest('This account was removed. Please reload the page');
    }
    const chosen = new Set(choices.map((choice) => choice.id));
    const others = connections.flatMap((connection) => connection.accounts).filter((account) => !chosen.has(account.id));
    const used = [...linked, ...others].map((account) => account.account_id).filter(Boolean);
    const twice = accounts.find((account) => used.indexOf(account.id) !== used.lastIndexOf(account.id));
    if (twice) {
      throw AppError.badRequest(`${twice.name} can only belong to one bank account`);
    }
  }

  /** With `anyway`, it's also deleted when it can't be removed at Plaid, because its access token can't be used. */
  async disconnect(email: string, workbookId: string, id: string, anyway = false): Promise<BankInfo> {
    await this.checkOwner(email, workbookId);
    const connection = await this.resolve(BankRepository).getSaved(workbookId, id);
    await this.removeConnections([{ ...connection, workbookId }], anyway);
    return await this.getInfo(workbookId);
  }

  /** To call before the workbooks are deleted, and outside of a transaction, because it also removes the connections at Plaid. */
  async disconnectAll(workbookIds: string[], anyway = false) {
    const repository = this.resolve(BankRepository);
    const connections: ConnectionToRemove[] = [];
    for (const workbookId of workbookIds) {
      for (const { id } of await repository.getConnections(workbookId)) {
        connections.push({ ...(await repository.getSaved(workbookId, id)), workbookId });
      }
    }
    await this.removeConnections(connections, anyway);
  }

  /** Plaid comes first: without the access token, the connection couldn't be removed there any more. */
  private async removeConnections(connections: ConnectionToRemove[], anyway: boolean) {
    const plaid = getBank()?.plaid;
    if (!plaid && !connections.every(isCopy)) {
      // the tokens are fine, so not even with `anyway`
      throw new AppError(
        424,
        "The bank can't be disconnected, because bank sync isn't set up on this server. Its settings have to be put back first"
      );
    }
    if (!anyway) {
      // before the first one is disconnected, because the user may decide to keep them
      this.refuseStuck(connections.filter((connection) => !isCopy(connection) && !this.readToken(connection)));
    }
    const stuck: ConnectionToRemove[] = [];
    for (const connection of connections) {
      const isRemoved = isCopy(connection) || !!(await this.tryFor(connection, (token) => plaid!.removeConnection(token)));
      if (isRemoved || anyway) {
        if (!isRemoved) {
          console.error(`The connection ${connection.plaid_item_id} stays at Plaid, its access token can't be used`);
        }
        await this.deleteConnection(connection);
      } else {
        stuck.push(connection);
      }
    }
    this.refuseStuck(stuck);
  }

  private refuseStuck(stuck: ConnectionToRemove[]) {
    if (stuck.length > 0) {
      const names = stuck.map(({ institution_name, plaid_item_id }) => `${institution_name} (${plaid_item_id})`);
      throw new AppError(
        409,
        `The access to ${names.join(', ')} can't be used, so it can't be disconnected at Plaid. If the settings of the ` +
          "server were changed, put them back. Otherwise Plaid's support can remove it, with the id in brackets"
      );
    }
  }

  @InTransaction()
  private async deleteConnection({ id, workbookId }: ConnectionToRemove) {
    // a sync at the same moment would save rows that stay behind
    await this.resolve(WorkbookRepository).lock(workbookId);
    await this.resolve(BankRepository).unlinkConnection(id);
    await this.resolve(BankRepository).remove(id);
  }

  private async callFor<T>(connection: SavedConnection, call: (accessToken: string) => Promise<T>): Promise<T> {
    const done = await this.tryFor(connection, call);
    if (!done) {
      throw new AppError(
        409,
        `The access to ${connection.institution_name} can't be used. Disconnect it and connect it again`
      );
    }
    return done.answer;
  }

  /** Returns undefined if the access token can't be read, or if Plaid doesn't accept it. */
  private async tryFor<T>(connection: SavedConnection, call: (accessToken: string) => Promise<T>) {
    const token = this.readToken(connection);
    if (!token) {
      return undefined;
    }
    try {
      return { answer: await call(token) };
    } catch (error) {
      // for example after PLAID_ENV was changed
      if (error instanceof PlaidError && error.code === 'INVALID_ACCESS_TOKEN') {
        return undefined;
      }
      throw explain(error, connection.institution_name);
    }
  }

  private readToken({ plaid_item_id, access_token }: SavedConnection) {
    return getBank()?.decrypt(plaid_item_id, access_token);
  }

  private requireBank() {
    const bank = getBank();
    if (!bank) {
      throw AppError.notFound("Bank sync isn't set up on this server");
    }
    return bank;
  }

  private async checkOwner(email: string, workbookId: string) {
    await checkOwner(this.resolve(WorkbookRepository), email, workbookId);
  }
}
