# Backend API

FastAPI async REST API for the Uber for Pilot platform. Handles authentication, pilot profiles, certifications, mission lifecycle, geo-matching, travel cost estimation, hotel recommendations, and real-time WebSocket updates.

## Stack

| Component | Technology |
|---|---|
| Framework | FastAPI 0.111+ (async) |
| ORM | SQLAlchemy 2.0 async + asyncpg |
| Database | PostgreSQL 16 |
| Cache / Geo | Redis 7 (GEORADIUS for pilot location matching) |
| Migrations | Alembic |
| Storage | AWS S3 / MinIO (boto3) |
| Auth | JWT (python-jose) + bcrypt (passlib) |
| Push Notifications | Firebase Admin SDK |
| Observability | Sentry, Prometheus (`/metrics`), structlog |

## Prerequisites

- Python 3.11+
- PostgreSQL 16 running and accessible
- Redis 7 running and accessible
- (Optional) MinIO or AWS S3 for file uploads

For local development, run all infrastructure via Docker Compose from the repo root:

```bash
make dev-bg   # starts db, redis, minio, and the app container
```

## Setup (without Docker)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # then edit .env with your values
alembic upgrade head             # apply all migrations
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs  
Health check: http://localhost:8000/api/v1/health

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in required values.

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | Async PostgreSQL DSN — `postgresql+asyncpg://user:pass@host:5432/db` |
| `REDIS_URL` | Redis DSN — `redis://localhost:6379/0` |
| `SECRET_KEY` | JWT signing secret — generate with `openssl rand -hex 32` |

### Optional / Feature Flags

| Variable | Default | Description |
|---|---|---|
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | JWT access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | JWT refresh token lifetime |
| `AWS_ACCESS_KEY_ID` | — | S3 or MinIO access key |
| `AWS_SECRET_ACCESS_KEY` | — | S3 or MinIO secret key |
| `AWS_REGION` | `us-east-1` | AWS region |
| `S3_BUCKET_NAME` | `pilotops-assets` | Bucket for mission asset uploads |
| `ENVIRONMENT` | `development` | `development` or `production` (affects CORS) |
| `SENTRY_DSN` | — | Sentry DSN; Sentry is disabled when empty |
| `SENTRY_TRACES_SAMPLE_RATE` | `0.1` | Sentry performance tracing sample rate |
| `LOG_LEVEL` | `INFO` | Structlog log level |
| `LOCATION_TTL_SECONDS` | `300` | How long a pilot location ping stays live in Redis |
| `PILOT_SEARCH_RADIUS_KM` | `50.0` | Radius for nearby-pilot geo search |
| `DRIVE_SPEED_KMH` | `80.0` | Assumed driving speed for travel cost estimates |
| `IRS_MILEAGE_RATE_USD_PER_KM` | `0.407` | Mileage reimbursement rate (≈ $0.655/mile) |
| `PER_DIEM_USD` | `75.0` | Daily per diem for travel |
| `PER_DIEM_THRESHOLD_HOURS` | `2.0` | Minimum drive hours to trigger per diem |
| `OVERNIGHT_THRESHOLD_HOURS` | `4.0` | Drive hours threshold to suggest hotel |
| `HOTEL_SEARCH_RADIUS_KM` | `5.0` | Radius to search hotels near mission site |
| `HOTEL_CACHE_TTL_SECONDS` | `86400` | Hotel result cache TTL in Redis |
| `OPENWEATHER_API_KEY` | — | OpenWeatherMap key (required for weather check) |
| `FCM_SERVER_KEY` | — | Firebase Cloud Messaging server key |
| `FIREBASE_CREDENTIALS_PATH` | — | Path to Firebase service account JSON file |

## Running Tests

```bash
# Via Make (runs inside Docker container)
make test

# Without Docker (requires local venv and running services)
make test-ci

# Direct pytest
cd backend
pytest --asyncio-mode=auto --cov=app --cov-report=term-missing -v
```

## Linting

