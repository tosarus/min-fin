import http from 'http';
import { AddressInfo } from 'net';
import { Request } from 'express-jwt';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthConfig } from './config';
import { fetchAuthUser } from './tools';

describe('fetchAuthUser', () => {
  let server: http.Server;
  let config: AuthConfig;
  const request = { headers: { authorization: 'Bearer good' } } as Request;

  beforeEach(async () => {
    server = http.createServer((req, res) => {
      const found = req.url === '/userinfo' && req.headers.authorization === 'Bearer good';
      res.writeHead(found ? 200 : 401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(found ? { name: 'Me', picture: 'me.png' } : { error: 'Unauthorized' }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    config = { audience: '', domain: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` };
  });

  afterEach(() => new Promise((resolve) => server.close(resolve)));

  it('loads the user with the token of the request', async () => {
    await expect(fetchAuthUser(config, request)).resolves.toEqual({ name: 'Me', picture: 'me.png' });
  });

  it('passes on the status when the login service refuses the token', async () => {
    const wrong = { headers: { authorization: 'Bearer wrong' } } as Request;
    await expect(fetchAuthUser(config, wrong)).rejects.toMatchObject({ httpCode: 401 });
  });
});
