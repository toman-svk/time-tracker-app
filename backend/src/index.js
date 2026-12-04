require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const store = require('./store');

const app = express();
const PORT = process.env.PORT || 3000;
// Zbuildený frontend (v Docker image ho sem kopíruje Dockerfile). Lokálne beží frontend cez `vite`.
const WEB_DIR = process.env.WEB_DIR || path.join(__dirname, '..', 'public');

// Middleware
app.use(cors());
app.use(express.json());

/** Obal pre async handler: chyby z NocoDB/validácie -> JSON odpoveď. */
const h = (fn) => async (req, res) => {
  try {
    const result = await fn(req, res);
    if (result === undefined) return; // handler už odpovedal sám
    if (result === null) return res.status(404).json({ error: 'Not found' });
    res.status(req.method === 'POST' ? 201 : 200).json(result);
  } catch (error) {
    const status = error instanceof store.HttpError ? error.status : 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ error: error.message });
  }
};

// Health check (/api/health kontroluje deploy/deploy.sh po nasadení)
const health = async (req, res) => {
  try {
    await store.ping();
    res.json({ status: 'OK', timestamp: new Date() });
  } catch (error) {
    res.status(503).json({ status: 'NOCODB_ERROR', error: error.message });
  }
};
app.get('/health', health);
app.get('/api/health', health);

// Klienti
app.get('/api/clients', h(() => store.listClients()));
app.get('/api/clients/:id', h((req) => store.getClient(req.params.id)));
app.post('/api/clients', h((req) => store.createClient(req.body)));
app.put('/api/clients/:id', h((req) => store.updateClient(req.params.id, req.body)));

// Projekty
app.get('/api/projects', h(() => store.listProjects()));
app.get('/api/projects/:id', h((req) => store.getProject(req.params.id)));
app.post('/api/projects', h((req) => store.createProject(req.body)));
app.put('/api/projects/:id', h((req) => store.updateProject(req.params.id, req.body)));

// Tasky
app.get('/api/tasks', h(() => store.listTasks()));
app.get('/api/tasks/:id', h((req) => store.getTask(req.params.id)));
app.post('/api/tasks', h((req) => store.createTask(req.body)));
app.put('/api/tasks/:id', h((req) => store.updateTask(req.params.id, req.body)));

// Reporty
app.get('/api/reports', h(() => store.listReports()));
app.get('/api/reports/:id', h((req) => store.getReport(req.params.id)));
app.post('/api/reports', h((req) => store.createReport(req.body)));
app.put('/api/reports/:id', h((req) => store.updateReport(req.params.id, req.body)));

// Hodiny v reporte
app.post('/api/report-tasks', h((req) => store.createEntry(req.body)));
app.delete('/api/report-tasks/:id', h((req) => store.deleteEntry(req.params.id)));
app.get('/api/reports/:reportId/tasks/:dayOfMonth', h((req) => store.entriesByDay(req.params.reportId, req.params.dayOfMonth)));

// Tagy
app.get('/api/tags', h(() => store.listTags()));
app.get('/api/tags/:id', h((req) => store.getTag(req.params.id)));
app.post('/api/tags', h((req) => store.createTag(req.body)));
app.put('/api/tags/:id', h((req) => store.updateTag(req.params.id, req.body)));

// Neznáma API cesta
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Frontend: statické súbory + SPA fallback na index.html (React Router)
if (fs.existsSync(path.join(WEB_DIR, 'index.html'))) {
  app.use(express.static(WEB_DIR, {
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(WEB_DIR, 'index.html'));
  });
}

// Error handling
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Štart: najprv tabuľky v NocoDB (NocoDB môže ešte štartovať -> opakuje 30× po 2 s)
async function start() {
  try {
    require('./nocodb').checkConfig();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  for (let attempt = 1; ; attempt++) {
    try {
      await store.init();
      break;
    } catch (error) {
      if (attempt >= 30) {
        console.error('NocoDB nedostupná, končím:', error.message);
        process.exit(1);
      }
      console.warn(`[nocodb] pokus ${attempt}: ${error.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  app.listen(PORT, () => {
    console.log(`✅ Time tracker beží na http://localhost:${PORT} (NocoDB base ${process.env.NOCODB_BASE_ID})`);
  });
}

if (require.main === module) start();

module.exports = { app, start };

// Graceful shutdown (SIGTERM posiela Docker pri reštarte kontajnera)
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(0));
}
