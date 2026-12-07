"""initial virtual ai production office schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-07 00:00:00
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "operator_users",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("username", sa.String(64), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(256), nullable=False),
        sa.Column("role", sa.String(32), nullable=False, server_default="admin"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_operator_users_username", "operator_users", ["username"])

    op.create_table(
        "departments",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("room_code", sa.String(32), nullable=False, server_default="Room"),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(32), nullable=False, server_default="idle"),
    )

    op.create_table(
        "office_agents",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("role", sa.String(128), nullable=False),
        sa.Column("department", sa.String(64), sa.ForeignKey("departments.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="idle"),
        sa.Column("current_task", sa.String(256), nullable=True),
        sa.Column("progress", sa.Float(), nullable=False, server_default="0"),
        sa.Column("position_x", sa.Float(), nullable=False, server_default="0"),
        sa.Column("position_y", sa.Float(), nullable=False, server_default="0.25"),
        sa.Column("position_z", sa.Float(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_office_agents_department", "office_agents", ["department"])

    op.create_table(
        "production_jobs",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("script", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(32), nullable=False, server_default="queued"),
        sa.Column("production_stage", sa.String(64), nullable=False, server_default="queued"),
        sa.Column("target_platforms", sa.Text(), nullable=False, server_default='["youtube"]'),
        sa.Column("aspect_ratio", sa.String(16), nullable=False, server_default="9:16"),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="12"),
        sa.Column("progress", sa.Float(), nullable=False, server_default="0"),
        sa.Column("qa_report", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("regenerate_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_production_jobs_status", "production_jobs", ["status"])

    op.create_table(
        "production_assets",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("job_id", sa.String(64), sa.ForeignKey("production_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("asset_type", sa.String(64), nullable=False),
        sa.Column("file_path", sa.Text(), nullable=False),
        sa.Column("mime_type", sa.String(128), nullable=False),
        sa.Column("file_size", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_production_assets_job_id", "production_assets", ["job_id"])

    op.create_table(
        "approvals",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("job_id", sa.String(64), sa.ForeignKey("production_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("approval_type", sa.String(64), nullable=False, server_default="qa_release"),
        sa.Column("status", sa.String(32), nullable=False, server_default="pending"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("requested_by", sa.String(64), nullable=False, server_default="virtual-office"),
        sa.Column("decided_by", sa.String(64), nullable=True),
        sa.Column("requested_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rejected_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_approvals_job_id", "approvals", ["job_id"])
    op.create_index("ix_approvals_status", "approvals", ["status"])

    op.create_table(
        "distribution_jobs",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("production_job_id", sa.String(64), sa.ForeignKey("production_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("platform", sa.String(32), nullable=False),
        sa.Column("status", sa.String(64), nullable=False, server_default="upload_queued"),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("platform_post_id", sa.String(128), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_distribution_jobs_production_job_id", "distribution_jobs", ["production_job_id"])
    op.create_index("ix_distribution_jobs_platform", "distribution_jobs", ["platform"])
    op.create_index("ix_distribution_jobs_status", "distribution_jobs", ["status"])


def downgrade() -> None:
    op.drop_table("distribution_jobs")
    op.drop_table("approvals")
    op.drop_table("production_assets")
    op.drop_table("production_jobs")
    op.drop_table("office_agents")
    op.drop_table("departments")
    op.drop_table("operator_users")
