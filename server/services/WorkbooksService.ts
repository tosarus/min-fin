import { Service } from 'typedi';
import { UserInfo, Workbook, WorldUpdate } from '@shared/types';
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
import { InTransaction } from './InTransaction';
import { isActiveAdmin, readEmail } from './userRights';

@Service()
export class WorkbooksService extends BaseService {
  async getAll(email: string) {
    return await this.resolve(WorkbookRepository).getAll(email);
  }

  /** Fails unless the user owns the workbook or it's shared with them. */
  async getById(email: string, id: string) {
    return await this.resolve(WorkbookRepository).getById(email, id);
  }

  async getActive(email: string) {
    return await this.resolve(WorkbookRepository).findActive(email);
  }

  async save(email: string, workbook: Workbook) {
    if (!workbook) {
      throw AppError.badRequest('Save workbook: should have a body');
    }

    if (!workbook.name) {
      throw AppError.badRequest('Save workbook: should have a name');
    }

    if (workbook.id) {
      await this.checkOwner(email, workbook.id);
      return await this.resolve(WorkbookRepository).update(email, workbook);
    } else {
      return await this.resolve(WorkbookRepository).create(email, workbook);
    }
  }

  @InTransaction()
  async remove(email: string, id: string): Promise<WorldUpdate> {
    // the deletes below are keyed by workbook only
    await this.checkOwner(email, id);
    await this.resolve(BudgetRepository).removeByWorkbook(id);
    await this.resolve(CashFlowRepository).removeByWorkbook(id);
    await this.resolve(TransactionRepository).removeByWorkbook(id);
    await this.resolve(AccountRepository).removeByWorkbook(id);
    await this.resolve(WorkbookRepository).remove(email, id);
    return await this.listAfterSharing(email);
  }

  /** Lets somebody else use the workbook. A person who is new to the app is added too, but an admin has to allow them. */
  @InTransaction()
  async share(email: string, id: string, user?: Partial<UserInfo>): Promise<WorldUpdate> {
    await this.checkOwner(email, id);
    const sharedWith = readEmail(user);
    if (sharedWith === email.toLowerCase()) {
      throw AppError.badRequest('This is your own workbook');
    }
    const userRepo = this.resolve(UserRepository);
    const found =
      (await userRepo.findByEmail(sharedWith)) ??
      (await userRepo.create({ email: sharedWith, name: sharedWith, requested_by: email }));
    await this.resolve(WorkbookRepository).addUser(id, found.email);
    return await this.listAfterSharing(email);
  }

  @InTransaction()
  async unshare(email: string, id: string, user?: Partial<UserInfo>): Promise<WorldUpdate> {
    await this.checkOwner(email, id);
    await this.resolve(WorkbookRepository).removeUser(id, readEmail(user));
    return await this.listAfterSharing(email);
  }

  /** Gives up a workbook that somebody else shared. */
  @InTransaction()
  async leave(email: string, id: string): Promise<WorldUpdate> {
    await this.resolve(WorkbookRepository).removeUser(id, email);
    return { workbooks: await this.getAll(email) };
  }

  private async checkOwner(email: string, id: string) {
    const { owner } = await this.getById(email, id);
    if (owner !== email) {
      throw AppError.forbidden('Only the owner can do this');
    }
  }

  private async listAfterSharing(email: string): Promise<WorldUpdate> {
    const userRepo = this.resolve(UserRepository);
    await userRepo.removeUnusedRequests();
    const user = await userRepo.findByEmail(email);
    const userList = user && isActiveAdmin(user) ? await userRepo.getAll() : undefined;
    return { workbooks: await this.getAll(email), userList };
  }
}
