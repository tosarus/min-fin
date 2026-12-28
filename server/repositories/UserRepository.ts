import { UserInfo } from '@shared/types';
import { isFixedAdmin } from '../database/db';
import { AbstractRepository } from './AbstractRepository';

type DbUser = {
  id: string;
  name: string;
  picture: string;
  allowed: boolean;
  active_workbook: string;
  is_admin: boolean;
};

const convertUser = ({ id, allowed, is_admin, ...user }: DbUser): UserInfo => {
  const is_fixed_admin = isFixedAdmin(id);
  return {
    ...user,
    email: id,
    allowed: allowed || is_fixed_admin,
    is_admin: is_admin || is_fixed_admin,
    is_fixed_admin,
  };
};

export class UserRepository extends AbstractRepository {
  async getAll() {
    const { rows } = await this.qm().query<DbUser>('select * from users');
    return rows.map(convertUser);
  }

  /** Upper and lower case don't matter, because an admin may type the address differently than Google sends it. */
  async findByEmail(email: string) {
    const { rows } = await this.qm().query<DbUser>({
      text: 'select * from users where lower(id) = lower($1)',
      values: [email],
    });
    return rows.length > 0 ? convertUser(rows[0]) : null;
  }

  async create(user: Partial<UserInfo>): Promise<UserInfo> {
    const { email, name, picture, allowed = false } = user;
    const { rows } = await this.qm().query<DbUser>({
      text: `
insert into users(id, name, picture, allowed)
values($1, $2, $3, $4)
returning *`,
      values: [email, name, picture, allowed],
    });
    return convertUser(rows[0]);
  }

  async update(email: string, user: Partial<UserInfo>): Promise<UserInfo> {
    const { name, picture, allowed, active_workbook, is_admin } = user;
    const { rows } = await this.qm().query<DbUser>({
      text: `
update users
set name = coalesce($2, name),
    picture = coalesce($3, picture),
    allowed = coalesce($4, allowed),
    active_workbook = coalesce($5, active_workbook),
    is_admin = coalesce($6, is_admin)
where id = $1
returning *`,
      values: [email, name, picture, allowed, active_workbook, is_admin],
    });
    return convertUser(rows[0]);
  }

  async remove(email: string) {
    return await this.qm().query({ text: 'delete from users where id = $1', values: [email] });
  }
}
