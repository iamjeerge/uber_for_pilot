"""Initial schema – all tables for Phases 0-7.

Revision ID: 0001
Revises: 
Create Date: 2025-05-06
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("hashed_password", sa.String(), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("role", sa.Enum("PILOT", "COORDINATOR", "ADMIN", name="roleenum"), nullable=False),
        sa.Column("phone", sa.String(50), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("fcm_token", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "pilot_profiles",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("user_id", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("part107_cert_number", sa.String(100), nullable=True),
        sa.Column("cert_expiry", sa.Date(), nullable=True),
        sa.Column("years_experience", sa.Integer(), nullable=True),
        sa.Column("service_radius_km", sa.Float(), nullable=True),
        sa.Column("home_latitude", sa.Float(), nullable=True),
        sa.Column("home_longitude", sa.Float(), nullable=True),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("status", sa.Enum("AVAILABLE", "UNAVAILABLE", "ON_MISSION", name="pilotstatusenum"),
                  nullable=False, server_default="AVAILABLE"),
        sa.Column("availability_windows", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("drone_capabilities", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("rating", sa.Float(), nullable=False, server_default="5.0"),
        sa.Column("total_missions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id"),
    )

    op.create_table(
        "drones",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("pilot_id", sa.String(), sa.ForeignKey("pilot_profiles.id"), nullable=False),
        sa.Column("manufacturer", sa.String(100), nullable=False),
        sa.Column("model", sa.String(100), nullable=False),
        sa.Column("faa_registration", sa.String(100), nullable=True),
        sa.Column("max_flight_time_min", sa.Integer(), nullable=True),
        sa.Column("max_range_km", sa.Float(), nullable=True),
        sa.Column("camera_type", sa.String(100), nullable=True),
        sa.Column("capabilities", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "certifications",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("pilot_id", sa.String(), sa.ForeignKey("pilot_profiles.id"), nullable=False),
        sa.Column("cert_type", sa.Enum("PART_107", "COA", "LAANC", "MANUFACTURER", "OTHER", name="certtypeenum"),
                  nullable=False),
        sa.Column("cert_number", sa.String(100), nullable=True),
        sa.Column("issued_at", sa.Date(), nullable=True),
        sa.Column("expires_at", sa.Date(), nullable=True),
        sa.Column("doc_s3_key", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "missions",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("coordinator_id", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("pilot_id", sa.String(), sa.ForeignKey("pilot_profiles.id"), nullable=True),
        sa.Column("drone_id", sa.String(), sa.ForeignKey("drones.id"), nullable=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("mission_type", sa.Enum("PHOTOGRAPHY", "INSPECTION", "SURVEY", "MAPPING",
                                           "DELIVERY", "MONITORING", "OTHER", name="missiontype"),
                  nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("address", sa.String(500), nullable=True),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("estimated_duration_min", sa.Integer(), nullable=True),
        sa.Column("status", sa.Enum("DRAFT", "BRIEFED", "DISPATCHED", "IN_PROGRESS",
                                     "COMPLETED", "CANCELLED", name="missionstatus"),
                  nullable=False, server_default="DRAFT"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("required_certifications", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("required_capabilities", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("dispatched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("override_reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "mission_assets",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("mission_id", sa.String(), sa.ForeignKey("missions.id"), nullable=False),
        sa.Column("asset_type", sa.Enum("BRIEFING", "PHOTO", "REPORT", "VIDEO", name="assettype"), nullable=False),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("s3_key", sa.String(500), nullable=False),
        sa.Column("content_type", sa.String(100), nullable=True),
        sa.Column("uploaded_by", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "mission_status_logs",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("mission_id", sa.String(), sa.ForeignKey("missions.id"), nullable=False),
        sa.Column("from_status", sa.String(50), nullable=True),
        sa.Column("to_status", sa.String(50), nullable=False),
        sa.Column("changed_by", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("changed_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("mission_id", sa.String(), sa.ForeignKey("missions.id"), nullable=False),
        sa.Column("event_type", sa.String(100), nullable=False),
        sa.Column("actor_id", sa.String(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("details", sa.JSON(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "incidents",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("mission_id", sa.String(), sa.ForeignKey("missions.id"), nullable=False),
        sa.Column("reported_by_id", sa.String(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("severity", sa.String(50), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("status", sa.String(50), nullable=False, server_default="open"),
        sa.Column("admin_notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("incidents")
    op.drop_table("audit_logs")
    op.drop_table("mission_status_logs")
    op.drop_table("mission_assets")
    op.drop_table("missions")
    op.drop_table("certifications")
    op.drop_table("drones")
    op.drop_table("pilot_profiles")
    op.drop_table("users")
    op.execute("DROP TYPE IF EXISTS roleenum")
    op.execute("DROP TYPE IF EXISTS pilotstatusenum")
    op.execute("DROP TYPE IF EXISTS certtypeenum")
    op.execute("DROP TYPE IF EXISTS missiontype")
    op.execute("DROP TYPE IF EXISTS missionstatus")
    op.execute("DROP TYPE IF EXISTS assettype")
