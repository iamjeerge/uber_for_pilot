import enum
import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class PilotStatusEnum(enum.Enum):
    AVAILABLE = "AVAILABLE"
    UNAVAILABLE = "UNAVAILABLE"
    ON_MISSION = "ON_MISSION"


class CertTypeEnum(enum.Enum):
    PART_107 = "PART_107"
    COA = "COA"
    LAANC = "LAANC"
    MANUFACTURER = "MANUFACTURER"
    OTHER = "OTHER"


class PilotProfile(Base):
    __tablename__ = "pilot_profiles"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), unique=True, nullable=False)
    part107_cert_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    cert_expiry: Mapped[date | None] = mapped_column(Date, nullable=True)
    years_experience: Mapped[int | None] = mapped_column(Integer, nullable=True)
    service_radius_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    home_latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    home_longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Phase 4-5 additions
    status: Mapped[PilotStatusEnum] = mapped_column(
        Enum(PilotStatusEnum), nullable=False, default=PilotStatusEnum.AVAILABLE
    )
    # JSON array of {day_of_week: 0-6, start_hour: 0-23, end_hour: 0-23}
    availability_windows: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    # JSON array of capability strings e.g. ["thermal", "lidar", "4k"]
    drone_capabilities: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    rating: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    total_missions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="pilot_profile")  # noqa: F821
    drones: Mapped[list["Drone"]] = relationship(back_populates="pilot", cascade="all, delete-orphan")
    certifications: Mapped[list["Certification"]] = relationship(back_populates="pilot", cascade="all, delete-orphan")
    missions: Mapped[list["Mission"]] = relationship(back_populates="pilot")  # noqa: F821


class Drone(Base):
    __tablename__ = "drones"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    pilot_id: Mapped[str] = mapped_column(String, ForeignKey("pilot_profiles.id"), nullable=False)
    manufacturer: Mapped[str] = mapped_column(String(100), nullable=False)
    model: Mapped[str] = mapped_column(String(100), nullable=False)
    faa_registration: Mapped[str | None] = mapped_column(String(100), nullable=True)
    max_flight_time_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_range_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    camera_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    capabilities: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    pilot: Mapped["PilotProfile"] = relationship(back_populates="drones")
    missions: Mapped[list["Mission"]] = relationship(back_populates="drone")  # noqa: F821


class Certification(Base):
    __tablename__ = "certifications"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    pilot_id: Mapped[str] = mapped_column(String, ForeignKey("pilot_profiles.id"), nullable=False)
    cert_type: Mapped[CertTypeEnum] = mapped_column(Enum(CertTypeEnum), nullable=False)
    cert_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    issued_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    expires_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    doc_s3_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    pilot: Mapped["PilotProfile"] = relationship(back_populates="certifications")
