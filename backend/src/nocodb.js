// Tenký klient pre NocoDB REST API v2 (rovnako ako v dochádzke).
// Token sa posiela iba zo servera, do prehliadača sa nikdy nedostane.

const config = () => ({
  url: (process.env.NOCODB_URL || 'http://nocodb:8080').replace(/\/+$/, ''),
  token: process.env.NOCODB_TOKEN,
  baseId: process.env.NOCODB_BASE_ID,
});

function checkConfig() {
  const cfg = config();
  const missing = [!cfg.token && 'NOCODB_TOKEN', !cfg.baseId && 'NOCODB_BASE_ID'].filter(Boolean);
  if (missing.length) throw new Error(`Chýbajú premenné prostredia: ${missing.join(', ')}`);
  return cfg;
}

async function noco(path, init = {}) {
  const cfg = config();
  const res = await fetch(`${cfg.url}${path}`, {
    ...init,
    headers: { 'xc-token': cfg.token, 'content-type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`NocoDB ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// ---- záznamy ----

/** Všetky riadky tabuľky (po stránkach, NocoDB vráti max. 1000 naraz). */
async function listAll(tableId, { where, sort } = {}) {
  const page = 1000;
  const out = [];
  for (let offset = 0; offset < 1_000_000; offset += page) {
    const q = new URLSearchParams({ limit: String(page), offset: String(offset) });
    if (where) q.set('where', where);
    if (sort) q.set('sort', sort);
    const data = await noco(`/api/v2/tables/${tableId}/records?${q}`);
    out.push(...data.list);
    if (data.list.length < page || data.pageInfo?.isLastPage) break;
  }
  return out;
}

async function insert(tableId, row) {
  return noco(`/api/v2/tables/${tableId}/records`, { method: 'POST', body: JSON.stringify(row) });
}

/** Viac riadkov naraz (po 100). Vráti [{Id}] v rovnakom poradí ako vstup. */
async function insertMany(tableId, rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += 100) {
    const res = await noco(`/api/v2/tables/${tableId}/records`, {
      method: 'POST',
      body: JSON.stringify(rows.slice(i, i + 100)),
    });
    out.push(...(Array.isArray(res) ? res : [res]));
  }
  return out;
}

async function update(tableId, Id, patch) {
  await noco(`/api/v2/tables/${tableId}/records`, { method: 'PATCH', body: JSON.stringify({ ...patch, Id }) });
}

async function remove(tableId, Id) {
  await noco(`/api/v2/tables/${tableId}/records`, { method: 'DELETE', body: JSON.stringify({ Id }) });
}

// ---- schéma ----

const text = (name) => ({ column_name: name, title: name, uidt: 'SingleLineText' });
const longText = (name) => ({ column_name: name, title: name, uidt: 'LongText' });
const number = (name) => ({ column_name: name, title: name, uidt: 'Number' });
const decimal = (name) => ({ column_name: name, title: name, uidt: 'Decimal', meta: { precision: 2 } });

// Väzby sú obyčajné číselné stĺpce *_id (ako worker_id/company_id v dochádzke).
const SCHEMA = {
  clients: [text('name'), text('created_at')],
  projects: [text('name'), number('client_id'), text('created_at')],
  tags: [text('name'), number('project_id'), text('created_at')],
  // tag_ids: Id tagov oddelené čiarkou, napr. "3,7"
  tasks: [text('title'), longText('description'), number('project_id'), text('tag_ids'), text('created_at')],
  rates: [number('project_id'), decimal('hourly_rate'), text('valid_from'), text('valid_until'), text('created_at')],
  reports: [number('project_id'), number('month'), number('year'), decimal('rate'), text('created_at')],
  // hodiny v reporte: jeden riadok = task v konkrétny deň mesiaca
  report_entries: [number('report_id'), number('task_id'), number('day_of_month'), decimal('hours'), text('created_at')],
};

/**
 * Nájde tabuľky v base podľa názvu, chýbajúce tabuľky a stĺpce vytvorí.
 * Vráti { clients: 'm_…', projects: 'm_…', … }. Dá sa volať opakovane.
 */
async function ensureSchema(log = console.log) {
  const { baseId } = checkConfig();
  const { list } = await noco(`/api/v2/meta/bases/${baseId}/tables`);
  const ids = {};
  for (const [name, columns] of Object.entries(SCHEMA)) {
    const existing = list.find((t) => t.title === name || t.table_name === name);
    if (!existing) {
      const created = await noco(`/api/v2/meta/bases/${baseId}/tables`, {
        method: 'POST',
        body: JSON.stringify({ table_name: name, title: name, columns }),
      });
      ids[name] = created.id;
      log(`[nocodb] tabuľka ${name} vytvorená (${created.id})`);
      continue;
    }
    ids[name] = existing.id;
    const meta = await noco(`/api/v2/meta/tables/${existing.id}`);
    const have = new Set(meta.columns.map((c) => c.title));
    for (const col of columns) {
      if (have.has(col.title)) continue;
      await noco(`/api/v2/meta/tables/${existing.id}/columns`, { method: 'POST', body: JSON.stringify(col) });
      log(`[nocodb] stĺpec ${name}.${col.title} doplnený`);
    }
  }
  return ids;
}

module.exports = { config, checkConfig, noco, listAll, insert, insertMany, update, remove, ensureSchema, SCHEMA };
