# Time Tracker App 🕐

A simple, self-hosted time tracking application to replace paid services like Toggle Track.

## Features (Planned)
- ⏱️ Track time on projects and tasks
- 🏷️ Organize tasks with tags
- 💰 Manage hourly rates per project
- 📊 Export tracked time to PDF
- 👥 Support for multiple clients and projects

## Tech Stack

### Backend
- **Node.js + Express.js** - REST API
- **PostgreSQL** (via Neon) - Database
- **Prisma ORM** - Database management

### Frontend
- **React + Vite** - Fast, modern UI
- **TBD** - Styling (TailwindCSS, etc.)

## Project Structure

```
/backend
├── src/
│   └── index.js          # Express server entry point
├── prisma/
│   └── schema.prisma     # Database schema
├── .env                  # Environment variables (git ignored)
├── .env.example          # Example env file
└── package.json

/frontend
├── src/
│   ├── components/       # React components
│   ├── App.jsx          # Main app component
│   └── main.jsx         # Entry point
├── vite.config.js       # Vite configuration
└── package.json
```

## Database Schema

### Models
- **Client** - Client information
- **Project** - Project (linked to Client)
- **Tag** - Tags (linked to Project)
- **Task** - Time tracking tasks (linked to Project)
- **TaskTag** - Many-to-many relationship (Task <-> Tag)
- **Rate** - Hourly rates with time periods (linked to Project)

## Setup & Running

### Backend Setup
```bash
cd backend

# Install dependencies (already done)
npm install

# Setup database (push schema to Neon)
npm run prisma:push

# Run development server
npm run dev

# Server will run on http://localhost:3000
```

### Frontend Setup
```bash
cd frontend

# Install dependencies (already done)
npm install

# Run development server
npm run dev

# Open browser to http://localhost:5173
```

### Environment Variables
Backend requires `.env` file with:
```
DATABASE_URL=postgresql://[credentials]@[host]/[database]
PORT=3000
NODE_ENV=development
```

## API Endpoints (Backend)

### Clients
- `GET /api/clients` - List all clients
- `POST /api/clients` - Create new client

### Projects
- `GET /api/projects` - List all projects
- `GET /api/projects/:id` - Get project details
- `POST /api/projects` - Create new project

### Tasks
- `GET /api/tasks` - List all tasks
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id/stop` - Stop tracking task

### Health
- `GET /health` - Server health check

## Next Steps
1. ✅ Backend skeleton with Prisma schema
2. ✅ Frontend Vite + React setup
3. Create frontend components (Dashboard, TaskForm, TaskList)
4. Implement PDF export
5. Add more API endpoints (complete CRUD for all models)
6. Add user authentication (optional)

## License
ISC

---

Made with ❤️ to replace Toggle Track 🚀
