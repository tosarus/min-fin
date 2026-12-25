import { Service } from 'typedi';
import { Transaction, ImportTransaction } from '@shared/types';
import { Body, Controller, Delete, Get, Param, Post, UploadedFile } from '@tosarus/routing-express';
import { StorageService, TransactionsService } from '../../services';
import {
  CheckSession,
  limitUploadSize,
  MAX_UPLOAD_SIZE,
  RequireAllowed,
  validateUuidParams,
  ValidateWorkbook,
} from '../middleware';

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
    return this.store_.exportTransactions(workbookId);
  }

  @Post('/import')
  async import(@Param('workbookId') workbookId: string, @Body() rawTransactions: ImportTransaction[]) {
    const { transactions } = await this.store_.importTransactions(workbookId, rawTransactions);
    const cashFlows = await this.service_.generateCashFlows(workbookId);
    return { ...cashFlows, transactions };
  }

  @Post('/importCsv', [limitUploadSize(MAX_UPLOAD_SIZE)])
  async importCsv(
    @Param('workbookId') workbookId: string,
    @UploadedFile('trans', { required: true }) file: Express.Multer.File
  ) {
    const rawTransactions = await this.store_.parseTransactions(file.buffer.toString());
    return await this.import(workbookId, rawTransactions);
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
