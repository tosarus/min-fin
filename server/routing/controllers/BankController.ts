import { Service } from 'typedi';
import { BankAccountChoice, NewBankConnection } from '@shared/types';
import { Body, Controller, Delete, Get, Param, Post } from '@tosarus/routing-express';
import { BankService, BankSyncService } from '../../services';
import { CheckSession, Email, RequireAllowed, validateUuidParams, ValidateWorkbook } from '../middleware';

@Controller('/bank/:workbookId', [CheckSession, RequireAllowed, validateUuidParams, ValidateWorkbook])
@Service()
export class BankController {
  constructor(
    private bank_: BankService,
    private sync_: BankSyncService
  ) {}

  @Get()
  getInfo(@Param('workbookId') workbookId: string) {
    return this.bank_.getInfo(workbookId);
  }

  /** Everybody who can open the workbook can sync it. */
  @Post('/connections/:id/sync')
  sync(@Param('workbookId') workbookId: string, @Param('id') id: string) {
    return this.sync_.sync(workbookId, id);
  }

  @Post('/link')
  createLink(@Email() email: string, @Param('workbookId') workbookId: string) {
    return this.bank_.createLink(email, workbookId);
  }

  @Post('/connections')
  connect(@Email() email: string, @Param('workbookId') workbookId: string, @Body() connection: NewBankConnection) {
    return this.bank_.connect(email, workbookId, connection);
  }

  @Post('/connections/:id/link')
  createUpdateLink(@Email() email: string, @Param('workbookId') workbookId: string, @Param('id') id: string) {
    return this.bank_.createLink(email, workbookId, id);
  }

  @Post('/connections/:id/accounts/load')
  loadAccounts(@Email() email: string, @Param('workbookId') workbookId: string, @Param('id') id: string) {
    return this.bank_.loadAccounts(email, workbookId, id);
  }

  @Post('/connections/:id/accounts')
  chooseAccounts(
    @Email() email: string,
    @Param('workbookId') workbookId: string,
    @Param('id') id: string,
    @Body() choices: BankAccountChoice[]
  ) {
    return this.bank_.chooseAccounts(email, workbookId, id, choices);
  }

  @Delete('/connections/:id')
  disconnect(
    @Email() email: string,
    @Param('workbookId') workbookId: string,
    @Param('id') id: string,
    @Body() options?: { anyway?: boolean }
  ) {
    return this.bank_.disconnect(email, workbookId, id, options?.anyway === true);
  }
}
