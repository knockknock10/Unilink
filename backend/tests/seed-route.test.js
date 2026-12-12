import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Post from '../models/Post.js';

test('the API does not expose database seeding', async (t) => {
  process.env.NODE_ENV = 'production';
  process.env.RUN_LOCAL = '';
  t.mock.method(mongoose, 'connect', async () => mongoose);
  const deletePosts = t.mock.method(Post, 'deleteMany', async () => {
    throw new Error('Database writes are forbidden in this test');
  });

  const { server, io } = await import('../server.js');
  t.after(() => new Promise((resolve) => io.close(resolve)));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;

  for (const path of ['/seed', '/api/seed']) {
    const response = await fetch(`${base}${path}`);
    await response.text();
    assert.equal(response.status, 404, path);
  }
  assert.equal(deletePosts.mock.callCount(), 0);

  const health = await fetch(`${base}/api`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'ok');
});
