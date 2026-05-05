from app.db.session import Base  # noqa: F401

# Import all models so Alembic can detect schema changes
from app.models.user import User, RoleEnum  # noqa: F401
from app.models.pilot import PilotProfile, Drone, Certification, PilotStatusEnum, CertTypeEnum  # noqa: F401
from app.models.mission import (  # noqa: F401
    Mission,
    MissionAsset,
    MissionStatusLog,
    AuditLog,
    Incident,
    MissionStatus,
    MissionType,
)

__all__ = ["Base"]