```bash
make lint         # ruff check + ruff format --check + mypy
make lint-fix     # auto-fix ruff issues
```

## Database Migrations

```bash
make migrate                       # apply all pending migrations
make rollback                      # roll back last migration
make migration NAME=add_foo_table  # generate a new migration from model changes
make rollback-base                 # roll back ALL migrations (dev only — destructive)
```

## API Overview

All routes are prefixed with `/api/v1`.

### Auth — `/api/v1/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Register a new user |
| POST | `/auth/token` | — | Login (returns JWT access + refresh tokens) |
| GET | `/auth/me` | Bearer | Get current user profile |

### Pilots — `/api/v1/pilots`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/pilots/` | Bearer | Create pilot profile |
| GET | `/pilots/` | Coordinator/Admin | List pilots |
| GET | `/pilots/me` | Bearer | Get my pilot profile |
| GET | `/pilots/{id}` | Bearer | Get pilot by ID |
| PATCH | `/pilots/{id}` | Bearer | Update pilot profile |
| PATCH | `/pilots/{id}/verify` | Coordinator/Admin | Verify/unverify pilot |
| POST | `/pilots/{id}/drones` | Bearer | Add drone to pilot |
| GET | `/pilots/{id}/drones` | Bearer | List pilot's drones |
| POST | `/pilots/location` | Bearer (Pilot) | GPS location ping (stored in Redis) |
| GET | `/pilots/nearby` | Coordinator/Admin | Find pilots within radius |
| PUT | `/pilots/{id}/availability` | Bearer | Update availability windows |

### Certifications — `/api/v1/pilots`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/pilots/{id}/certifications` | Bearer | Upload certification document |
| GET | `/pilots/{id}/certifications` | Bearer | List pilot certifications |
| DELETE | `/pilots/{id}/certifications/{cert_id}` | Bearer | Delete certification |
| GET | `/pilots/admin/certifications/expiring` | Admin | List certifications expiring within N days |

### Missions — `/api/v1/missions`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/missions/` | Coordinator/Admin | Create mission |
| GET | `/missions/` | Bearer | List missions (filtered by role) |
| GET | `/missions/{id}` | Bearer | Get mission |
| PATCH | `/missions/{id}` | Coordinator/Admin | Update mission |
| PATCH | `/missions/{id}/status` | Bearer | Transition mission status |
| POST | `/missions/{id}/assets` | Bearer | Upload mission asset (S3) |
| GET | `/missions/{id}/assets` | Bearer | List mission assets |
| GET | `/missions/{id}/assets/{asset_id}/download` | Bearer | Get presigned download URL |
| POST | `/missions/{id}/find-nearest-pilot` | Coordinator/Admin | Run matching without dispatching |
| POST | `/missions/{id}/dispatch` | Coordinator/Admin | Dispatch to nearest eligible pilot |
| PATCH | `/missions/{id}/assign-pilot` | Coordinator/Admin | Manual pilot override |
| GET | `/missions/{id}/travel-estimate` | Coordinator/Admin | Estimate pilot travel cost |
| GET | `/missions/{id}/hotel-recommendations` | Coordinator/Admin | Get lodging suggestions |
| GET | `/missions/{id}/weather-check` | Bearer | Go/no-go weather assessment |
| POST | `/missions/{id}/incidents` | Bearer | Report incident or near-miss |
| GET | `/missions/{id}/incidents` | Coordinator/Admin | List incidents |
| GET | `/missions/{id}/audit` | Coordinator/Admin | Full audit trail |

### WebSocket — `/api/v1/ws`

| Path | Description |
|---|---|
| `/ws/pilots/location` | Real-time pilot location broadcast |

### Observability

| Path | Description |
|---|---|
| `GET /api/v1/health` | Health check (database, Redis, S3) |
| `GET /metrics` | Prometheus metrics |

## Docker

```bash
# Build image
docker build -t uber-for-pilot-backend:local ./backend

# Run with Docker Compose (recommended)
make dev
```
