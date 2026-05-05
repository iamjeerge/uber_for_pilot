import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, Float, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class MissionStatus(enum.Enum):
    DRAFT = "DRAFT"
    BRIEFED = "BRIEFED"
    DISPATCHED = "DISPATCHED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class MissionType(enum.Enum):
    PHOTOGRAPHY = "PHOTOGRAPHY"
    INSPECTION = "INSPECTION"
    SURVEY = "SURVEY"
    MAPPING = "MAPPING"
    DELIVERY = "DELIVERY"
    MONITORING = "MONITORING"
    OTHER = "OTHER"


class AssetType(enum.Enum):
    BRIEFING = "BRIEFING"
    PHOTO = "PHOTO"
    REPORT = "REPORT"
    VIDEO = "VIDEO"


VALID_TRANSITIONS: dict[MissionStatus, list[MissionStatus]] = {
    MissionStatus.DRAFT: [MissionStatus.BRIEFED, MissionStatus.CANCELLED],
    MissionStatus.BRIEFED: [MissionStatus.DISPATCHED, MissionStatus.CANCELLED],
    MissionStatus.DISPATCHED: [MissionStatus.IN_PROGRESS, MissionStatus.CANCELLED],
    MissionStatus.IN_PROGRESS: [MissionStatus.COMPLETED, MissionStatus.CANCELLED],
    MissionStatus.COMPLETED: [],
    MissionStatus.CANCELLED: [],
}


class Mission(Base):
    __tablename__ = "missions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    coordinator_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False)
    pilot_id: Mapped[str | None] = mapped_column(String, ForeignKey("pilot_profiles.id"), nullable=True)
    drone_id: Mapped[str | None] = mapped_column(String, ForeignKey("drones.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    mission_type: Mapped[MissionType] = mapped_column(Enum(MissionType), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    estimated_duration_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[MissionStatus] = mapped_column(
        Enum(MissionStatus), nullable=False, default=MissionStatus.DRAFT
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Phase 5 – matching fields
    required_certifications: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    required_capabilities: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    dispatched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    override_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    coordinator: Mapped["User"] = relationship(foreign_keys=[coordinator_id])  # noqa: F821
    pilot: Mapped["PilotProfile | None"] = relationship(back_populates="missions", foreign_keys=[pilot_id])  # noqa: F821
    drone: Mapped["Drone | None"] = relationship(back_populates="missions", foreign_keys=[drone_id])  # noqa: F821
    assets: Mapped[list["MissionAsset"]] = relationship(back_populates="mission", cascade="all, delete-orphan")
    status_log: Mapped[list["MissionStatusLog"]] = relationship(back_populates="mission", cascade="all, delete-orphan")
    audit_logs: Mapped[list["AuditLog"]] = relationship(back_populates="mission", cascade="all, delete-orphan")
    incidents: Mapped[list["Incident"]] = relationship(back_populates="mission", cascade="all, delete-orphan")


class MissionAsset(Base):
    __tablename__ = "mission_assets"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id: Mapped[str] = mapped_column(String, ForeignKey("missions.id"), nullable=False)
    asset_type: Mapped[AssetType] = mapped_column(Enum(AssetType), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    s3_key: Mapped[str] = mapped_column(String(500), nullable=False)
    content_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    uploaded_by: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    mission: Mapped["Mission"] = relationship(back_populates="assets")
    uploader: Mapped["User"] = relationship(foreign_keys=[uploaded_by])  # noqa: F821


class MissionStatusLog(Base):
    __tablename__ = "mission_status_logs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id: Mapped[str] = mapped_column(String, ForeignKey("missions.id"), nullable=False)
    from_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    to_status: Mapped[str] = mapped_column(String(50), nullable=False)
    changed_by: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    mission: Mapped["Mission"] = relationship(back_populates="status_log")


class AuditLog(Base):
    """Immutable decision log for dispatch algorithm and coordinator actions (Phase 5)."""
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id: Mapped[str] = mapped_column(String, ForeignKey("missions.id"), nullable=False)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    actor_id: Mapped[str | None] = mapped_column(String, ForeignKey("users.id"), nullable=True)
    details: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    mission: Mapped["Mission"] = relationship(back_populates="audit_logs")


class Incident(Base):
    """Safety incidents and near-misses reported during a mission."""
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id: Mapped[str] = mapped_column(String, ForeignKey("missions.id"), nullable=False)
    reported_by_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False)
    severity: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="open")
    admin_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    mission: Mapped["Mission"] = relationship(back_populates="incidents")
