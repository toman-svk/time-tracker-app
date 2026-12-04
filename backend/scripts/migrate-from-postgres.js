// Jednorazový prenos dát zo starej Postgres DB (Prisma, databáza `timetracker`) do NocoDB base.
//
//   OLD_DATABASE_URL=postgresql://… NOCODB_URL=http://nocodb:8080 NOCODB_TOKEN=… NOCODB_BASE_ID=p… \
//     node scripts/migrate-from-postgres.js
//
// Tabuľky v NocoDB vytvorí, ak chýbajú. Ak už v NocoDB nejakí klienti sú, skončí bez zmeny
// (aby sa dáta neprenášali dvakrát). Postgres len číta, nič v ňom nemení.

const { Client: PgClient } = require('pg');
const db = require('../src/nocodb');

const iso = (d) => (d ? new Date(d).toISOString() : null);

async function main() {
  const pgUrl = process.env.OLD_DATABASE_URL || process.env.DATABASE_URL;
  if (!pgUrl) throw new Error('Nastav OLD_DATABASE_URL (stará Postgres DB timetracker).');
  db.checkConfig();

  const T = await db.ensureSchema();
  const existing = await db.listAll(T.clients);
  if (existing.length) {
    throw new Error(`V NocoDB už je ${existing.length} klientov — prenos sa nespustí druhýkrát.`);
  }

  const pg = new PgClient({ connectionString: pgUrl });
  await pg.connect();
  const q = async (sql) => (await pg.query(sql)).rows;

  const clients = await q('SELECT * FROM "Client" ORDER BY "createdAt", id');
  const projects = await q('SELECT * FROM "Project" ORDER BY "createdAt", id');
  const tags = await q('SELECT * FROM "Tag" ORDER BY "createdAt", id');
  const tasks = await q('SELECT * FROM "Task" ORDER BY "createdAt", id');
  const taskTags = await q('SELECT * FROM "TaskTag"');
  const rates = await q('SELECT * FROM "Rate" ORDER BY "createdAt", id');
  const reports = await q('SELECT * FROM "Report" ORDER BY year, month, "createdAt", id');
  const entries = await q('SELECT * FROM "ReportTask" ORDER BY "reportId", "dayOfMonth", "createdAt", id');
  await pg.end();

  console.log(
    `Postgres: ${clients.length} klientov, ${projects.length} projektov, ${tags.length} tagov, ` +
      `${tasks.length} taskov, ${rates.length} sadzieb, ${reports.length} reportov, ${entries.length} záznamov hodín`
  );

  // staré cuid -> nové Id v NocoDB
  const map = { client: new Map(), project: new Map(), tag: new Map(), task: new Map(), report: new Map() };
  const need = (kind, oldId) => {
    const id = map[kind].get(oldId);
    if (id === undefined) throw new Error(`Chýba ${kind} ${oldId} (porušená väzba v starej DB)`);
    return id;
  };
  async function copy(table, kind, rows, toRow) {
    const ids = await db.insertMany(T[table], rows.map(toRow));
    if (ids.length !== rows.length) throw new Error(`${table}: NocoDB vrátila ${ids.length} Id pre ${rows.length} riadkov`);
    if (kind) rows.forEach((r, i) => map[kind].set(r.id, ids[i].Id));
    console.log(`  ${table}: ${rows.length}`);
  }

  await copy('clients', 'client', clients, (c) => ({ name: c.name, created_at: iso(c.createdAt) }));
  await copy('projects', 'project', projects, (p) => ({
    name: p.name,
    client_id: need('client', p.clientId),
    created_at: iso(p.createdAt),
  }));
  await copy('tags', 'tag', tags, (t) => ({
    name: t.name,
    project_id: need('project', t.projectId),
    created_at: iso(t.createdAt),
  }));
  const tagsByTask = new Map();
  for (const tt of taskTags) {
    if (!tagsByTask.has(tt.taskId)) tagsByTask.set(tt.taskId, []);
    tagsByTask.get(tt.taskId).push(need('tag', tt.tagId));
  }
  await copy('tasks', 'task', tasks, (t) => ({
    title: t.title,
    description: t.description ?? null,
    project_id: need('project', t.projectId),
    tag_ids: (tagsByTask.get(t.id) || []).join(','),
    created_at: iso(t.createdAt),
  }));
  await copy('rates', null, rates, (r) => ({
    project_id: need('project', r.projectId),
    hourly_rate: r.hourlyRate,
    valid_from: iso(r.validFrom),
    valid_until: iso(r.validUntil),
    created_at: iso(r.createdAt),
  }));
  await copy('reports', 'report', reports, (r) => ({
    project_id: need('project', r.projectId),
    month: r.month,
    year: r.year,
    rate: r.rate ?? null,
    created_at: iso(r.createdAt),
  }));
  await copy('report_entries', null, entries, (e) => ({
    report_id: need('report', e.reportId),
    task_id: need('task', e.taskId),
    day_of_month: e.dayOfMonth,
    hours: e.hours,
    created_at: iso(e.createdAt),
  }));

  // kontrola: počty a súčet hodín sedia
  const check = await Promise.all(
    ['clients', 'projects', 'tags', 'tasks', 'rates', 'reports', 'report_entries'].map((t) => db.listAll(T[t]))
  );
  const expected = [clients, projects, tags, tasks, rates, reports, entries].map((r) => r.length);
  const got = check.map((r) => r.length);
  const sumOld = entries.reduce((s, e) => s + Number(e.hours), 0);
  const sumNew = check[6].reduce((s, e) => s + Number(e.hours), 0);
  console.log(`Kontrola počtov: Postgres ${expected.join('/')}  NocoDB ${got.join('/')}`);
  console.log(`Kontrola hodín:  Postgres ${sumOld}  NocoDB ${sumNew}`);
  if (expected.join() !== got.join() || Math.abs(sumOld - sumNew) > 1e-6) {
    throw new Error('Počty alebo hodiny nesedia — skontroluj NocoDB, tabuľky v base sa dajú zmazať a prenos zopakovať.');
  }
  console.log('Prenos hotový.');
}

main().catch((error) => {
  console.error('CHYBA:', error.message);
  process.exit(1);
});
