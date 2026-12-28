import { Service } from 'typedi';
import { ExportedWorkbook, Transaction } from '@shared/types';
import { Body, Controller, Delete, Get, Param, Post } from '@tosarus/routing-express';
import { StorageService, TransactionsService } from '../../services';
import { CheckSession, RequireAllowed, validateUuidParams, ValidateWorkbook } from '../middleware';

@Controller('/transactions/:workbookId', [CheckSession, RequireAllowed, validateUuidParams, ValidateWorkbook])
@Service()
export class TransactionsController {
  constructor(
    private service_: TransactionsService,
    private store_: StorageService
  ) {}

  @Get()
  getAll(@Param('workbookId') workbookId: string) {
    return this.service_.getAll(workbookId);
  }

  @Get('/export')
  export(@Param('workbookId') workbookId: string) {
    return this.store_.exportWorkbook(workbookId);
  }

  @Post('/import')
  import(@Param('workbookId') workbookId: string, @Body() file: ExportedWorkbook) {
    return this.store_.importWorkbook(workbookId, file);
  }

  @Post()
  save(@Param('workbookId') workbookId: string, @Body() trans: Transaction) {
    return this.service_.processSave(workbookId, trans);
  }

  @Post('/cashflows')
  updateCashFlows(@Param('workbookId') workbookId: string) {
    return this.service_.generateCashFlows(workbookId);
  }

  @Delete('/:id')
  remove(@Param('workbookId') workbookId: string, @Param('id') transactionId: string) {
    return this.service_.processRemoval(workbookId, transactionId);
  }
}
