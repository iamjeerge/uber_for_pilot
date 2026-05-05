from __future__ import annotations

from datetime import date, datetime
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.mission import AssetType, MissionStatus, MissionType
from app.models.pilot import CertTypeEnum
from app.models.user import RoleEnum

T = TypeVar("T")


class APIResponse(BaseModel, Generic[T]):
    data: T | None = None
    error: str | None = None
    meta: dict[str, Any] | None = None


# ── Auth ─────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    full_name: str = Field(min_length=1, max_length=255)
    role: RoleEnum = RoleEnum.PILOT
    phone: str | None = None


class LoginRequest(BaseModel):
    username: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    full_name: str
    role: RoleEnum
    phone: str | None
    is_active: bool
    created_at: datetime


# ── Pilot Profile ─────────────────────────────────────────────────────────────

class PilotProfileCreate(BaseModel):
    part107_cert_number: str | None = None
    cert_expiry: date | None = None
    years_experience: int | None = None
    service_radius_km: float | None = None
    home_latitude: float | None = None
    home_longitude: float | None = None


class PilotProfileUpdate(BaseModel):
    part107_cert_number: str | None = None
    cert_expiry: date | None = None
    years_experience: int | None = None
    service_radius_km: float | None = None
    home_latitude: float | None = None
    home_longitude: float | None = None


class PilotProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    part107_cert_number: str | None
    cert_expiry: date | None
    years_experience: int | None
    service_radius_km: float | None
    home_latitude: float | None
    home_longitude: float | None
    is_verified: bool
    created_at: datetime
    user: UserOut | None = None


class VerifyPilotRequest(BaseModel):
    is_verified: bool


# ── Drone ─────────────────────────────────────────────────────────────────────

class DroneCreate(BaseModel):
    manufacturer: str = Field(min_length=1, max_length=100)
    model: str = Field(min_length=1, max_length=100)
    faa_registration: str | None = None
    max_flight_time_min: int | None = None
    max_range_km: float | None = None
    camera_type: str | None = None


class DroneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    pilot_id: str
    manufacturer: str
    model: str
    faa_registration: str | None
    max_flight_time_min: int | None
    max_range_km: float | None
    camera_type: str | None
    is_active: bool
    created_at: datetime


# ── Certification ─────────────────────────────────────────────────────────────

class CertificationCreate(BaseModel):
    cert_type: CertTypeEnum
    cert_number: str | None = None
    issued_at: date | None = None
    expires_at: date | None = None


class CertificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    pilot_id: str
    cert_type: CertTypeEnum
    cert_number: str | None
    issued_at: date | None
    expires_at: date | None
    doc_s3_key: str | None
    created_at: datetime

    @property
    def is_expiring_soon(self) -> bool:
        if not self.expires_at:
            return False
        from datetime import date as _date
        return (self.expires_at - _date.today()).days <= 30

    @property
    def is_expired(self) -> bool:
        if not self.expires_at:
            return False
        from datetime import date as _date
        return self.expires_at < _date.today()


# ── Mission ───────────────────────────────────────────────────────────────────

class MissionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    mission_type: MissionType
    latitude: float
    longitude: float
    address: str | None = None
    scheduled_at: datetime | None = None
    estimated_duration_min: int | None = None
    notes: str | None = None
    pilot_id: str | None = None
    drone_id: str | None = None


class MissionUpdate(BaseModel):
    title: str | None = None
    mission_type: MissionType | None = None
    latitude: float | None = None
    longitude: float | None = None
    address: str | None = None
    scheduled_at: datetime | None = None
    estimated_duration_min: int | None = None
    notes: str | None = None
    pilot_id: str | None = None
    drone_id: str | None = None


class MissionStatusUpdate(BaseModel):
    status: MissionStatus
    note: str | None = None


class MissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    coordinator_id: str
    pilot_id: str | None
    drone_id: str | None
    title: str
    mission_type: MissionType
    latitude: float
    longitude: float
    address: str | None
    scheduled_at: datetime | None
    estimated_duration_min: int | None
    status: MissionStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime


# ── Mission Asset ─────────────────────────────────────────────────────────────

class MissionAssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    mission_id: str
    asset_type: AssetType
    filename: str
    s3_key: str
    content_type: str | None
    uploaded_by: str
    uploaded_at: datetime


class DownloadURLResponse(BaseModel):
    url: str
    expires_in_seconds: int = 3600
