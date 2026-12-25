import { Service } from 'typedi';
import { Workbook } from '@shared/types';
import { Body, Controller, Delete, Get, Param, Post } from '@tosarus/routing-express';
import { WorkbooksService } from '../../services';
import { CheckSession, Email, RequireAllowed, validateUuidParams } from '../middleware';

@Controller('/workbooks', [CheckSession, RequireAllowed])
@Service()
export class WorkbooksController {
  constructor(private workbooks_: WorkbooksService) {}

  @Get()
  getWorkbooks(@Email() email: string) {
    return this.workbooks_.getAll(email);
  }

  @Get('/active')
  getActiveWorkbook(@Email() email: string) {
    return this.workbooks_.getActive(email);
  }

  @Post()
  saveWorkbook(@Email() email: string, @Body() workbook: Workbook) {
    return this.workbooks_.save(email, workbook);
  }

  @Delete('/:id', [validateUuidParams])
  deleteWorkbook(@Email() email: string, @Param('id') id: string) {
    return this.workbooks_.remove(email, id);
  }
}
