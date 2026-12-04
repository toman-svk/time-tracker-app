// API time trackera nad napodobeninou NocoDB: tvar odpovedí, aký čaká frontend.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createMock } = require('./mock-nocodb');

let mock, server, base;

before(async () => {
  mock = createMock();
  await new Promise((r) => mock.server.listen(0, r));
  process.env.NOCODB_URL = `http://127.0.0.1:${mock.server.address().port}`;
  process.env.NOCODB_TOKEN = 'test-token';
  process.env.NOCODB_BASE_ID = 'p_test';
  process.env.WEB_DIR = '/nonexistent';
  const store = require('../src/store');
  await store.init(() => {});
  const { app } = require('../src/index');
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => {
  server?.close();
  mock?.server.close();
});

const api = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

test('celý tok: klient → projekt → tagy → task → report → hodiny', async () => {
  assert.equal((await api('GET', '/health')).status, 200);
  assert.deepEqual(mock.tables.size, 7);

  const c = await api('POST', '/clients', { name: 'ACME' });
  assert.equal(c.status, 201);
  assert.equal(typeof c.body.id, 'string');
  assert.equal((await api('POST', '/clients', { name: 'ACME' })).status, 400, 'duplicitný klient');
  assert.equal((await api('POST', '/clients', { name: ' ' })).status, 400, 'prázdny názov');

  const p = await api('POST', '/projects', { name: 'Web', clientId: c.body.id });
  assert.equal(p.status, 201);
  assert.equal(p.body.clientId, c.body.id);

  const t1 = await api('POST', '/tags', { name: 'dev', projectId: p.body.id });
  const t2 = await api('POST', '/tags', { name: 'meeting', projectId: p.body.id });
  assert.equal(t1.body.project.name, 'Web');

  const task = await api('POST', '/tasks', { title: 'Login', projectId: p.body.id, description: 'x', tagIds: [t1.body.id, t2.body.id] });
  assert.equal(task.status, 201);
  assert.deepEqual(task.body.tags.map((t) => t.tag.name), ['dev', 'meeting']);
  assert.equal(task.body.project.name, 'Web');

  const upd = await api('PUT', `/tasks/${task.body.id}`, { title: 'Login 2', projectId: p.body.id, tagIds: [t2.body.id] });
  assert.equal(upd.body.title, 'Login 2');
  assert.deepEqual(upd.body.tags.map((t) => t.tagId), [t2.body.id]);

  const rep = await api('POST', '/reports', { projectId: p.body.id, month: 11, year: 2026, rate: '32.5' });
  assert.equal(rep.status, 201);
  assert.equal(rep.body.rate, 32.5);
  assert.equal((await api('POST', '/reports', { projectId: p.body.id, month: 11, year: 2026 })).status, 400, 'duplicitný report');

  const e = await api('POST', '/report-tasks', { reportId: rep.body.id, taskId: task.body.id, dayOfMonth: 3, hours: 2.5 });
  assert.equal(e.status, 201);
  assert.equal(e.body.task.title, 'Login 2');
  assert.equal((await api('POST', '/report-tasks', { reportId: rep.body.id, taskId: task.body.id, dayOfMonth: 3, hours: 1 })).status, 400);
  await api('POST', '/report-tasks', { reportId: rep.body.id, taskId: task.body.id, dayOfMonth: 4, hours: 1 });

  const full = await api('GET', `/reports/${rep.body.id}`);
  assert.equal(full.body.project.client.name, 'ACME');
  assert.equal(full.body.tasks.length, 2);
  assert.equal(full.body.tasks[0].task.tags[0].tag.name, 'meeting');
  assert.equal(full.body.tasks.reduce((s, t) => s + t.hours, 0), 3.5);

  const day = await api('GET', `/reports/${rep.body.id}/tasks/3`);
  assert.equal(day.body.length, 1);
  assert.equal(day.body[0].dayOfMonth, 3);

  assert.equal((await api('DELETE', `/report-tasks/${e.body.id}`)).status, 200);
  assert.equal((await api('GET', `/reports/${rep.body.id}`)).body.tasks.length, 1);

  const rep2 = await api('PUT', `/reports/${rep.body.id}`, { projectId: p.body.id, month: 12, year: 2026, rate: '' });
  assert.equal(rep2.body.month, 12);
  assert.equal(rep2.body.rate, null);

  const projects = await api('GET', '/projects');
  assert.equal(projects.body[0].client.name, 'ACME');
  assert.equal(projects.body[0].tags.length, 2);
  assert.equal(projects.body[0].tasks.length, 1);
  assert.deepEqual(projects.body[0].rates, []);

  const clients = await api('GET', '/clients');
  assert.equal(clients.body[0].projects[0].name, 'Web');
  assert.equal((await api('PUT', `/clients/${c.body.id}`, { name: 'ACME s.r.o.' })).body.name, 'ACME s.r.o.');

  assert.equal((await api('GET', '/clients/999')).status, 404);
  assert.equal((await api('GET', '/nope')).status, 404);
});
