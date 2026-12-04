require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;
// Zbuildený frontend (v Docker image ho sem kopíruje Dockerfile). Lokálne beží frontend cez `vite`.
const WEB_DIR = process.env.WEB_DIR || path.join(__dirname, '..', 'public');

// Middleware
app.use(cors());
app.use(express.json());

// Health check (/api/health kontroluje deploy/deploy.sh po nasadení)
const health = async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'OK', timestamp: new Date() });
  } catch (error) {
    res.status(503).json({ status: 'DB_ERROR', error: error.message });
  }
};
app.get('/health', health);
app.get('/api/health', health);

// API Routes - Clients
app.get('/api/clients', async (req, res) => {
  try {
    const clients = await prisma.client.findMany({
      include: { projects: true },
    });
    res.json(clients);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/clients/:id', async (req, res) => {
  try {
    const client = await prisma.client.findUnique({
      where: { id: req.params.id },
      include: { projects: true },
    });
    if (!client) return res.status(404).json({ error: 'Client not found' });
    res.json(client);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/clients', async (req, res) => {
  try {
    const { name } = req.body;
    const client = await prisma.client.create({
      data: { name },
    });
    res.status(201).json(client);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/clients/:id', async (req, res) => {
  try {
    const { name } = req.body;
    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: { name },
      include: { projects: true },
    });
    res.json(client);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API Routes - Projects
app.get('/api/projects', async (req, res) => {
  try {
    const projects = await prisma.project.findMany({
      include: { client: true, tags: true, tasks: true, rates: true },
    });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      include: { client: true, tags: true, tasks: true, rates: true },
    });
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/projects', async (req, res) => {
  try {
    const { name, clientId } = req.body;
    const project = await prisma.project.create({
      data: { name, clientId },
    });
    res.status(201).json(project);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/projects/:id', async (req, res) => {
  try {
    const { name, clientId } = req.body;
    const project = await prisma.project.update({
      where: { id: req.params.id },
      data: { name, clientId },
      include: { client: true, tags: true, tasks: true, rates: true },
    });
    res.json(project);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API Routes - Tasks
app.get('/api/tasks', async (req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      include: { project: true, tags: { include: { tag: true } } },
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tasks/:id', async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: req.params.id },
      include: { project: true, tags: { include: { tag: true } } },
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json(task);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tasks', async (req, res) => {
  try {
    const { title, projectId, description, tagIds } = req.body;
    const task = await prisma.task.create({
      data: {
        title,
        projectId,
        description,
        tags: {
          create: tagIds?.map(tagId => ({ tagId })) || [],
        },
      },
      include: { tags: { include: { tag: true } }, project: true },
    });
    res.status(201).json(task);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/tasks/:id', async (req, res) => {
  try {
    const { title, projectId, description, tagIds } = req.body;

    // Delete existing tags
    await prisma.taskTag.deleteMany({
      where: { taskId: req.params.id },
    });

    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        title,
        projectId,
        description,
        tags: {
          create: tagIds?.map(tagId => ({ tagId })) || [],
        },
      },
      include: { tags: { include: { tag: true } }, project: true },
    });
    res.json(task);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API Routes - Reports
app.get('/api/reports', async (req, res) => {
  try {
    const reports = await prisma.report.findMany({
      include: {
        project: { include: { client: true } },
        tasks: {
          include: {
            task: {
              include: { tags: { include: { tag: true } } }
            }
          }
        }
      },
    });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/reports/:id', async (req, res) => {
  try {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      include: {
        project: { include: { client: true } },
        tasks: {
          include: {
            task: {
              include: { tags: { include: { tag: true } } }
            }
          }
        }
      },
    });
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/reports', async (req, res) => {
  try {
    const { projectId, month, year, rate } = req.body;
    const report = await prisma.report.create({
      data: {
        projectId,
        month,
        year,
        rate: rate ? parseFloat(rate) : null,
      },
      include: { project: true, tasks: { include: { task: true } } },
    });
    res.status(201).json(report);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/reports/:id', async (req, res) => {
  try {
    const { projectId, month, year, rate } = req.body;
    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: {
        projectId,
        month,
        year,
        rate: rate ? parseFloat(rate) : null,
      },
      include: { project: true, tasks: { include: { task: true } } },
    });
    res.json(report);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API Routes - Report Tasks
app.post('/api/report-tasks', async (req, res) => {
  try {
    const { reportId, taskId, dayOfMonth, hours } = req.body;
    const reportTask = await prisma.reportTask.create({
      data: { reportId, taskId, dayOfMonth, hours },
      include: { task: true },
    });
    res.status(201).json(reportTask);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/reports/:reportId/tasks/:dayOfMonth', async (req, res) => {
  try {
    const tasks = await prisma.reportTask.findMany({
      where: {
        reportId: req.params.reportId,
        dayOfMonth: parseInt(req.params.dayOfMonth),
      },
      include: { task: true },
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/report-tasks/:id', async (req, res) => {
  try {
    const reportTask = await prisma.reportTask.delete({
      where: { id: req.params.id },
    });
    res.json(reportTask);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API Routes - Tags
app.get('/api/tags', async (req, res) => {
  try {
    const tags = await prisma.tag.findMany({
      include: { project: true },
    });
    res.json(tags);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tags/:id', async (req, res) => {
  try {
    const tag = await prisma.tag.findUnique({
      where: { id: req.params.id },
      include: { project: true },
    });
    if (!tag) return res.status(404).json({ error: 'Tag not found' });
    res.json(tag);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tags', async (req, res) => {
  try {
    const { name, projectId } = req.body;
    const tag = await prisma.tag.create({
      data: { name, projectId },
      include: { project: true },
    });
    res.status(201).json(tag);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/tags/:id', async (req, res) => {
  try {
    const { name, projectId } = req.body;
    const tag = await prisma.tag.update({
      where: { id: req.params.id },
      data: { name, projectId },
      include: { project: true },
    });
    res.json(tag);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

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

// Server startup
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});

// Graceful shutdown (SIGTERM posiela Docker pri reštarte kontajnera)
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
