# Ops Dashboard

React + TypeScript + Vite web app for coordinators and admins to manage missions, pilots, and live operations.

## What It Does

The ops dashboard is the primary browser-based control surface for the Uber for Pilot platform. It connects to the FastAPI backend and provides:

| Page | Route | Description |
|---|---|---|
| Login | `/login` | Auth.js-based login |
| Dashboard | `/` | KPI summary, recent missions, quick actions |
| Live Map | `/map` | Real-time pilot locations via WebSocket |
| Mission Board | `/missions` | Kanban/list view of all missions by status |
| New Mission | `/missions/new` | Create and brief a new mission |
| Mission Detail | `/missions/:id` | Full mission view: dispatch, travel estimate, weather check, hotel recs, incident log, audit trail |
| Pilots | `/pilots` | Pilot roster, verification status, cert expiry |
| Pilot Detail | `/pilots/:id` | Individual pilot profile and drone list |
| Compliance | `/compliance` | Expiring certifications and admin review queue |

## Stack

- **React 18** with TypeScript
- **Vite** for dev server and bundler
- **React Router v6** for client-side routing
- **Tailwind CSS** for styling
- **Axios / fetch** for API calls to the FastAPI backend

## Prerequisites

- Node.js 20+ or Bun 1.x
- pnpm (or npm/yarn)

## Running Locally

```bash
cd admin/ops-dashboard
pnpm install

# Configure the backend URL (see below)
cp .env.example .env.local   # if it exists, otherwise create manually

pnpm dev        # http://localhost:5173
```

### Configuration

Create a `.env.local` file (or set env vars) before running:

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000` | Base URL of the FastAPI backend |

Example:

```bash
VITE_API_URL=http://localhost:8000
```

The backend must be running and accessible at that URL. Use `make dev` from the repo root to start all services together.

## Building for Production

```bash
pnpm build     # outputs to dist/
pnpm preview   # serve the production build locally
```

## Docker

The ops dashboard is included in `docker-compose.yml` as the `dashboard` service. It builds from `admin/ops-dashboard/Dockerfile`, proxies the Vite build through nginx, and is exposed on port 3000.

```bash
# from repo root
docker build -t uber-for-pilot-dashboard:local ./admin/ops-dashboard
docker run -p 3000:80 uber-for-pilot-dashboard:local
```

## Linting

```bash
pnpm lint      # ESLint
```
