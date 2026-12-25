import { Service } from 'typedi';
import { AccountType, BudgetAccount } from '@shared/types';
import { Body, Controller, Delete, Get, Param, Post } from '@tosarus/routing-express';
import { BudgetsService } from '../../services';
import { CheckSession, RequireAllowed, validateUuidParams, ValidateWorkbook } from '../middleware';

@Controller('/budgets/:workbookId', [CheckSession, RequireAllowed, validateUuidParams, ValidateWorkbook])
@Service()
export class BudgetsController {
  constructor(private budgets_: BudgetsService) {}

  @Get()
  getAllBudgets(@Param('workbookId') workbookId: string) {
    return this.budgets_.getAll(workbookId);
  }

  @Post('/copy/:type/:month')
  copyFromPrevious(
    @Param('workbookId') workbookId: string,
    @Param('type') type: AccountType,
    @Param('month') month: string
  ) {
    return this.budgets_.copyFromPrevious(workbookId, type, month);
  }

  @Post()
  saveBudget(@Param('workbookId') workbookId: string, @Body() budget: Partial<BudgetAccount>) {
    return this.budgets_.save(workbookId, budget);
  }

  @Delete('/:id')
  removeBudget(@Param('workbookId') workbookId: string, @Param('id') budgetId: string) {
    return this.budgets_.remove(workbookId, budgetId);
  }
}
