import { Service } from 'typedi';
import { AccountType, UserInfo, WorldUpdate } from '@shared/types';
import { AuthUser } from '../auth';
import { isAdmin } from '../database';
import { AppError } from '../errors';
import {
  AccountRepository,
  BudgetRepository,
  CashFlowRepository,
  TransactionRepository,
  UserRepository,
  WorkbookRepository,
} from '../repositories';
import { BaseService } from './BaseService';

@Service()
export class UsersService extends BaseService {
  /** Finds or adds the user who signed in. The name can be edited in the app, so only the picture follows Google. */
  async getOrAdd({ email, name, picture }: AuthUser): Promise<UserInfo> {
    const repository = this.resolve(UserRepository);
    const user = await repository.findByEmail(email);
    if (!user) {
      return await repository.create({ email, name, picture });
    }
    if (picture && picture !== user.picture) {
      return await repository.update(email, { picture });
    }
    return user;
  }

  async checkAllowed(email: string) {
    const user = await this.resolve(UserRepository).findByEmail(email);
    if (!user?.allowed) {
      throw AppError.forbidden("Your account isn't approved yet");
    }
  }

  async list(email: string) {
    const repository = this.resolve(UserRepository);
    return isAdmin(email) ? await repository.getAll() : [await repository.findByEmail(email)];
  }

  async update(email: string, user: Partial<UserInfo>) {
    const repository = this.resolve(UserRepository);
    user.email = user.email ?? email;

    if (!isAdmin(email)) {
      if (user.email !== email) {
        throw AppError.forbidden('Can`t update info for other user');
      }
      delete user.allowed;
    }

    if (user.active_workbook) {
      // throws 404 unless the user owns the workbook
      await this.resolve(WorkbookRepository).getById(user.email, user.active_workbook);
    }

    const needWorldUpdate = !!user.active_workbook;
    const profile = await repository.update(user.email, user);
    if (needWorldUpdate) {
      return await this.getWorldUpdate(profile);
    } else {
      return { profile };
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
    // to one of another user; only ever load a workbook that the user owns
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
    return { profile, accounts, budgets, cashFlows, transactions, workbooks };
  }
}
