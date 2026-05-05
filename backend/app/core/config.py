from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/pilotops"
    REDIS_URL: str = "redis://localhost:6379/0"
    SECRET_KEY: str = "insecure-dev-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "us-east-1"
    S3_BUCKET_NAME: str = "pilotops-assets"
    ENVIRONMENT: str = "development"

    # Monitoring
    SENTRY_DSN: str = ""
    SENTRY_TRACES_SAMPLE_RATE: float = 0.1
    LOG_LEVEL: str = "INFO"

    # Phase 4 – location tracking
    LOCATION_TTL_SECONDS: int = 300

    # Phase 5 – pilot matching
    PILOT_SEARCH_RADIUS_KM: float = 50.0

    # Phase 6 – travel cost
    DRIVE_SPEED_KMH: float = 80.0
    IRS_MILEAGE_RATE_USD_PER_KM: float = 0.407  # ≈ $0.655/mile (IRS 2024)
    PER_DIEM_USD: float = 75.0
    PER_DIEM_THRESHOLD_HOURS: float = 2.0

    # Phase 7 – hotel recommendations
    OVERNIGHT_THRESHOLD_HOURS: float = 4.0
    HOTEL_SEARCH_RADIUS_KM: float = 5.0
    HOTEL_CACHE_TTL_SECONDS: int = 86400

    # External services
    OPENWEATHER_API_KEY: str = ""
    FCM_SERVER_KEY: str = ""
    FIREBASE_CREDENTIALS_PATH: str = ""

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"


settings = Settings()
