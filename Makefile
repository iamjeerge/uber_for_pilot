.PHONY: dev stop migrate rollback seed test lint build push logs clean help

COMPOSE := docker compose
BACKEND  := $(COMPOSE) exec app
PYTHON   := cd backend && python

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

# ── Local dev ─────────────────────────────────────────────────────────────────

dev: ## Start all services with hot reload
	$(COMPOSE) up --build

dev-bg: ## Start all services in background
	$(COMPOSE) up --build -d

stop: ## Stop all services
	$(COMPOSE) down

logs: ## Tail logs for all services
	$(COMPOSE) logs -f

# ── Database ──────────────────────────────────────────────────────────────────

migrate: ## Run alembic upgrade head
	$(BACKEND) alembic upgrade head

rollback: ## Roll back last migration (alembic downgrade -1)
	$(BACKEND) alembic downgrade -1

rollback-base: ## Roll back ALL migrations (destructive — dev only)
	$(BACKEND) alembic downgrade base

migration: ## Create a new migration (NAME=describe_change)
	$(BACKEND) alembic revision --autogenerate -m "$(NAME)"

seed: ## Seed database with sample data
	$(BACKEND) python /scripts/seed.py

# ── Testing ───────────────────────────────────────────────────────────────────

test: ## Run pytest with coverage
	$(BACKEND) pytest --asyncio-mode=auto --cov=app --cov-report=term-missing -v

test-ci: ## Run tests without docker (requires local venv)
	cd backend && pytest --asyncio-mode=auto --cov=app --cov-report=term-missing -v

# ── Linting ───────────────────────────────────────────────────────────────────

lint: ## Run ruff + mypy
	cd backend && ruff check . && ruff format --check . && mypy app --ignore-missing-imports

lint-fix: ## Auto-fix ruff issues
	cd backend && ruff check --fix . && ruff format .

# ── Docker ────────────────────────────────────────────────────────────────────

build: ## Build all Docker images
	$(COMPOSE) build

build-backend: ## Build backend image only
	docker build -t uber-for-pilot-backend:local ./backend

build-dashboard: ## Build dashboard image only
	docker build -t uber-for-pilot-dashboard:local ./admin/ops-dashboard

push: ## Build and push images to GHCR (requires docker login)
	docker buildx build --push \
		-t ghcr.io/$(GITHUB_REPOSITORY_OWNER)/uber-for-pilot-backend:latest \
		./backend
	docker buildx build --push \
		-t ghcr.io/$(GITHUB_REPOSITORY_OWNER)/uber-for-pilot-dashboard:latest \
		./admin/ops-dashboard

# ── Utilities ─────────────────────────────────────────────────────────────────

clean: ## Remove containers, volumes, and images
	$(COMPOSE) down -v --remove-orphans
	docker image prune -f

shell: ## Open a shell in the app container
	$(BACKEND) /bin/bash

psql: ## Connect to the dev database
	$(COMPOSE) exec db psql -U pilotuser -d pilotops
