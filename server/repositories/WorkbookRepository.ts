import { Workbook } from '@shared/types';
import { AppError } from '../errors';
import { AbstractRepository } from './AbstractRepository';

/** The workbooks that the user $1 owns, or that are shared with them. Only the owner sees who else uses a workbook. */
const selectWorkbooks = `
select wb.id, wb.name, wb.user_id as owner, owner.name as owner_name,
  case when wb.user_id = $1 then (
    select coalesce(json_agg(json_build_object('email', u.id, 'name', u.name, 'allowed', u.allowed) order by u.id), '[]')
    from workbook_users wu join users u on wu.user_id = u.id
    where wu.workbook_id = wb.id
  ) else '[]' end as users
from workbooks wb join users owner on wb.user_id = owner.id
where (wb.user_id = $1 or exists (
  select 1 from workbook_users wu where wu.workbook_id = wb.id and wu.user_id = $1
))`;

export class WorkbookRepository extends AbstractRepository {
  /** Own workbooks come first. */
  async getAll(email: string): Promise<Workbook[]> {
    const { rows } = await this.qm().query<Workbook>({
      text: `${selectWorkbooks} order by wb.user_id <> $1, wb.name, wb.id`,
      values: [email],
    });
    return rows;
  }

  /** Finds a workbook that the user may open, their own or a shared one. */
  async getById(email: string, id: string): Promise<Workbook> {
    const { rows } = await this.qm().query<Workbook>({
      text: `${selectWorkbooks} and wb.id = $2`,
      values: [email, id],
    });
    if (rows.length > 0) {
      return rows[0];
    }
    throw AppError.notFound('This workbook was removed or is no longer shared with you. Please reload the page');
  }

  /** Makes other transactions that lock the same workbook wait until the current one ends. */
  async lock(id: string) {
    await this.qm().query({
      text: 'select id from workbooks where id = $1 for update',
      values: [id],
    });
  }

  async findActive(email: string): Promise<Workbook | null> {
    const { rows } = await this.qm().query<Workbook>({
      text: `${selectWorkbooks} and wb.id = (select active_workbook from users where id = $1)`,
      values: [email],
    });
    return rows.length > 0 ? rows[0] : null;
  }

  async update(email: string, workbook: Partial<Workbook>): Promise<Workbook> {
    await this.qm().query({
      text: 'update workbooks set name = coalesce($3, name) where user_id = $1 and id = $2',
      values: [email, workbook.id, workbook.name],
    });
    return await this.getById(email, workbook.id!);
  }

  async create(email: string, workbook: Partial<Workbook>): Promise<Workbook> {
    const { rows } = await this.qm().query<{ id: string }>({
      text: 'insert into workbooks(user_id, name) values($1, $2) returning id',
      values: [email, workbook.name],
    });
    return await this.getById(email, rows[0].id);
  }

  async remove(email: string, id: string) {
    await this.qm().query({
      text: 'delete from workbooks where user_id = $1 and id = $2',
      values: [email, id],
    });
  }

  async addUser(id: string, email: string) {
    await this.qm().query({
      text: 'insert into workbook_users(workbook_id, user_id) values($1, $2) on conflict do nothing',
      values: [id, email],
    });
  }

  async removeUser(id: string, email: string) {
    await this.qm().query({
      text: 'delete from workbook_users where workbook_id = $1 and lower(user_id) = lower($2)',
      values: [id, email],
    });
  }
}
