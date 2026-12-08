from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.entities import new_id, utcnow


class ContentProject(Base):
    __tablename__ = "content_projects"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("prj"))
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    niche: Mapped[str] = mapped_column(String(128), default="technology", nullable=False)
    target_audience: Mapped[str] = mapped_column(String(200), default="Tech & creator audience", nullable=False)
    platform: Mapped[str] = mapped_column(String(32), default="youtube", nullable=False)
    content_format: Mapped[str] = mapped_column(String(32), default="short_form", nullable=False)
    status: Mapped[str] = mapped_column(String(48), default="ideation", index=True, nullable=False)
    priority: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    production_job_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    story_blueprint_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class TrendReport(Base):
    __tablename__ = "trend_reports"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("trd"))
    topic: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    niche: Mapped[str] = mapped_column(String(128), default="general", nullable=False)
    platform: Mapped[str] = mapped_column(String(32), default="youtube", nullable=False)
    region: Mapped[str] = mapped_column(String(32), default="ID", nullable=False)
    source_name: Mapped[str] = mapped_column(String(128), default="public_feed", nullable=False)
    source_url: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_date: Mapped[str | None] = mapped_column(String(64), nullable=True)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    trend_direction: Mapped[str] = mapped_column(String(32), default="rising", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)
    is_incomplete: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    report_data: Mapped[str] = mapped_column(Text, default="{}", nullable=False)


class AudienceInsight(Base):
    __tablename__ = "audience_insights"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("aud"))
    segment: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    interest: Mapped[str] = mapped_column(String(256), nullable=False)
    audience_problem: Mapped[str] = mapped_column(Text, nullable=False)
    content_need: Mapped[str] = mapped_column(Text, nullable=False)
    source_reference: Mapped[str] = mapped_column(String(256), default="manual_input", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.65, nullable=False)
    profile_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class CompetitorAnalysis(Base):
    __tablename__ = "competitor_analyses"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("cmp"))
    channel_name: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    platform: Mapped[str] = mapped_column(String(32), default="youtube", nullable=False)
    topic: Mapped[str] = mapped_column(String(200), nullable=False)
    observed_metrics: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    content_gap: Mapped[str] = mapped_column(Text, nullable=False)
    analyzed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ContentIdea(Base):
    __tablename__ = "content_ideas"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("ida"))
    project_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("content_projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    concept: Mapped[str] = mapped_column(String(256), nullable=False)
    creative_angle: Mapped[str] = mapped_column(Text, nullable=False)
    target_audience: Mapped[str] = mapped_column(String(200), default="General", nullable=False)
    format: Mapped[str] = mapped_column(String(32), default="short_form", nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    brief_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="proposed", index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class OpportunityScore(Base):
    __tablename__ = "opportunity_scores"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("scr"))
    idea_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("content_ideas.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    trend_score: Mapped[float] = mapped_column(Float, nullable=False)
    demand_score: Mapped[float] = mapped_column(Float, nullable=False)
    originality_score: Mapped[float] = mapped_column(Float, nullable=False)
    hook_score: Mapped[float] = mapped_column(Float, nullable=False)
    retention_score: Mapped[float] = mapped_column(Float, nullable=False)
    packaging_score: Mapped[float] = mapped_column(Float, nullable=False)
    feasibility_score: Mapped[float] = mapped_column(Float, nullable=False)
    research_score: Mapped[float] = mapped_column(Float, nullable=False)
    total_score: Mapped[float] = mapped_column(Float, nullable=False)
    classification: Mapped[str] = mapped_column(String(64), nullable=False)
    scoring_version: Mapped[str] = mapped_column(String(32), default="v1.0", nullable=False)
    evidence: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class FactCheck(Base):
    __tablename__ = "fact_checks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("fct"))
    project_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("content_projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    claim: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_date: Mapped[str | None] = mapped_column(String(64), nullable=True)
    verification_status: Mapped[str] = mapped_column(String(32), default="unverified", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.3, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PackagingVariant(Base):
    __tablename__ = "packaging_variants"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("pkg"))
    project_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("content_projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    thumbnail_asset_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    design_description: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="proposed", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class RetentionReview(Base):
    __tablename__ = "retention_reviews"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("ret"))
    project_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("content_projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    timestamp: Mapped[str] = mapped_column(String(32), nullable=False)
    observation: Mapped[str] = mapped_column(Text, nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PlatformAnalytics(Base):
    __tablename__ = "platform_analytics"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("anl"))
    project_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    platform: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    content_format: Mapped[str] = mapped_column(String(32), default="short_form", nullable=False)
    video_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    metric_type: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    metric_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    reporting_period: Mapped[str] = mapped_column(String(64), default="28d", nullable=False)
    collected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    source: Mapped[str] = mapped_column(String(64), default="authorized_import", nullable=False)


class CommunityInsight(Base):
    __tablename__ = "community_insights"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("cmi"))
    project_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    platform: Mapped[str] = mapped_column(String(32), default="youtube", nullable=False)
    topic: Mapped[str] = mapped_column(String(200), nullable=False)
    sentiment_category: Mapped[str] = mapped_column(String(32), default="neutral", nullable=False)
    audience_question: Mapped[str] = mapped_column(Text, nullable=False)
    frequency: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    recommended_action: Mapped[str] = mapped_column(Text, default="", nullable=False)
    analyzed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class RepurposedPackage(Base):
    __tablename__ = "repurposed_packages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("rpp"))
    project_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("content_projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    platform: Mapped[str] = mapped_column(String(32), nullable=False)
    clip_title: Mapped[str] = mapped_column(String(200), nullable=False)
    aspect_ratio: Mapped[str] = mapped_column(String(16), default="9:16", nullable=False)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    package_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="planned", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class StrategyExperiment(Base):
    __tablename__ = "strategy_experiments"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("exp"))
    hypothesis: Mapped[str] = mapped_column(Text, nullable=False)
    content_format: Mapped[str] = mapped_column(String(32), default="short_form", nullable=False)
    audience: Mapped[str] = mapped_column(String(128), default="General", nullable=False)
    variant: Mapped[str] = mapped_column(String(128), nullable=False)
    measurement_period: Mapped[str] = mapped_column(String(64), default="14d", nullable=False)
    success_metrics: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    results_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="planned", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AgentTask(Base):
    __tablename__ = "agent_tasks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("tsk"))
    agent_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    project_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    task_type: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    task_status: Mapped[str] = mapped_column(String(32), default="completed", nullable=False)
    input_reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    output_reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PromptVersion(Base):
    __tablename__ = "prompt_versions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("pmt"))
    agent_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    version: Mapped[str] = mapped_column(String(32), default="v1.0", nullable=False)
    prompt_content: Mapped[str] = mapped_column(Text, nullable=False)
    evaluation_status: Mapped[str] = mapped_column(String(32), default="active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class ModelUsageLog(Base):
    __tablename__ = "model_usage_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_id("mul"))
    agent_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    provider: Mapped[str] = mapped_column(String(64), default="local_deterministic", nullable=False)
    model: Mapped[str] = mapped_column(String(128), default="local-rules-v1", nullable=False)
    input_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_cost: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    task_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
