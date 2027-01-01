import { Service } from 'typedi';
import { AccountType, UserInfo, WorldUpdate } from '@shared/types';
import { AuthUser } from '../auth';
import { isFixedAdmin } from '../database';
import { AppError } from '../errors';
import {
  AccountRepository,
  BudgetRepository,
  CashFlowRepository,
  TransactionRepository,
  UserRepository,
  WorkbookRepository,
} from '../repositories';
import { BankService } from './BankService';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';
import { WorkbooksService } from './WorkbooksService';
import { isActiveAdmin, readEmail } from './userRights';

@Service()
export class UsersService extends BaseService {
  /**
   * Finds the user who signed in with Google, or returns null for somebody who isn't invited. Nothing is saved about them.
   * The name can be edited in the app, so after the first time only the picture follows Google.
   */
  async signIn({ email, name, picture }: AuthUser): Promise<UserInfo | null> {
    const repository = this.resolve(UserRepository);
    const user = await repository.findByEmail(email);
    if (!user) {
      return isFixedAdmin(email) ? await repository.create({ email, name, picture, allowed: true }) : null;
    }
    const changes: Partial<UserInfo> = {};
    if (user.name === user.email && name !== email) {
      changes.name = name;
    }
    if (picture && picture !== user.picture) {
      changes.picture = picture;
    }
    return Object.keys(changes).length > 0 ? await repository.update(user.email, changes) : user;
  }

  async checkAllowed(email: string) {
    const user = await this.resolve(UserRepository).findByEmail(email);
    if (!user?.allowed) {
      throw AppError.forbidden("Your account isn't approved yet");
    }
  }

  async list(email: string) {
    const user = await this.getUser(email);
    return isActiveAdmin(user) ? await this.resolve(UserRepository).getAll() : [user];
  }

  /** Adds a user who has access from the first sign-in. The name is the email until then. */
  async invite(email: string, invited?: Partial<UserInfo>): Promise<UserInfo> {
    await this.checkAdmin(email);
    const newEmail = readEmail(invited);
    const repository = this.resolve(UserRepository);
    if (await repository.findByEmail(newEmail)) {
      throw AppError.badRequest(`${newEmail} is already in the list`);
    }
    return await repository.create({ email: newEmail, name: newEmail, allowed: true });
  }

  /** Users change their own name and active workbook. Admins change the name and the rights of others. */
  async update(email: string, user: Partial<UserInfo>): Promise<WorldUpdate> {
    const repository = this.resolve(UserRepository);
    const { name, active_workbook, allowed, is_admin } = user;

    if (user.email && user.email !== email) {
      await this.checkAdmin(email);
      const other = await this.getOther(user.email);
      const profile = await repository.update(other.email, { name, allowed, is_admin });
      // they show whether the people they are shared with are allowed
      return { profile, workbooks: await this.resolve(WorkbookRepository).getAll(email) };
    }

    // rights are left out: nobody can give themselves more, or lock themselves out
    if (!active_workbook) {
      return { profile: await repository.update((await this.getUser(email)).email, { name }) };
    }
    // throws 404 unless the user may open the workbook
    await this.resolve(WorkbookRepository).getById(email, active_workbook);
    return await this.getWorldUpdate(await repository.update(email, { name, active_workbook }));
  }

  /**
   * Deletes the user with all their own workbooks. Returns everything, because one of them may have been open.
   * With `anyway`, also if a bank can't be disconnected at Plaid. Nobody else can open their workbooks to do that.
   */
  async remove(email: string, removed?: Partial<UserInfo> & { anyway?: boolean }): Promise<WorldUpdate> {
    await this.checkAdmin(email);
    const user = await this.getOther(removed?.email ?? '');
    if (user.email === email) {
      throw AppError.badRequest("You can't remove yourself");
    }
    // it calls Plaid, so it can't be part of the transaction
    const ids = (await this.getOwnWorkbooks(user.email)).map((workbook) => workbook.id);
    await new BankService(this.getManager()).disconnectAll(ids, removed?.anyway === true);
    return await this.removeDisconnected(email, user.email);
  }

  @InTransaction()
  private async removeDisconnected(email: string, removed: string): Promise<WorldUpdate> {
    const workbooks = new WorkbooksService(this.getManager());
    for (const { id } of await this.getOwnWorkbooks(removed)) {
      await workbooks.removeDisconnected(removed, id);
    }
    await this.resolve(UserRepository).passRequestsOn(removed);
    await this.resolve(UserRepository).remove(removed);
    return await this.getWorldUpdate(await this.getUser(email));
  }

  private async getOwnWorkbooks(email: string) {
    return (await this.resolve(WorkbookRepository).getAll(email)).filter((workbook) => workbook.owner === email);
  }

  private async getUser(email: string) {
    const user = await this.resolve(UserRepository).findByEmail(email);
    if (!user) {
      // removed while still signed in
      throw AppError.unauthorized('Please sign in again');
    }
    return user;
  }

  /** The user whom an admin wants to change. */
  private async getOther(email: string) {
    const user = await this.resolve(UserRepository).findByEmail(email);
    if (!user) {
      throw AppError.notFound(`There is no user ${email}`);
    }
    if (user.is_fixed_admin) {
      throw AppError.badRequest(`${user.email} is set up on the server and can't be changed here`);
    }
    return user;
  }

  private async checkAdmin(email: string) {
    if (!isActiveAdmin(await this.getUser(email))) {
      throw AppError.forbidden('Only an admin can manage users');
    }
  }

  async getWorldUpdate(profile: UserInfo): Promise<WorldUpdate> {
    if (!profile.allowed) {
      return { profile };
    }

    const accountRepo = this.resolve(AccountRepository);
    const budgetsRepo = this.resolve(BudgetRepository);
    const cashFlowRepo = this.resolve(CashFlowRepository);
    const transRepo = this.resolve(TransactionRepository);
    const userRepo = this.resolve(UserRepository);
    const workbookRepo = this.resolve(WorkbookRepository);

    // active_workbook has no foreign key, so it can point to a deleted workbook or
    // to one that is no longer shared; only ever load a workbook that the user may open
    const workbooks = await workbookRepo.getAll(profile.email);
    let active = workbooks.find((wb) => wb.id === profile.active_workbook) ?? workbooks[0];
    if (!active) {
      active = await workbookRepo.create(profile.email, { name: 'Default' });
      workbooks.push(active);
    }
    if (active.id !== profile.active_workbook) {
      profile.active_workbook = active.id;
      await userRepo.update(profile.email, { active_workbook: active.id });
    }

    const accounts = await accountRepo.getForWorkbook(profile.active_workbook);
    if (accounts.filter((acc) => acc.type === AccountType.Opening).length === 0) {
      const openingAccount = await accountRepo.create(profile.active_workbook, {
        type: AccountType.Opening,
        name: 'Starting Balances (hidden)',
      });
      accounts.push(openingAccount);
    }
    const budgets = await budgetsRepo.getAll(profile.active_workbook);
    const cashFlows = await cashFlowRepo.getAll(profile.active_workbook);
    const transactions = await transRepo.getAll(profile.active_workbook);
    const userList = isActiveAdmin(profile) ? await userRepo.getAll() : undefined;
    return { profile, accounts, budgets, cashFlows, transactions, workbooks, userList };
  }
}
