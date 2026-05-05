# Uber for Pilot — Drone Pilot Dispatch Platform

A B2B dispatch coordination platform that connects operations coordinators with certified drone pilots. Coordinators create missions, the system matches and dispatches the nearest qualified pilot, and pilots execute in the field via the mobile app.

## Repository Structure

```
uber_for_pilot/
├── src/app/                  # Next.js 15 coordinator web app (port 3000)
├── backend/                  # FastAPI backend API (port 8000)
├── admin/ops-dashboard/      # React + Vite ops dashboard (port 5173 dev / 3000 Docker)
├── mobile/pilot-app/         # React Native Expo pilot mobile app
├── .github/workflows/        # CI (lint, test, build) and CD (GHCR push, deploy)
├── docker-compose.yml        # Full local stack
└── Makefile                  # Dev convenience commands
```

## Services

| Service | Stack | Default Port |
|---|---|---|
| Coordinator App | Next.js 15, Prisma, Auth.js | 3000 |
| Backend API | FastAPI, PostgreSQL, Redis, Alembic | 8000 |
| Ops Dashboard | React, Vite, TypeScript | 5173 (dev) / 3000 (Docker) |
| Pilot App | React Native, Expo | — (mobile) |
| PostgreSQL | postgres:16-alpine | 5432 |
| Redis | redis:7-alpine | 6379 |
| MinIO (S3) | minio/minio | 9000 / 9001 (console) |

## Quickstart — Full Stack (Docker Compose)

**Prerequisites:** Docker 24+, Docker Compose v2

```bash
cp .env.example .env          # fill in secrets (see Environment Variables below)
cp backend/.env.example backend/.env

make dev                      # builds and starts all services with hot reload
```

Services come up at:
- Backend API: http://localhost:8000
- API docs (Swagger): http://localhost:8000/docs
- Ops Dashboard: http://localhost:3000
- MinIO console: http://localhost:9001  (minioadmin / minioadmin)

Apply DB migrations after first boot:

```bash
make migrate
```

## Running Each Service Individually

### Backend API

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # fill in values
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

See [backend/README.md](backend/README.md) for full setup, env vars, and API reference.

### Coordinator App (Next.js)

```bash
cp .env.example .env   # fill in DATABASE_URL, NEXTAUTH_SECRET, etc.
pnpm install
pnpm db:migrate        # run Prisma migrations
pnpm dev               # http://localhost:3000
```

### Ops Dashboard

```bash
cd admin/ops-dashboard
pnpm install
pnpm dev               # http://localhost:5173
```

See [admin/ops-dashboard/README.md](admin/ops-dashboard/README.md) for configuration details.

### Pilot Mobile App

```bash
cd mobile/pilot-app
pnpm install
pnpm start             # Expo dev server
```

See [mobile/pilot-app/README.md](mobile/pilot-app/README.md) for full setup.

## Common Make Targets

```bash
make dev            # Start all services (hot reload)
make dev-bg         # Start all services in background
make stop           # Stop all services
make migrate        # Run alembic upgrade head
make rollback       # Roll back last migration
make migration NAME=describe_change  # Create new migration
make test           # Run pytest with coverage
make lint           # Run ruff + mypy
make lint-fix       # Auto-fix ruff issues
make logs           # Tail all service logs
make clean          # Remove containers, volumes, and images
make psql           # Connect to the dev database
```

## Environment Variables

### Root (Next.js Coordinator App) — `.env`

| Variable | Description |
|---|---|
| `DATABASE_URL` | Prisma PostgreSQL connection string |
| `NEXTAUTH_SECRET` | Auth.js signing secret (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | Public base URL (e.g. `http://localhost:3000`) |
| `AUTH_SECRET` | Auth.js session secret |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |

### Backend — `backend/.env`

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://...` | Async PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379/0` | Redis connection string |
| `SECRET_KEY` | — | JWT signing key (required in production) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | JWT access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | JWT refresh token lifetime |
| `AWS_ACCESS_KEY_ID` | — | S3 / MinIO access key |
| `AWS_SECRET_ACCESS_KEY` | — | S3 / MinIO secret key |
| `AWS_REGION` | `us-east-1` | AWS region |
| `S3_BUCKET_NAME` | `pilotops-assets` | S3 bucket for mission assets |
| `ENVIRONMENT` | `development` | `development` or `production` |
| `SENTRY_DSN` | — | Sentry error tracking DSN |
| `OPENWEATHER_API_KEY` | — | OpenWeatherMap API key (weather check feature) |
| `FCM_SERVER_KEY` | — | Firebase Cloud Messaging server key |
| `FIREBASE_CREDENTIALS_PATH` | — | Path to Firebase service account JSON |

See [backend/README.md](backend/README.md) for the full list including optional tuning variables.

## CI/CD

- **CI** (`.github/workflows/ci.yml`): runs on every push — lints, tests, and builds Docker images.
- **CD** (`.github/workflows/cd.yml`): runs on `main` — builds and pushes images to GHCR, runs Alembic migrations, and deploys via SSH.

## Sub-service READMEs

- [backend/README.md](backend/README.md) — FastAPI backend setup and API reference
- [admin/ops-dashboard/README.md](admin/ops-dashboard/README.md) — Ops dashboard setup
- [mobile/pilot-app/README.md](mobile/pilot-app/README.md) — Pilot mobile app setup
