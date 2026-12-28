import { Service } from 'typedi';
import { isValidMonth, previousMonth } from '@shared/calcs';
import { AccountType, BudgetAccount, WorldUpdate } from '@shared/types';
import { AppError } from '../errors';
import { BudgetRepository, WorkbookRepository } from '../repositories';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';

@Service()
export class BudgetsService extends BaseService {
  getAll(workbookId: string) {
    return this.resolve(BudgetRepository).getAll(workbookId);
  }

  /**
   * Adds the budgets of the previous month, except for accounts that already have one.
   * Returns all budgets of the month.
   */
  @InTransaction()
  async copyFromPrevious(workbookId: string, type: AccountType, month: string): Promise<WorldUpdate> {
    if (!isValidMonth(month)) {
      throw AppError.badRequest('CopyFromPrevious: wrong month format');
    }

    // a double click sends two copies, the second one has to see the budgets added by the first
    await this.resolve(WorkbookRepository).lock(workbookId);

    const repo = this.resolve(BudgetRepository);
    const budgets = await repo.getAllByMonth(workbookId, type, month);
    const planned = new Set(budgets.map((budget) => budget.account_id));

    const previous = await repo.getAllByMonth(workbookId, type, previousMonth(month));
    for (const budget of previous) {
      if (!planned.has(budget.account_id)) {
        planned.add(budget.account_id);
        budgets.push(await repo.create(workbookId, { ...budget, month }));
      }
    }
    return { budgets };
  }

  @InTransaction()
  async save(workbookId: string, budget: Partial<BudgetAccount>) {
    if (!budget) {
      throw AppError.badRequest('Save budget: should have a body');
    }

    if (!budget.account_id || !budget.month || !budget.amount) {
      throw AppError.badRequest('Save budget: should provide account_id, month and amount');
    }

    const repo = this.resolve(BudgetRepository);
    if (budget.id) {
      return await repo.update(workbookId, budget);
    }

    // somebody else may have added it meanwhile, and a second one would count twice
    await this.resolve(WorkbookRepository).lock(workbookId);
    const existing = await repo.findByAccount(workbookId, budget.account_id, budget.month);
    return existing ? await repo.update(workbookId, { ...budget, id: existing.id }) : await repo.create(workbookId, budget);
  }

  remove(workbookId: string, id: string) {
    return this.resolve(BudgetRepository).remove(workbookId, id);
  }
}
