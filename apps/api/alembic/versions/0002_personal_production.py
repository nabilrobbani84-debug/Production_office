"""add personal settings, templates, muse usage, and scheduler tables

Revision ID: 0002_personal_production
Revises: 0001_initial_schema
Create Date: 2026-12-07 09:45:00
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0002_personal_production"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "personal_settings",
        sa.Column("key", sa.String(128), primary_key=True),
        sa.Column("value_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("is_secret", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "project_templates",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("category", sa.String(64), nullable=False, server_default="educational"),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("target_audience", sa.String(128), nullable=False, server_default="General audience"),
        sa.Column("tone", sa.String(64), nullable=False, server_default="engaging"),
        sa.Column("language", sa.String(16), nullable=False, server_default="en"),
        sa.Column("aspect_ratio", sa.String(16), nullable=False, server_default="9:16"),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="12"),
        sa.Column("target_platforms", sa.Text(), nullable=False, server_default='["youtube","tiktok"]'),
        sa.Column("subtitle_style", sa.String(64), nullable=False, server_default="clean_white"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "muse_usage_logs",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("job_id", sa.String(64), nullable=True),
        sa.Column("idempotency_key", sa.String(128), nullable=False, unique=True),
        sa.Column("provider_mode", sa.String(32), nullable=False, server_default="mock"),
        sa.Column("estimated_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("actual_tokens", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="completed"),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_muse_usage_logs_job_id", "muse_usage_logs", ["job_id"])

    op.create_table(
        "scheduled_tasks",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("task_type", sa.String(32), nullable=False, server_default="production"),
        sa.Column("target_id", sa.String(64), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("run_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="scheduled"),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_scheduled_tasks_target_id", "scheduled_tasks", ["target_id"])
    op.create_index("ix_scheduled_tasks_run_at", "scheduled_tasks", ["run_at"])
    op.create_index("ix_scheduled_tasks_status", "scheduled_tasks", ["status"])


def downgrade() -> None:
    op.drop_table("scheduled_tasks")
    op.drop_table("muse_usage_logs")
    op.drop_table("project_templates")
    op.drop_table("personal_settings")
