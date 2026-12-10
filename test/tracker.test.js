import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { filterApplications, normalizeApplication, readApplications, storageKey } from '../app.js';
import { createTrackerServer } from '../server.js';

const record = { company: '星河科技', role: 'Frontend Intern', date: '2028-02-29', status: 'interview' };

test('validates whitespace, status, and real calendar dates', () => {
  assert.deepEqual(normalizeApplication({ ...record, company: ' 星河科技 ' }), record);
  for (const bad of [{ company: '  ' }, { role: '' }, { date: '2027-02-29' }, { date: '2028-04-31' }, { status: 'unknown' }, { status: ['offer'] }]) {
    assert.throws(() => normalizeApplication({ ...record, ...bad }));
  }
});

test('searches company and role without case sensitivity, combining filters', () => {
  const older = { ...record, role: 'Backend', date: '2028-02-01', status: 'offer' };
  assert.deepEqual(filterApplications([older, record], ' 星河 ', ''), [record, older]);
  assert.deepEqual(filterApplications([older, record], 'frontend', 'interview'), [record]);
  assert.deepEqual(filterApplications([older, record], 'frontend', 'offer'), []);
});

test('loads versioned storage and rejects corrupt records without rewriting them', () => {
  const data = [{ id: '1', ...record }];
  assert.deepEqual(readApplications({ getItem: () => null }), []);
  assert.deepEqual(readApplications({ getItem: (key) => key === storageKey ? JSON.stringify(data) : null }), data);
  assert.throws(() => readApplications({ getItem: () => 'invalid JSON' }));
  assert.throws(() => readApplications({ getItem: () => JSON.stringify([...data, ...data]) }));
});

test('serves the app and its assets without exposing repository files', async (t) => {
  const server = createTrackerServer();
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;

  const home = await fetch(url);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /实习投递管理/);
  assert.match((await fetch(`${url}/styles.css`, { method: 'HEAD' })).headers.get('content-type'), /^text\/css/);
  assert.match((await fetch(`${url}/app.js`)).headers.get('content-type'), /^text\/javascript/);
  assert.equal((await fetch(`${url}/.devcontainer/devcontainer.json`)).status, 404);
  assert.equal((await fetch(url, { method: 'POST' })).status, 405);
});
