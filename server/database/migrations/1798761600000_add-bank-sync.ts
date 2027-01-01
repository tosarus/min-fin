import { ColumnDefinitions, MigrationBuilder } from 'node-pg-migrate';

export const shorthands: ColumnDefinitions | undefined = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  // a sign-in at a bank
  pgm.createTable('bank_connections', {
    id: 'guid',
    workbook_id: { type: 'uuid', notNull: true, references: 'workbooks', onDelete: 'CASCADE' },
    plaid_item_id: { type: 'text', notNull: true, unique: true },
    access_token: { type: 'text', notNull: true }, // encrypted
    institution_id: { type: 'text', notNull: true },
    institution_name: { type: 'text', notNull: true },
    synced_at: 'timestamptz', // when the last sync started
    updated_at: 'timestamptz', // when Plaid last reached the bank
    error: 'text', // Plaid's code of the last error
  });
  pgm.createIndex('bank_connections', ['workbook_id']);

  // an account at the bank, the amounts and dates are empty if the bank doesn't tell
  pgm.createTable('bank_accounts', {
    id: 'guid',
    connection_id: { type: 'uuid', notNull: true, references: 'bank_connections', onDelete: 'CASCADE' },
    plaid_account_id: { type: 'text', notNull: true, unique: true },
    name: { type: 'text', notNull: true },
    mask: 'text', // the last digits
    account_id: { type: 'uuid', unique: true, references: 'accounts', onDelete: 'SET NULL' }, // empty if it isn't synced
    start_date: 'date', // what the bank posted earlier is ignored
    cursor: 'text', // how far it was read
    balance_cent: 'integer',
    credit_limit_cent: 'integer',
    statement_date: 'date',
    statement_balance_cent: 'integer',
    minimum_payment_cent: 'integer',
    payment_due_date: 'date',
  });
  pgm.createIndex('bank_accounts', ['connection_id']);

  // a transaction at the bank
  pgm.createTable('bank_transactions', {
    id: 'guid',
    workbook_id: { type: 'uuid', notNull: true, references: 'workbooks', onDelete: 'CASCADE' },
    account_id: { type: 'uuid', notNull: true, references: 'accounts', onDelete: 'CASCADE' },
    bank_account_id: { type: 'uuid', references: 'bank_accounts', onDelete: 'SET NULL' }, // empty if from an earlier connection
    plaid_transaction_id: { type: 'text', notNull: true },
    posted_date: { type: 'date', notNull: true },
    purchase_date: 'date',
    amount_cent: { type: 'integer', notNull: true }, // the sign as in Min Fin, not as at Plaid
    description: { type: 'text', notNull: true },
    merchant: 'text',
    pending: { type: 'boolean', notNull: true, default: false }, // at the bank, only counted
    skipped: { type: 'boolean', notNull: true, default: false },
    removed: { type: 'boolean', notNull: true, default: false }, // by the bank
  });
  pgm.addConstraint('bank_transactions', 'bank_transactions_account_plaid_key', {
    unique: ['account_id', 'plaid_transaction_id'],
  });
  pgm.createIndex('bank_transactions', ['workbook_id', 'account_id']);
  pgm.createIndex('bank_transactions', ['bank_account_id']);

  // which bank transactions belong to which transactions
  pgm.createTable('bank_links', {
    transaction_id: { type: 'uuid', primaryKey: true, references: 'transactions', onDelete: 'CASCADE' },
    bank_transaction_id: { type: 'uuid', primaryKey: true, references: 'bank_transactions', onDelete: 'CASCADE' },
  });
  pgm.createIndex('bank_links', ['bank_transaction_id']);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('bank_links');
  pgm.dropTable('bank_transactions');
  pgm.dropTable('bank_accounts');
  pgm.dropTable('bank_connections');
}
