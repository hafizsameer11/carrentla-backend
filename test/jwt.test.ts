import assert from 'node:assert/strict';
import test from 'node:test';

import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from '../src/lib/jwt';

test('access token round-trips the payload', () => {
  const token = signAccessToken({ sub: 'cust-1', role: 'CUSTOMER', email: 'a@b.com' });
  const decoded = verifyAccessToken(token);
  assert.equal(decoded.sub, 'cust-1');
  assert.equal(decoded.role, 'CUSTOMER');
  assert.equal(decoded.email, 'a@b.com');
});

test('refresh token round-trips the payload', () => {
  const token = signRefreshToken({ sub: 'admin-1', role: 'ADMIN', email: 'admin@b.com' });
  const decoded = verifyRefreshToken(token);
  assert.equal(decoded.role, 'ADMIN');
});

test('an access token is not valid as a refresh token', () => {
  const token = signAccessToken({ sub: 'cust-1', role: 'CUSTOMER', email: 'a@b.com' });
  assert.throws(() => verifyRefreshToken(token));
});
