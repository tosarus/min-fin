import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryManager } from '../database/QueryManager';
import { BaseService } from './BaseService';
import { InTransaction } from './InTransaction';

const { getPool } = vi.hoisted(() => ({ getPool: vi.fn() }));

vi.mock('../database/db', () => ({
  createDb: vi.fn(),
  isFixedAdmin: vi.fn(),
  getPool,
}));

type FakeClient = {
  queries: string[];
  query: (cfg: unknown) => Promise<{ rows: never[] }>;
  release: ReturnType<typeof vi.fn>;
};

const makeClient = (): FakeClient => ({
  queries: [],
  query(cfg: unknown) {
    this.queries.push(typeof cfg === 'string' ? cfg : (cfg as { text: string }).text);
    return Promise.resolve({ rows: [] });
  },
  release: vi.fn(),
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class TestService extends BaseService {
  @InTransaction()
  async doWork(label: string, delay: number) {
    await this.getManager().query(`q1-${label}`);
    await sleep(delay);
    await this.getManager().query(`q2-${label}`);
    return label;
  }

  @InTransaction()
  async outer(label: string) {
    await this.getManager().query(`outer-${label}`);
    return await this.doWork(`${label}-nested`, 5);
  }

  @InTransaction()
  async boom() {
    await this.getManager().query('pre-boom');
    throw new Error('boom');
  }

  async plain() {
    await this.getManager().query('plain');
  }
}

describe('InTransaction', () => {
  let txClients: FakeClient[];
  let poolClient: FakeClient;
  let service: TestService;

  beforeEach(() => {
    txClients = [];
    poolClient = makeClient();
    getPool.mockReturnValue({
      query: (cfg: unknown) => poolClient.query(cfg),
      connect: async () => {
        const client = makeClient();
        txClients.push(client);
        return client;
      },
    });
    // one shared instance, like the typedi singletons in production
    service = new TestService(new QueryManager());
  });

  it('isolates concurrent transactions on a shared service instance', async () => {
    await Promise.all([service.doWork('A', 30), service.doWork('B', 0)]);

    expect(txClients).toHaveLength(2);
    const clientA = txClients.find((c) => c.queries.includes('q1-A'));
    const clientB = txClients.find((c) => c.queries.includes('q1-B'));
    expect(clientA).toBeDefined();
    expect(clientB).toBeDefined();
    expect(clientA).not.toBe(clientB);
    expect(clientA!.queries).toEqual(['BEGIN', 'q1-A', 'q2-A', 'COMMIT']);
    expect(clientB!.queries).toEqual(['BEGIN', 'q1-B', 'q2-B', 'COMMIT']);
  });

  it('routes non-transactional queries to the pool while a transaction is open', async () => {
    await Promise.all([service.doWork('A', 20), sleep(5).then(() => service.plain())]);

    expect(poolClient.queries).toEqual(['plain']);
    expect(txClients).toHaveLength(1);
    expect(txClients[0].queries).toEqual(['BEGIN', 'q1-A', 'q2-A', 'COMMIT']);
  });

  it('reuses the outer transaction for nested @InTransaction calls', async () => {
    await service.outer('X');

    expect(txClients).toHaveLength(1);
    expect(txClients[0].queries).toEqual(['BEGIN', 'outer-X', 'q1-X-nested', 'q2-X-nested', 'COMMIT']);
  });

  it('rolls back, releases the client, and rethrows on error', async () => {
    await expect(service.boom()).rejects.toThrow('boom');

    expect(txClients).toHaveLength(1);
    expect(txClients[0].queries).toEqual(['BEGIN', 'pre-boom', 'ROLLBACK']);
    expect(txClients[0].release).toHaveBeenCalledOnce();
  });

  it('releases the client after a successful transaction', async () => {
    await service.doWork('A', 0);

    expect(txClients[0].release).toHaveBeenCalledOnce();
  });
});
