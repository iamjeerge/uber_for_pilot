.PHONY: install dev migrate upgrade seed test lint

install:
	pip install -r requirements.txt

dev:
	uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

migrate:
	alembic revision --autogenerate -m "$(MSG)"

upgrade:
	alembic upgrade head

downgrade:
	alembic downgrade -1

seed:
	python -m app.db.seed

test:
	pytest -v

lint:
	ruff check app/
