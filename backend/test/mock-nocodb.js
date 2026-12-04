// Napodobenina NocoDB REST API v2 v pamäti — len to, čo používa src/nocodb.js.
const http = require('http');

function createMock() {
  const tables = new Map(); // id -> { id, title, columns: [title], rows: [], nextId }
  let tableSeq = 0;

  const match = (row, where) => {
    if (!where) return true;
    return where.split('~and').every((cond) => {
      const m = cond.match(/^\((\w+),eq,(.*)\)$/);
      if (!m) throw new Error(`mock: nepodporovaný where ${cond}`);
      return String(row[m[1]] ?? '') === m[2];
    });
  };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : null;
    const url = new URL(req.url, 'http://x');
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (req.headers['xc-token'] !== 'test-token') return send(401, { msg: 'bad token' });
    let m;
    if ((m = url.pathname.match(/^\/api\/v2\/meta\/bases\/([^/]+)\/tables$/))) {
      if (req.method === 'GET') return send(200, { list: [...tables.values()].map((t) => ({ id: t.id, title: t.title, table_name: t.title })) });
      const id = `m_${++tableSeq}`;
      tables.set(id, { id, title: body.title, columns: body.columns.map((c) => c.title), rows: [], nextId: 1 });
      return send(200, { id });
    }
    if ((m = url.pathname.match(/^\/api\/v2\/meta\/tables\/([^/]+)(\/columns)?$/))) {
      const t = tables.get(m[1]);
      if (m[2]) { t.columns.push(body.title); return send(200, {}); }
      return send(200, { columns: ['Id', ...t.columns].map((title) => ({ title })) });
    }
    if ((m = url.pathname.match(/^\/api\/v2\/tables\/([^/]+)\/records$/))) {
      const t = tables.get(m[1]);
      if (!t) return send(404, { msg: 'table' });
      if (req.method === 'GET') {
        const limit = Number(url.searchParams.get('limit') || 25);
        const offset = Number(url.searchParams.get('offset') || 0);
        const rows = t.rows.filter((r) => match(r, url.searchParams.get('where')));
        const list = rows.slice(offset, offset + limit);
        return send(200, { list, pageInfo: { isLastPage: offset + limit >= rows.length } });
      }
      if (req.method === 'POST') {
        const add = (r) => {
          const row = { Id: t.nextId++ };
          for (const c of t.columns) row[c] = r[c] ?? null;
          t.rows.push(row);
          return { Id: row.Id };
        };
        return send(200, Array.isArray(body) ? body.map(add) : add(body));
      }
      if (req.method === 'PATCH') {
        const row = t.rows.find((r) => r.Id === body.Id);
        if (!row) return send(404, {});
        for (const [k, v] of Object.entries(body)) if (k !== 'Id') row[k] = v;
        return send(200, { Id: row.Id });
      }
      if (req.method === 'DELETE') {
        t.rows = t.rows.filter((r) => r.Id !== body.Id);
        return send(200, { Id: body.Id });
      }
    }
    send(404, { msg: `mock: ${req.method} ${url.pathname}` });
  });

  return { server, tables };
}

module.exports = { createMock };
