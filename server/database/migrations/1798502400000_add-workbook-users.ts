import { ColumnDefinitions, MigrationBuilder } from 'node-pg-migrate';

export const shorthands: ColumnDefinitions | undefined = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  // the people a workbook is shared with, the owner is in workbooks
  pgm.createTable('workbook_users', {
    workbook_id: { type: 'uuid', primaryKey: true, references: 'workbooks', onDelete: 'CASCADE' },
    user_id: { type: 'text', primaryKey: true, references: 'users', onDelete: 'CASCADE' },
  });
  pgm.createIndex('workbook_users', ['user_id']);

  // who shared a workbook with a new user, until an admin allows that user
  pgm.addColumn('users', {
    requested_by: { type: 'text', references: 'users', onDelete: 'SET NULL' },
  });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropColumn('users', ['requested_by']);
  pgm.dropTable('workbook_users');
}
