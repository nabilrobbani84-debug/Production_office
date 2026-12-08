"""add viral content production company intelligence and growth tables

Revision ID: 0004_viral_content_company
Revises: 0003_collaborative_workplace
Create Date: 2026-12-08 13:55:00
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0004_viral_content_company"
down_revision = "0003_collaborative_workplace"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "content_projects",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("niche", sa.String(128), nullable=False, server_default="technology"),
        sa.Column("target_audience", sa.String(200), nullable=False, server_default="Tech & creator audience"),
        sa.Column("platform", sa.String(32), nullable=False, server_default="youtube"),
        sa.Column("content_format", sa.String(32), nullable=False, server_default="short_form"),
        sa.Column("status", sa.String(48), nullable=False, server_default="ideation"),
        sa.Column("priority", sa.String(16), nullable=False, server_default="medium"),
        sa.Column("production_job_id", sa.String(64), nullable=True),
        sa.Column("story_blueprint_json", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_content_projects_status", "content_projects", ["status"])

    op.create_table(
        "trend_reports",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("topic", sa.String(200), nullable=False),
        sa.Column("niche", sa.String(128), nullable=False, server_default="general"),
        sa.Column("platform", sa.String(32), nullable=False, server_default="youtube"),
        sa.Column("region", sa.String(32), nullable=False, server_default="ID"),
        sa.Column("source_name", sa.String(128), nullable=False, server_default="public_feed"),
        sa.Column("source_url", sa.Text(), nullable=False, server_default=""),
        sa.Column("source_date", sa.String(64), nullable=True),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("trend_direction", sa.String(32), nullable=False, server_default="rising"),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.5"),
        sa.Column("is_incomplete", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("report_data", sa.Text(), nullable=False, server_default="{}"),
    )
    op.create_index("ix_trend_reports_topic", "trend_reports", ["topic"])

    op.create_table(
        "audience_insights",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("segment", sa.String(128), nullable=False),
        sa.Column("interest", sa.String(256), nullable=False),
        sa.Column("audience_problem", sa.Text(), nullable=False),
        sa.Column("content_need", sa.Text(), nullable=False),
        sa.Column("source_reference", sa.String(256), nullable=False, server_default="manual_input"),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.65"),
        sa.Column("profile_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "competitor_analyses",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("channel_name", sa.String(128), nullable=False),
        sa.Column("platform", sa.String(32), nullable=False, server_default="youtube"),
        sa.Column("topic", sa.String(200), nullable=False),
        sa.Column("observed_metrics", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("content_gap", sa.Text(), nullable=False),
        sa.Column("analyzed_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "content_ideas",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), sa.ForeignKey("content_projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("concept", sa.String(256), nullable=False),
        sa.Column("creative_angle", sa.Text(), nullable=False),
        sa.Column("target_audience", sa.String(200), nullable=False, server_default="General"),
        sa.Column("format", sa.String(32), nullable=False, server_default="short_form"),
        sa.Column("recommendation", sa.Text(), nullable=False, server_default=""),
        sa.Column("brief_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("status", sa.String(32), nullable=False, server_default="proposed"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_content_ideas_project_id", "content_ideas", ["project_id"])

    op.create_table(
        "opportunity_scores",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("idea_id", sa.String(64), sa.ForeignKey("content_ideas.id", ondelete="CASCADE"), nullable=False),
        sa.Column("trend_score", sa.Float(), nullable=False),
        sa.Column("demand_score", sa.Float(), nullable=False),
        sa.Column("originality_score", sa.Float(), nullable=False),
        sa.Column("hook_score", sa.Float(), nullable=False),
        sa.Column("retention_score", sa.Float(), nullable=False),
        sa.Column("packaging_score", sa.Float(), nullable=False),
        sa.Column("feasibility_score", sa.Float(), nullable=False),
        sa.Column("research_score", sa.Float(), nullable=False),
        sa.Column("total_score", sa.Float(), nullable=False),
        sa.Column("classification", sa.String(64), nullable=False),
        sa.Column("scoring_version", sa.String(32), nullable=False, server_default="v1.0"),
        sa.Column("evidence", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.5"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_opportunity_scores_idea_id", "opportunity_scores", ["idea_id"])

    op.create_table(
        "fact_checks",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), sa.ForeignKey("content_projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("claim", sa.Text(), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=True),
        sa.Column("source_date", sa.String(64), nullable=True),
        sa.Column("verification_status", sa.String(32), nullable=False, server_default="unverified"),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.3"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "packaging_variants",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), sa.ForeignKey("content_projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("thumbnail_asset_id", sa.String(64), nullable=True),
        sa.Column("design_description", sa.Text(), nullable=False),
        sa.Column("metadata_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("status", sa.String(32), nullable=False, server_default="proposed"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "retention_reviews",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), sa.ForeignKey("content_projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("timestamp", sa.String(32), nullable=False),
        sa.Column("observation", sa.Text(), nullable=False),
        sa.Column("recommendation", sa.Text(), nullable=False),
        sa.Column("severity", sa.String(16), nullable=False, server_default="medium"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "platform_analytics",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), nullable=True),
        sa.Column("platform", sa.String(32), nullable=False),
        sa.Column("content_format", sa.String(32), nullable=False, server_default="short_form"),
        sa.Column("video_id", sa.String(128), nullable=False),
        sa.Column("metric_type", sa.String(64), nullable=False),
        sa.Column("metric_value", sa.Float(), nullable=True),
        sa.Column("reporting_period", sa.String(64), nullable=False, server_default="28d"),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("source", sa.String(64), nullable=False, server_default="authorized_import"),
    )

    op.create_table(
        "community_insights",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), nullable=True),
        sa.Column("platform", sa.String(32), nullable=False, server_default="youtube"),
        sa.Column("topic", sa.String(200), nullable=False),
        sa.Column("sentiment_category", sa.String(32), nullable=False, server_default="neutral"),
        sa.Column("audience_question", sa.Text(), nullable=False),
        sa.Column("frequency", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("recommended_action", sa.Text(), nullable=False, server_default=""),
        sa.Column("analyzed_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "repurposed_packages",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("project_id", sa.String(64), sa.ForeignKey("content_projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("platform", sa.String(32), nullable=False),
        sa.Column("clip_title", sa.String(200), nullable=False),
        sa.Column("aspect_ratio", sa.String(16), nullable=False, server_default="9:16"),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("package_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("status", sa.String(32), nullable=False, server_default="planned"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "strategy_experiments",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("hypothesis", sa.Text(), nullable=False),
        sa.Column("content_format", sa.String(32), nullable=False, server_default="short_form"),
        sa.Column("audience", sa.String(128), nullable=False, server_default="General"),
        sa.Column("variant", sa.String(128), nullable=False),
        sa.Column("measurement_period", sa.String(64), nullable=False, server_default="14d"),
        sa.Column("success_metrics", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("results_json", sa.Text(), nullable=True),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("recommendation", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(32), nullable=False, server_default="planned"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "agent_tasks",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("agent_id", sa.String(64), nullable=False),
        sa.Column("project_id", sa.String(64), nullable=True),
        sa.Column("task_type", sa.String(64), nullable=False),
        sa.Column("task_status", sa.String(32), nullable=False, server_default="completed"),
        sa.Column("input_reference", sa.Text(), nullable=True),
        sa.Column("output_reference", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "prompt_versions",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("agent_id", sa.String(64), nullable=False),
        sa.Column("version", sa.String(32), nullable=False, server_default="v1.0"),
        sa.Column("prompt_content", sa.Text(), nullable=False),
        sa.Column("evaluation_status", sa.String(32), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "model_usage_logs",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("agent_id", sa.String(64), nullable=False),
        sa.Column("provider", sa.String(64), nullable=False, server_default="local_deterministic"),
        sa.Column("model", sa.String(128), nullable=False, server_default="local-rules-v1"),
        sa.Column("input_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("output_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("estimated_cost", sa.Float(), nullable=False, server_default="0"),
        sa.Column("task_id", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    for tbl in [
        "model_usage_logs",
        "prompt_versions",
        "agent_tasks",
        "strategy_experiments",
        "repurposed_packages",
        "community_insights",
        "platform_analytics",
        "retention_reviews",
        "packaging_variants",
        "fact_checks",
        "opportunity_scores",
        "content_ideas",
        "competitor_analyses",
        "audience_insights",
        "trend_reports",
        "content_projects",
    ]:
        op.drop_table(tbl)
