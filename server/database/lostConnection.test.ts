import net from 'net';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Configuration } from '../config';
import { QueryManager } from './QueryManager';
import { createDb, getPool } from './db';

vi.mock('node-pg-migrate', () => ({ default: vi.fn() }));

// The smallest Postgres that pg can talk to: accepts any login and answers every query with one row
const message = (type: string, body: Buffer) => {
  const header = Buffer.alloc(5);
  header.write(type);
  header.writeInt32BE(body.length + 4, 1);
  return Buffer.concat([header, body]);
};
const text = (value: string) => Buffer.from(`${value}\0`);
const READY = message('Z', Buffer.from('I'));
const COLUMN = Buffer.concat([
  Buffer.from([0, 1]),
  text('db'),
  Buffer.alloc(6),
  Buffer.from([0, 0, 0, 25]),
  Buffer.alloc(8),
]);
const ANSWER = Buffer.concat([
  message('T', COLUMN),
  message('D', Buffer.concat([Buffer.from([0, 1, 0, 0, 0, 4]), Buffer.from('test')])),
  message('C', text('SELECT 1')),
  READY,
]);

let server: net.Server;
let sockets: net.Socket[];
let logged: string[];

beforeEach(async () => {
  sockets = [];
  logged = [];
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation((line) => logged.push(line));
  server = net.createServer((socket) => {
    sockets.push(socket);
    socket.on('error', () => {});
    socket.once('data', () => {
      socket.write(Buffer.concat([message('R', Buffer.alloc(4)), READY]));
      socket.on('data', (data) => data.toString('latin1', 0, 1) === 'Q' && socket.write(ANSWER));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as net.AddressInfo;
  await createDb({
    admins: [],
    migrations: { enabled: false },
    pg: { database: `postgres://user:password@127.0.0.1:${port}/test`, ssl: false },
  } as unknown as Configuration);
});

afterEach(async () => {
  await getPool().end();
  await new Promise((resolve) => server.close(resolve));
  vi.restoreAllMocks();
});

const dropConnection = async () => {
  sockets.at(-1)!.destroy();
  await vi.waitFor(() => expect(logged).toHaveLength(1));
  expect(logged[0]).toMatch(/^Database connection lost: /);
};

it('survives losing an idle connection and opens a new one', async () => {
  await dropConnection();
  await expect(getPool().query('select 1')).resolves.toMatchObject({ rows: [{ db: 'test' }] });
  expect(sockets).toHaveLength(2);
});

it('fails only the running transaction when its connection is lost', async () => {
  const save = new QueryManager().transaction(async (manager) => {
    await dropConnection();
    await manager.query('update accounts');
  });
  await expect(save).rejects.toThrow();
  await expect(getPool().query('select 1')).resolves.toMatchObject({ rows: [{ db: 'test' }] });
  expect(sockets).toHaveLength(2);
});
