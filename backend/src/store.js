// Dáta time trackera v NocoDB. Funkcie vracajú objekty v rovnakom tvare, aký frontend dostával
// z Prismy (id ako string, camelCase, vnorené client/project/tags/tasks).

const db = require('./nocodb');

const T = {}; // názov tabuľky -> ID tabuľky v NocoDB (naplní init)

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function init(log) {
  Object.assign(T, await db.ensureSchema(log));
}

// ---- pomocné ----

const now = () => new Date().toISOString();
const sid = (v) => (v === null || v === undefined || v === '' ? null : String(v));
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Id z URL alebo z tela požiadavky ("12" alebo 12) -> 12, inak null. */
function toId(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function requireId(v, what) {
  const id = toId(v);
  if (id === null) throw new HttpError(400, `Chýba alebo je neplatné ${what}`);
  return id;
}

function requireText(v, what) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) throw new HttpError(400, `Chýba ${what}`);
  return s;
}

function requireInt(v, what, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `Neplatné ${what}`);
  return n;
}

const parseIds = (s) =>
  String(s || '')
    .split(',')
    .map((x) => toId(x.trim()))
    .filter((x) => x !== null);

const byId = (rows) => new Map(rows.map((r) => [r.Id, r]));
const groupBy = (rows, key) => {
  const m = new Map();
  for (const r of rows) {
    const k = r[key];
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
};

const all = (table, opts) => db.listAll(T[table], { sort: 'Id', ...opts });
async function one(table, id) {
  if (id === null) return null;
  const rows = await db.listAll(T[table], { where: `(Id,eq,${id})` });
  return rows[0] || null;
}

// ---- mapovanie riadkov NocoDB -> tvar pre frontend ----

const mapClient = (r) => ({ id: sid(r.Id), name: r.name || '', createdAt: r.created_at || null });
const mapProject = (r) => ({
  id: sid(r.Id),
  name: r.name || '',
  clientId: sid(r.client_id),
  createdAt: r.created_at || null,
});
const mapTag = (r) => ({ id: sid(r.Id), name: r.name || '', projectId: sid(r.project_id), createdAt: r.created_at || null });
const mapRate = (r) => ({
  id: sid(r.Id),
  projectId: sid(r.project_id),
  hourlyRate: num(r.hourly_rate),
  validFrom: r.valid_from || null,
  validUntil: r.valid_until || null,
});
const mapReport = (r) => ({
  id: sid(r.Id),
  projectId: sid(r.project_id),
  month: num(r.month),
  year: num(r.year),
  rate: num(r.rate),
  createdAt: r.created_at || null,
});
const mapEntry = (r) => ({
  id: sid(r.Id),
  reportId: sid(r.report_id),
  taskId: sid(r.task_id),
  dayOfMonth: num(r.day_of_month),
  hours: num(r.hours),
  createdAt: r.created_at || null,
});

/** Task s tagmi v tvare Prismy: tags: [{ taskId, tagId, tag }] */
function mapTask(r, tagsById) {
  const id = sid(r.Id);
  return {
    id,
    title: r.title || '',
    description: r.description || null,
    projectId: sid(r.project_id),
    createdAt: r.created_at || null,
    tags: parseIds(r.tag_ids)
      .filter((tagId) => tagsById.has(tagId))
      .map((tagId) => ({ taskId: id, tagId: sid(tagId), tag: mapTag(tagsById.get(tagId)) })),
  };
}

// ---- klienti ----

async function clientsWithProjects(filter) {
  const [clients, projects] = await Promise.all([all('clients', filter), all('projects')]);
  const byClient = groupBy(projects, 'client_id');
  return clients.map((c) => ({ ...mapClient(c), projects: (byClient.get(c.Id) || []).map(mapProject) }));
}

const listClients = () => clientsWithProjects();

async function getClient(rawId) {
  const id = toId(rawId);
  if (id === null) return null;
  const [client] = await clientsWithProjects({ where: `(Id,eq,${id})` });
  return client || null;
}

async function assertClientNameFree(name, exceptId = null) {
  const clients = await all('clients');
  if (clients.some((c) => c.name === name && c.Id !== exceptId)) {
    throw new HttpError(400, `Klient s názvom „${name}“ už existuje`);
  }
}

async function createClient({ name }) {
  name = requireText(name, 'názov klienta');
  await assertClientNameFree(name);
  const { Id } = await db.insert(T.clients, { name, created_at: now() });
  return mapClient(await one('clients', Id));
}

async function updateClient(rawId, { name }) {
  const id = requireId(rawId, 'id klienta');
  if (!(await one('clients', id))) throw new HttpError(404, 'Client not found');
  if (name !== undefined) {
    name = requireText(name, 'názov klienta');
    await assertClientNameFree(name, id);
    await db.update(T.clients, id, { name });
  }
  return getClient(id);
}

// ---- projekty ----

async function projectsFull(filter) {
  const [projects, clients, tags, tasks, rates] = await Promise.all([
    all('projects', filter),
    all('clients'),
    all('tags'),
    all('tasks'),
    all('rates'),
  ]);
  const clientsById = byId(clients);
  const tagsById = byId(tags);
  const tagsByProject = groupBy(tags, 'project_id');
  const tasksByProject = groupBy(tasks, 'project_id');
  const ratesByProject = groupBy(rates, 'project_id');
  return projects.map((p) => {
    const client = clientsById.get(p.client_id);
    return {
      ...mapProject(p),
      client: client ? mapClient(client) : null,
      tags: (tagsByProject.get(p.Id) || []).map(mapTag),
      tasks: (tasksByProject.get(p.Id) || []).map((t) => mapTask(t, tagsById)),
      rates: (ratesByProject.get(p.Id) || []).map(mapRate),
    };
  });
}

const listProjects = () => projectsFull();

async function getProject(rawId) {
  const id = toId(rawId);
  if (id === null) return null;
  const [project] = await projectsFull({ where: `(Id,eq,${id})` });
  return project || null;
}

async function checkProject(name, clientId, exceptId = null) {
  if (!(await one('clients', clientId))) throw new HttpError(400, 'Klient neexistuje');
  const projects = await all('projects', { where: `(client_id,eq,${clientId})` });
  if (projects.some((p) => p.name === name && p.Id !== exceptId)) {
    throw new HttpError(400, `Projekt „${name}“ už u tohto klienta existuje`);
  }
}

async function createProject({ name, clientId }) {
  name = requireText(name, 'názov projektu');
  const client_id = requireId(clientId, 'id klienta');
  await checkProject(name, client_id);
  const { Id } = await db.insert(T.projects, { name, client_id, created_at: now() });
  return mapProject(await one('projects', Id));
}

async function updateProject(rawId, { name, clientId }) {
  const id = requireId(rawId, 'id projektu');
  const current = await one('projects', id);
  if (!current) throw new HttpError(404, 'Project not found');
  const nextName = name !== undefined ? requireText(name, 'názov projektu') : current.name;
  const nextClient = clientId !== undefined ? requireId(clientId, 'id klienta') : current.client_id;
  await checkProject(nextName, nextClient, id);
  await db.update(T.projects, id, { name: nextName, client_id: nextClient });
  return getProject(id);
}

// ---- tagy ----

async function tagsWithProject(filter) {
  const [tags, projects] = await Promise.all([all('tags', filter), all('projects')]);
  const projectsById = byId(projects);
  return tags.map((t) => {
    const p = projectsById.get(t.project_id);
    return { ...mapTag(t), project: p ? mapProject(p) : null };
  });
}

const listTags = () => tagsWithProject();

async function getTag(rawId) {
  const id = toId(rawId);
  if (id === null) return null;
  const [tag] = await tagsWithProject({ where: `(Id,eq,${id})` });
  return tag || null;
}

async function checkTag(name, projectId, exceptId = null) {
  if (!(await one('projects', projectId))) throw new HttpError(400, 'Projekt neexistuje');
  const tags = await all('tags', { where: `(project_id,eq,${projectId})` });
  if (tags.some((t) => t.name === name && t.Id !== exceptId)) {
    throw new HttpError(400, `Tag „${name}“ už v tomto projekte existuje`);
  }
}

async function createTag({ name, projectId }) {
  name = requireText(name, 'názov tagu');
  const project_id = requireId(projectId, 'id projektu');
  await checkTag(name, project_id);
  const { Id } = await db.insert(T.tags, { name, project_id, created_at: now() });
  return getTag(Id);
}

async function updateTag(rawId, { name, projectId }) {
  const id = requireId(rawId, 'id tagu');
  const current = await one('tags', id);
  if (!current) throw new HttpError(404, 'Tag not found');
  const nextName = name !== undefined ? requireText(name, 'názov tagu') : current.name;
  const nextProject = projectId !== undefined ? requireId(projectId, 'id projektu') : current.project_id;
  await checkTag(nextName, nextProject, id);
  await db.update(T.tags, id, { name: nextName, project_id: nextProject });
  return getTag(id);
}

// ---- tasky ----

async function tasksFull(filter) {
  const [tasks, projects, tags] = await Promise.all([all('tasks', filter), all('projects'), all('tags')]);
  const projectsById = byId(projects);
  const tagsById = byId(tags);
  return tasks.map((t) => {
    const p = projectsById.get(t.project_id);
    return { ...mapTask(t, tagsById), project: p ? mapProject(p) : null };
  });
}

const listTasks = () => tasksFull();

async function getTask(rawId) {
  const id = toId(rawId);
  if (id === null) return null;
  const [task] = await tasksFull({ where: `(Id,eq,${id})` });
  return task || null;
}

async function taskFields({ title, projectId, description, tagIds }, current = null) {
  const out = {};
  if (title !== undefined || !current) out.title = requireText(title, 'názov tasku');
  if (projectId !== undefined || !current) {
    out.project_id = requireId(projectId, 'id projektu');
    if (!(await one('projects', out.project_id))) throw new HttpError(400, 'Projekt neexistuje');
  }
  if (description !== undefined) out.description = description ? String(description) : null;
  if (tagIds !== undefined || !current) {
    const ids = (Array.isArray(tagIds) ? tagIds : []).map(toId).filter((x) => x !== null);
    const existing = byId(await all('tags'));
    const missing = ids.filter((x) => !existing.has(x));
    if (missing.length) throw new HttpError(400, `Neexistujúce tagy: ${missing.join(', ')}`);
    out.tag_ids = [...new Set(ids)].join(',');
  }
  return out;
}

async function createTask(body) {
  const fields = await taskFields(body);
  const { Id } = await db.insert(T.tasks, { description: null, ...fields, created_at: now() });
  return getTask(Id);
}

async function updateTask(rawId, body) {
  const id = requireId(rawId, 'id tasku');
  const current = await one('tasks', id);
  if (!current) throw new HttpError(404, 'Task not found');
  // PUT z frontendu posiela tagIds vždy; ak chýbajú, tagy sa zmažú (rovnako ako predtým s Prismou)
  const fields = await taskFields({ ...body, tagIds: body.tagIds ?? [] }, current);
  await db.update(T.tasks, id, fields);
  return getTask(id);
}

// ---- reporty a hodiny ----

async function reportsFull(filter) {
  const [reports, projects, clients, tasks, tags] = await Promise.all([
    all('reports', filter),
    all('projects'),
    all('clients'),
    all('tasks'),
    all('tags'),
  ]);
  let entries;
  if (reports.length === 1) {
    entries = await all('report_entries', { where: `(report_id,eq,${reports[0].Id})` });
  } else {
    entries = reports.length ? await all('report_entries') : [];
  }
  const projectsById = byId(projects);
  const clientsById = byId(clients);
  const tasksById = byId(tasks);
  const tagsById = byId(tags);
  const entriesByReport = groupBy(entries, 'report_id');
  return reports.map((r) => {
    const p = projectsById.get(r.project_id);
    const c = p && clientsById.get(p.client_id);
    return {
      ...mapReport(r),
      project: p ? { ...mapProject(p), client: c ? mapClient(c) : null } : null,
      tasks: (entriesByReport.get(r.Id) || [])
        .filter((e) => tasksById.has(e.task_id))
        .map((e) => ({ ...mapEntry(e), task: mapTask(tasksById.get(e.task_id), tagsById) })),
    };
  });
}

const listReports = () => reportsFull();

async function getReport(rawId) {
  const id = toId(rawId);
  if (id === null) return null;
  const [report] = await reportsFull({ where: `(Id,eq,${id})` });
  return report || null;
}

const parseRate = (rate) => (rate ? parseFloat(rate) : null);

async function checkReport(project_id, month, year, exceptId = null) {
  if (!(await one('projects', project_id))) throw new HttpError(400, 'Projekt neexistuje');
  const same = await all('reports', { where: `(project_id,eq,${project_id})~and(month,eq,${month})~and(year,eq,${year})` });
  if (same.some((r) => r.Id !== exceptId)) throw new HttpError(400, 'Report pre tento projekt a mesiac už existuje');
}

async function createReport({ projectId, month, year, rate }) {
  const project_id = requireId(projectId, 'id projektu');
  month = requireInt(month, 'mesiac', 1, 12);
  year = requireInt(year, 'rok', 2000, 2100);
  await checkReport(project_id, month, year);
  const { Id } = await db.insert(T.reports, { project_id, month, year, rate: parseRate(rate), created_at: now() });
  return getReport(Id);
}

async function updateReport(rawId, { projectId, month, year, rate }) {
  const id = requireId(rawId, 'id reportu');
  const current = await one('reports', id);
  if (!current) throw new HttpError(404, 'Report not found');
  const project_id = projectId !== undefined ? requireId(projectId, 'id projektu') : current.project_id;
  const m = month !== undefined ? requireInt(month, 'mesiac', 1, 12) : current.month;
  const y = year !== undefined ? requireInt(year, 'rok', 2000, 2100) : current.year;
  await checkReport(project_id, m, y, id);
  await db.update(T.reports, id, { project_id, month: m, year: y, rate: parseRate(rate) });
  return getReport(id);
}

async function entryWithTask(entryRow) {
  const [task, tags] = await Promise.all([one('tasks', entryRow.task_id), all('tags')]);
  return { ...mapEntry(entryRow), task: task ? mapTask(task, byId(tags)) : null };
}

async function createEntry({ reportId, taskId, dayOfMonth, hours }) {
  const report_id = requireId(reportId, 'id reportu');
  const task_id = requireId(taskId, 'id tasku');
  const day_of_month = requireInt(dayOfMonth, 'deň', 1, 31);
  const h = Number(hours);
  if (!Number.isFinite(h) || h <= 0 || h > 24) throw new HttpError(400, 'Neplatný počet hodín');
  if (!(await one('reports', report_id))) throw new HttpError(400, 'Report neexistuje');
  if (!(await one('tasks', task_id))) throw new HttpError(400, 'Task neexistuje');
  const dup = await all('report_entries', {
    where: `(report_id,eq,${report_id})~and(task_id,eq,${task_id})~and(day_of_month,eq,${day_of_month})`,
  });
  if (dup.length) throw new HttpError(400, 'Tento task už má v tento deň zapísané hodiny');
  const { Id } = await db.insert(T.report_entries, { report_id, task_id, day_of_month, hours: h, created_at: now() });
  return entryWithTask(await one('report_entries', Id));
}

async function deleteEntry(rawId) {
  const id = requireId(rawId, 'id záznamu');
  const row = await one('report_entries', id);
  if (!row) throw new HttpError(404, 'Záznam neexistuje');
  await db.remove(T.report_entries, id);
  return mapEntry(row);
}

async function entriesByDay(rawReportId, rawDay) {
  const reportId = toId(rawReportId);
  const day = Number.parseInt(rawDay, 10);
  if (reportId === null || !Number.isInteger(day)) return [];
  const [entries, tasks, tags] = await Promise.all([
    all('report_entries', { where: `(report_id,eq,${reportId})~and(day_of_month,eq,${day})` }),
    all('tasks'),
    all('tags'),
  ]);
  const tasksById = byId(tasks);
  const tagsById = byId(tags);
  return entries.map((e) => ({
    ...mapEntry(e),
    task: tasksById.has(e.task_id) ? mapTask(tasksById.get(e.task_id), tagsById) : null,
  }));
}

async function ping() {
  await db.noco(`/api/v2/tables/${T.clients}/records?limit=1`);
}

module.exports = {
  HttpError,
  init,
  tables: T,
  ping,
  listClients,
  getClient,
  createClient,
  updateClient,
  listProjects,
  getProject,
  createProject,
  updateProject,
  listTags,
  getTag,
  createTag,
  updateTag,
  listTasks,
  getTask,
  createTask,
  updateTask,
  listReports,
  getReport,
  createReport,
  updateReport,
  createEntry,
  deleteEntry,
  entriesByDay,
};
