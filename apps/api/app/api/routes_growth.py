from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_operator
from app.models.entities import OfficeAgent, OperatorUser
from app.models.growth_entities import (
    AudienceInsight,
    CommunityInsight,
    CompetitorAnalysis,
    ContentIdea,
    ContentProject,
    FactCheck,
    OpportunityScore,
    PackagingVariant,
    RepurposedPackage,
    RetentionReview,
    StrategyExperiment,
    TrendReport,
)
from app.schemas.schemas import OfficeAgentOut, ProductionJobOut
from app.services.collaboration.conversation_manager import (
    get_or_create_conversation,
    post_message,
)
from app.services.growth import (
    analyze_audience,
    analyze_community_comments,
    analyze_competitor,
    approve_idea_and_handoff,
    create_experiment,
    fact_check_project_claims,
    generate_content_ideas,
    generate_packaging_variants,
    generate_story_blueprint,
    get_growth_overview,
    get_growth_reports,
    get_video_performance,
    import_platform_metrics,
    repurpose_project_for_short_form,
    review_project_retention,
    scan_trends,
    score_content_idea,
    sync_authorized_platform_analytics,
)
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/api/v1", tags=["growth-intelligence"])


# ---------------------------------------------------------------------------
# Request schemas
# ---------------------------------------------------------------------------


class TrendScanRequest(BaseModel):
    niche: str = Field(default="AI & Content Creation", min_length=2, max_length=128)
    platform: str = Field(default="youtube", max_length=32)
    region: str = Field(default="ID", max_length=32)
    seed_topics: list[str] = Field(default_factory=list)
    allow_network: bool = True


class AudienceAnalyzeRequest(BaseModel):
    segment: str = Field(default="Tech & Creator Audience", min_length=2, max_length=128)
    niche: str = Field(default="AI Productivity", min_length=2, max_length=128)
    observed_questions: list[str] = Field(default_factory=list)
    pain_points: list[str] = Field(default_factory=list)
    source_reference: str = Field(default="operator_input", max_length=256)


class CompetitorAnalyzeRequest(BaseModel):
    channel_name: str = Field(min_length=2, max_length=128)
    platform: str = Field(default="youtube", max_length=32)
    topic: str = Field(min_length=2, max_length=200)
    observed_metrics: dict[str, Any] = Field(default_factory=dict)
    notes: str = Field(default="", max_length=1000)


class ContentProjectCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    niche: str = Field(default="technology", max_length=128)
    target_audience: str = Field(default="Tech & creator audience", max_length=200)
    platform: str = Field(default="youtube", max_length=32)
    content_format: str = Field(default="short_form", max_length=32)
    priority: str = Field(default="medium", max_length=16)


class IdeaGenerateRequest(BaseModel):
    project_id: str
    topic: str | None = None
    count: int = Field(default=3, ge=3, le=6)


class IdeaScoreRequest(BaseModel):
    trend_score: float | None = Field(default=None, ge=0, le=100)
    demand_score: float | None = Field(default=None, ge=0, le=100)
    originality_score: float | None = Field(default=None, ge=0, le=100)
    hook_score: float | None = Field(default=None, ge=0, le=100)
    retention_score: float | None = Field(default=None, ge=0, le=100)
    packaging_score: float | None = Field(default=None, ge=0, le=100)
    feasibility_score: float | None = Field(default=None, ge=0, le=100)
    research_score: float | None = Field(default=None, ge=0, le=100)
    evidence_notes: dict[str, Any] = Field(default_factory=dict)


class IdeaApproveRequest(BaseModel):
    target_platforms: list[str] = Field(default_factory=lambda: ["youtube", "tiktok"])
    duration_seconds: int = Field(default=12, ge=5, le=60)
    language: str = Field(default="id", max_length=16)


class FactCheckClaimInput(BaseModel):
    claim: str = Field(min_length=3, max_length=1000)
    source_url: str | None = None
    source_date: str | None = None
    supporting_excerpt: str | None = None


class FactCheckRequest(BaseModel):
    claims: list[FactCheckClaimInput] = Field(min_length=1)


class StoryBlueprintRequest(BaseModel):
    hook_style: str = Field(default="curiosity_with_proof", max_length=64)
    target_duration_seconds: int = Field(default=45, ge=10, le=1800)


class PackagingGenerateRequest(BaseModel):
    count: int = Field(default=3, ge=3, le=5)


class RetentionReviewRequest(BaseModel):
    script_text: str | None = None
    duration_seconds: int = Field(default=45, ge=10, le=1800)


class RepurposeRequest(BaseModel):
    platforms: list[str] = Field(
        default_factory=lambda: ["youtube_shorts", "tiktok", "instagram_reels", "facebook_reels"]
    )


class MetricImportItem(BaseModel):
    project_id: str | None = None
    platform: str = "youtube"
    content_format: str = "short_form"
    video_id: str = Field(min_length=1, max_length=128)
    metric_type: str = Field(min_length=1, max_length=64)
    metric_value: float | None = None
    reporting_period: str = "28d"
    source: str = "authorized_import"


class AnalyticsSyncRequest(BaseModel):
    platform: str = Field(default="youtube", max_length=32)
    manual_metrics: list[MetricImportItem] = Field(default_factory=list)


class ExperimentCreateRequest(BaseModel):
    hypothesis: str = Field(min_length=5, max_length=1000)
    content_format: str = Field(default="short_form", max_length=32)
    audience: str = Field(default="General", max_length=128)
    variant: str = Field(min_length=2, max_length=128)
    measurement_period: str = Field(default="14d", max_length=64)
    success_metrics: list[str] = Field(default_factory=lambda: ["ctr", "avg_percentage_viewed", "shares"])


class CommunityAnalyzeRequest(BaseModel):
    platform: str = Field(default="youtube", max_length=32)
    project_id: str | None = None
    comments: list[str] = Field(min_length=1)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _loads(raw: str | None, fallback: Any) -> Any:
    if not raw:
        return fallback
    try:
        return json.loads(raw)
    except Exception:
        return fallback


async def _emit_growth_note(
    db: Session,
    sender_agent: str,
    receiver_agent: str,
    content: str,
    message_type: str = "progress_update",
    related_job_id: str | None = None,
) -> None:
    conv = get_or_create_conversation(
        db,
        title="Growth & Strategy Room",
        conversation_type="team",
        participant_ids=[sender_agent, receiver_agent],
        related_task_id=related_job_id,
    )
    await post_message(
        db,
        conversation=conv,
        sender_id=sender_agent,
        receiver_id=receiver_agent,
        content=content,
        message_type=message_type,
        related_task_id=related_job_id,
        animate_3d=False,
    )


async def _touch_agent(db: Session, agent_id: str, status_val: str, task_text: str) -> None:
    agent = db.get(OfficeAgent, agent_id)
    if agent:
        agent.status = status_val
        agent.current_task = task_text[:200]
        db.commit()
        db.refresh(agent)
        await ws_manager.broadcast("agent_updated", OfficeAgentOut.from_orm_agent(agent).model_dump(mode="json"))


def _serialize_project(p: ContentProject) -> dict[str, Any]:
    return {
        "id": p.id,
        "title": p.title,
        "niche": p.niche,
        "target_audience": p.target_audience,
        "platform": p.platform,
        "content_format": p.content_format,
        "status": p.status,
        "priority": p.priority,
        "production_job_id": p.production_job_id,
        "story_blueprint": _loads(p.story_blueprint_json, None),
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "updated_at": p.updated_at.isoformat() if p.updated_at else None,
    }


def _serialize_trend(t: TrendReport) -> dict[str, Any]:
    return {
        "id": t.id,
        "topic": t.topic,
        "niche": t.niche,
        "platform": t.platform,
        "region": t.region,
        "source_name": t.source_name,
        "source_url": t.source_url,
        "source_date": t.source_date,
        "observed_at": t.observed_at.isoformat() if t.observed_at else None,
        "trend_direction": t.trend_direction,
        "confidence": t.confidence,
        "is_incomplete": bool(t.is_incomplete),
        "report_data": _loads(t.report_data, {}),
    }


def _serialize_audience(a: AudienceInsight) -> dict[str, Any]:
    return {
        "id": a.id,
        "segment": a.segment,
        "interest": a.interest,
        "audience_problem": a.audience_problem,
        "content_need": a.content_need,
        "source_reference": a.source_reference,
        "confidence": a.confidence,
        "profile": _loads(a.profile_json, {}),
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


def _serialize_competitor(c: CompetitorAnalysis) -> dict[str, Any]:
    return {
        "id": c.id,
        "channel_name": c.channel_name,
        "platform": c.platform,
        "topic": c.topic,
        "observed_metrics": _loads(c.observed_metrics, {}),
        "content_gap": c.content_gap,
        "analyzed_at": c.analyzed_at.isoformat() if c.analyzed_at else None,
    }


def _serialize_idea(i: ContentIdea, latest_score: OpportunityScore | None = None) -> dict[str, Any]:
    return {
        "id": i.id,
        "project_id": i.project_id,
        "concept": i.concept,
        "creative_angle": i.creative_angle,
        "target_audience": i.target_audience,
        "format": i.format,
        "recommendation": i.recommendation,
        "brief": _loads(i.brief_json, {}),
        "status": i.status,
        "latest_score": _serialize_score(latest_score) if latest_score else None,
        "created_at": i.created_at.isoformat() if i.created_at else None,
    }


def _serialize_score(s: OpportunityScore) -> dict[str, Any]:
    return {
        "id": s.id,
        "idea_id": s.idea_id,
        "trend_score": s.trend_score,
        "demand_score": s.demand_score,
        "originality_score": s.originality_score,
        "hook_score": s.hook_score,
        "retention_score": s.retention_score,
        "packaging_score": s.packaging_score,
        "feasibility_score": s.feasibility_score,
        "research_score": s.research_score,
        "total_score": s.total_score,
        "classification": s.classification,
        "scoring_version": s.scoring_version,
        "evidence": _loads(s.evidence, {}),
        "confidence": s.confidence,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


def _serialize_fact(f: FactCheck) -> dict[str, Any]:
    return {
        "id": f.id,
        "project_id": f.project_id,
        "claim": f.claim,
        "source_url": f.source_url,
        "source_date": f.source_date,
        "verification_status": f.verification_status,
        "confidence": f.confidence,
        "notes": f.notes,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


def _serialize_packaging(p: PackagingVariant) -> dict[str, Any]:
    return {
        "id": p.id,
        "project_id": p.project_id,
        "title": p.title,
        "thumbnail_asset_id": p.thumbnail_asset_id,
        "design_description": p.design_description,
        "metadata": _loads(p.metadata_json, {}),
        "version": p.version,
        "status": p.status,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def _serialize_retention(r: RetentionReview) -> dict[str, Any]:
    return {
        "id": r.id,
        "project_id": r.project_id,
        "timestamp": r.timestamp,
        "observation": r.observation,
        "recommendation": r.recommendation,
        "severity": r.severity,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def _serialize_repurposed(r: RepurposedPackage) -> dict[str, Any]:
    return {
        "id": r.id,
        "project_id": r.project_id,
        "platform": r.platform,
        "clip_title": r.clip_title,
        "aspect_ratio": r.aspect_ratio,
        "duration_seconds": r.duration_seconds,
        "package": _loads(r.package_json, {}),
        "status": r.status,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def _serialize_community(c: CommunityInsight) -> dict[str, Any]:
    return {
        "id": c.id,
        "project_id": c.project_id,
        "platform": c.platform,
        "topic": c.topic,
        "sentiment_category": c.sentiment_category,
        "audience_question": c.audience_question,
        "frequency": c.frequency,
        "recommended_action": c.recommended_action,
        "analyzed_at": c.analyzed_at.isoformat() if c.analyzed_at else None,
    }


def _serialize_experiment(e: StrategyExperiment) -> dict[str, Any]:
    return {
        "id": e.id,
        "hypothesis": e.hypothesis,
        "content_format": e.content_format,
        "audience": e.audience,
        "variant": e.variant,
        "measurement_period": e.measurement_period,
        "success_metrics": _loads(e.success_metrics, []),
        "results": _loads(e.results_json, None),
        "confidence": e.confidence,
        "recommendation": e.recommendation,
        "status": e.status,
        "created_at": e.created_at.isoformat() if e.created_at else None,
    }


# ---------------------------------------------------------------------------
# Intelligence Endpoints
# ---------------------------------------------------------------------------


@router.get("/intelligence/trends")
def list_trends(limit: int = 30, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(TrendReport).order_by(TrendReport.observed_at.desc()).limit(max(1, min(limit, 100))).all()
    return [_serialize_trend(r) for r in rows]


@router.post("/intelligence/trends/scan", status_code=status.HTTP_201_CREATED)
async def trigger_trend_scan(
    payload: TrendScanRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    await _touch_agent(db, "trend-scout", "busy", f"Scanning public trends: {payload.niche}")
    rows = scan_trends(
        db,
        niche=payload.niche,
        platform=payload.platform,
        region=payload.region,
        seed_topics=payload.seed_topics,
        allow_network=payload.allow_network,
    )
    await _touch_agent(db, "trend-scout", "active", f"Collected {len(rows)} trend signal(s) for {payload.niche}")
    await _emit_growth_note(
        db,
        sender_agent="trend-scout",
        receiver_agent="viral-strategist",
        content=f"Sinyal tren untuk '{payload.niche}' ({payload.platform}) selesai dipindai: {len(rows)} laporan siap dianalisis.",
        message_type="report",
    )
    return [_serialize_trend(r) for r in rows]


@router.get("/intelligence/audience")
def list_audience_insights(limit: int = 30, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(AudienceInsight).order_by(AudienceInsight.created_at.desc()).limit(max(1, min(limit, 100))).all()
    return [_serialize_audience(r) for r in rows]


@router.post("/intelligence/audience/analyze", status_code=status.HTTP_201_CREATED)
async def trigger_audience_analysis(
    payload: AudienceAnalyzeRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    await _touch_agent(db, "audience-intel", "busy", f"Analyzing audience segment: {payload.segment}")
    row = analyze_audience(
        db,
        segment=payload.segment,
        niche=payload.niche,
        observed_questions=payload.observed_questions,
        pain_points=payload.pain_points,
        source_reference=payload.source_reference,
    )
    await _touch_agent(db, "audience-intel", "active", f"Profile ready: {payload.segment}")
    await _emit_growth_note(
        db,
        sender_agent="audience-intel",
        receiver_agent="viral-strategist",
        content=f"Profil audiens '{payload.segment}' siap: fokus kebutuhan utama adalah {row.content_need[:120]}",
        message_type="report",
    )
    return _serialize_audience(row)


@router.get("/intelligence/competitors")
def list_competitors(limit: int = 30, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(CompetitorAnalysis).order_by(CompetitorAnalysis.analyzed_at.desc()).limit(max(1, min(limit, 100))).all()
    return [_serialize_competitor(r) for r in rows]


@router.post("/intelligence/competitors/analyze", status_code=status.HTTP_201_CREATED)
async def trigger_competitor_analysis(
    payload: CompetitorAnalyzeRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    row = analyze_competitor(
        db,
        channel_name=payload.channel_name,
        platform=payload.platform,
        topic=payload.topic,
        observed_metrics=payload.observed_metrics,
        notes=payload.notes,
    )
    return _serialize_competitor(row)


# ---------------------------------------------------------------------------
# Content Projects, Ideas, Scoring, Fact-Check, Story, Packaging, Retention, Repurpose
# ---------------------------------------------------------------------------


@router.get("/content/projects")
def list_content_projects(limit: int = 50, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(ContentProject).order_by(ContentProject.created_at.desc()).limit(max(1, min(limit, 100))).all()
    return [_serialize_project(r) for r in rows]


@router.post("/content/projects", status_code=status.HTTP_201_CREATED)
async def create_content_project(
    payload: ContentProjectCreate,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    project = ContentProject(
        title=payload.title.strip(),
        niche=payload.niche.strip(),
        target_audience=payload.target_audience.strip(),
        platform=payload.platform.strip().lower(),
        content_format=payload.content_format.strip().lower(),
        priority=payload.priority.strip().lower(),
        status="ideation",
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return _serialize_project(project)


@router.get("/content/ideas")
def list_content_ideas(project_id: str | None = None, limit: int = 50, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    q = db.query(ContentIdea)
    if project_id:
        q = q.filter(ContentIdea.project_id == project_id)
    ideas = q.order_by(ContentIdea.created_at.desc()).limit(max(1, min(limit, 100))).all()
    result: list[dict[str, Any]] = []
    for idea in ideas:
        latest = (
            db.query(OpportunityScore)
            .filter(OpportunityScore.idea_id == idea.id)
            .order_by(OpportunityScore.created_at.desc())
            .first()
        )
        result.append(_serialize_idea(idea, latest))
    return result


@router.post("/content/ideas/generate", status_code=status.HTTP_201_CREATED)
async def trigger_idea_generation(
    payload: IdeaGenerateRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    project = db.get(ContentProject, payload.project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content project not found.")
    await _touch_agent(db, "viral-strategist", "busy", f"Generating angles for {project.title}")
    ideas = generate_content_ideas(db, project=project, topic=payload.topic, count=payload.count)
    await _touch_agent(db, "viral-strategist", "active", f"Generated {len(ideas)} creative angles")
    await _emit_growth_note(
        db,
        sender_agent="viral-strategist",
        receiver_agent="ai-director",
        content=f"Saya telah menyiapkan {len(ideas)} sudut konten berbeda untuk '{project.title}'. Siap masuk tahap Opportunity Scoring.",
        message_type="report",
    )
    return [_serialize_idea(i) for i in ideas]


@router.post("/content/ideas/{idea_id}/score", status_code=status.HTTP_201_CREATED)
async def trigger_idea_scoring(
    idea_id: str,
    payload: IdeaScoreRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    idea = db.get(ContentIdea, idea_id)
    if idea is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content idea not found.")
    inputs = {
        "trend_score": payload.trend_score,
        "demand_score": payload.demand_score,
        "originality_score": payload.originality_score,
        "hook_score": payload.hook_score,
        "retention_score": payload.retention_score,
        "packaging_score": payload.packaging_score,
        "feasibility_score": payload.feasibility_score,
        "research_score": payload.research_score,
    }
    score_row = score_content_idea(db, idea=idea, inputs=inputs, evidence_notes=payload.evidence_notes)
    await _emit_growth_note(
        db,
        sender_agent="viral-strategist",
        receiver_agent="ai-director",
        content=f"Opportunity Score untuk '{idea.concept}': {score_row.total_score}/100 ({score_row.classification}, confidence {int(score_row.confidence * 100)}%).",
        message_type="report",
    )
    return _serialize_score(score_row)


@router.post("/content/ideas/{idea_id}/approve")
async def trigger_idea_approval(
    idea_id: str,
    payload: IdeaApproveRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    idea = db.get(ContentIdea, idea_id)
    if idea is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content idea not found.")
    approved_idea, project, job = approve_idea_and_handoff(
        db,
        idea=idea,
        target_platforms=payload.target_platforms,
        duration_seconds=payload.duration_seconds,
        language=payload.language,
    )
    await _touch_agent(db, "script-agent", "active", f"Received approved brief: {job.title}")
    await _emit_growth_note(
        db,
        sender_agent="ai-director",
        receiver_agent="script-agent",
        content=f"Ide '{approved_idea.concept}' disetujui dan resmi masuk Production Pipeline (Job {job.id}). Silakan susun naskah berdasarkan brief yang sudah diteruskan.",
        message_type="instruction",
        related_job_id=job.id,
    )
    job_out = ProductionJobOut.from_orm_job(job).model_dump(mode="json")
    await ws_manager.broadcast("job_updated", job_out)
    return {
        "idea": _serialize_idea(approved_idea),
        "project": _serialize_project(project),
        "production_job": job_out,
    }


@router.post("/content/{project_id}/fact-check", status_code=status.HTTP_201_CREATED)
async def trigger_fact_check(
    project_id: str,
    payload: FactCheckRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    project = db.get(ContentProject, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content project not found.")
    await _touch_agent(db, "fact-checker", "busy", f"Verifying {len(payload.claims)} claim(s)")
    rows = fact_check_project_claims(
        db,
        project=project,
        claims=[c.model_dump() for c in payload.claims],
    )
    unverified_count = sum(1 for r in rows if r.verification_status == "unverified")
    await _touch_agent(db, "fact-checker", "active", f"Checked {len(rows)} claim(s), {unverified_count} unverified")
    await _emit_growth_note(
        db,
        sender_agent="fact-checker",
        receiver_agent="script-agent",
        content=f"Verifikasi fakta untuk '{project.title}' selesai: {len(rows) - unverified_count} didukung sumber, {unverified_count} belum terverifikasi.",
        message_type="review",
    )
    return [_serialize_fact(r) for r in rows]


@router.get("/content/{project_id}/fact-checks")
def list_fact_checks(project_id: str, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(FactCheck).filter(FactCheck.project_id == project_id).order_by(FactCheck.created_at.desc()).all()
    return [_serialize_fact(r) for r in rows]


@router.post("/content/{project_id}/story-blueprint", status_code=status.HTTP_201_CREATED)
async def trigger_story_blueprint(
    project_id: str,
    payload: StoryBlueprintRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    project = db.get(ContentProject, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content project not found.")
    await _touch_agent(db, "hook-architect", "busy", f"Designing 10-beat blueprint: {project.title}")
    blueprint = generate_story_blueprint(
        db,
        project=project,
        hook_style=payload.hook_style,
        target_duration_seconds=payload.target_duration_seconds,
    )
    await _touch_agent(db, "hook-architect", "active", f"Blueprint ready for {project.title}")
    await _emit_growth_note(
        db,
        sender_agent="hook-architect",
        receiver_agent="script-agent",
        content=f"Blueprint 10-beat dan 3 variasi opening hook untuk '{project.title}' sudah siap digunakan.",
        message_type="report",
    )
    return blueprint


@router.post("/content/{project_id}/packaging/generate", status_code=status.HTTP_201_CREATED)
async def trigger_packaging_generation(
    project_id: str,
    payload: PackagingGenerateRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    project = db.get(ContentProject, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content project not found.")
    await _touch_agent(db, "thumbnail-designer", "busy", f"Designing packaging for {project.title}")
    rows = generate_packaging_variants(db, project=project, count=payload.count)
    await _touch_agent(db, "thumbnail-designer", "active", f"Prepared {len(rows)} packaging variants")
    await _emit_growth_note(
        db,
        sender_agent="thumbnail-designer",
        receiver_agent="ai-director",
        content=f"Saya telah menyiapkan {len(rows)} konsep judul & thumbnail untuk '{project.title}'. Catatan: seluruh konsep adalah usulan desain (belum melalui A/B test live).",
        message_type="report",
    )
    return [_serialize_packaging(r) for r in rows]


@router.get("/content/{project_id}/packaging")
def list_packaging_variants(project_id: str, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = (
        db.query(PackagingVariant)
        .filter(PackagingVariant.project_id == project_id)
        .order_by(PackagingVariant.version.asc())
        .all()
    )
    return [_serialize_packaging(r) for r in rows]


@router.post("/content/{project_id}/retention/review", status_code=status.HTTP_201_CREATED)
async def trigger_retention_review(
    project_id: str,
    payload: RetentionReviewRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    project = db.get(ContentProject, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content project not found.")
    await _touch_agent(db, "retention-editor", "busy", f"Reviewing pacing: {project.title}")
    rows = review_project_retention(
        db,
        project=project,
        script_text=payload.script_text,
        duration_seconds=payload.duration_seconds,
    )
    await _touch_agent(db, "retention-editor", "active", f"Issued {len(rows)} editorial retention notes")
    await _emit_growth_note(
        db,
        sender_agent="retention-editor",
        receiver_agent="video-team",
        content=f"Ulasan editorial retensi (30 detik pertama & ritme visual) untuk '{project.title}' selesai dengan {len(rows)} catatan.",
        message_type="review",
    )
    return [_serialize_retention(r) for r in rows]


@router.get("/content/{project_id}/retention")
def list_retention_reviews(project_id: str, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(RetentionReview).filter(RetentionReview.project_id == project_id).all()
    return [_serialize_retention(r) for r in rows]


@router.post("/content/{project_id}/repurpose", status_code=status.HTTP_201_CREATED)
async def trigger_repurpose(
    project_id: str,
    payload: RepurposeRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    project = db.get(ContentProject, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content project not found.")
    await _touch_agent(db, "content-repurposer", "busy", f"Repurposing {project.title}")
    rows = repurpose_project_for_short_form(db, project=project, platforms=payload.platforms)
    await _touch_agent(db, "content-repurposer", "active", f"Created {len(rows)} short-form packages")
    await _emit_growth_note(
        db,
        sender_agent="content-repurposer",
        receiver_agent="youtube-bot",
        content=f"{len(rows)} paket adaptasi short-form untuk '{project.title}' siap diteruskan setelah persetujuan manusia.",
        message_type="report",
    )
    return [_serialize_repurposed(r) for r in rows]


@router.get("/content/{project_id}/repurposed")
def list_repurposed(project_id: str, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(RepurposedPackage).filter(RepurposedPackage.project_id == project_id).all()
    return [_serialize_repurposed(r) for r in rows]


# ---------------------------------------------------------------------------
# Growth Analytics, Experiments & Community Endpoints
# ---------------------------------------------------------------------------


@router.get("/growth/overview")
def growth_overview(db: Session = Depends(get_db)) -> dict[str, Any]:
    return get_growth_overview(db)


@router.get("/growth/videos")
def growth_videos(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return get_video_performance(db)


@router.get("/growth/reports")
def growth_reports(db: Session = Depends(get_db)) -> dict[str, Any]:
    return get_growth_reports(db)


@router.post("/growth/analytics/sync")
async def sync_analytics(
    payload: AnalyticsSyncRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    if payload.manual_metrics:
        stored = import_platform_metrics(db, [m.model_dump() for m in payload.manual_metrics])
        await _touch_agent(db, "growth-analytics", "active", f"Imported {len(stored)} verified metric record(s)")
        return {
            "platform": payload.platform,
            "status": "imported",
            "synced_records": len(stored),
            "message": f"{len(stored)} metrik resmi berhasil diimpor dan dipisahkan berdasarkan format.",
        }
    return sync_authorized_platform_analytics(db, platform=payload.platform)


@router.get("/growth/experiments")
def list_experiments(limit: int = 30, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(StrategyExperiment).order_by(StrategyExperiment.created_at.desc()).limit(max(1, min(limit, 100))).all()
    return [_serialize_experiment(r) for r in rows]


@router.post("/growth/experiments", status_code=status.HTTP_201_CREATED)
async def trigger_create_experiment(
    payload: ExperimentCreateRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> dict[str, Any]:
    row = create_experiment(
        db,
        hypothesis=payload.hypothesis,
        content_format=payload.content_format,
        audience=payload.audience,
        variant=payload.variant,
        measurement_period=payload.measurement_period,
        success_metrics=payload.success_metrics,
    )
    return _serialize_experiment(row)


@router.get("/community/insights")
def list_community_insights(limit: int = 40, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.query(CommunityInsight).order_by(CommunityInsight.analyzed_at.desc()).limit(max(1, min(limit, 100))).all()
    return [_serialize_community(r) for r in rows]


@router.post("/community/analyze", status_code=status.HTTP_201_CREATED)
async def trigger_community_analysis(
    payload: CommunityAnalyzeRequest,
    db: Session = Depends(get_db),
    _operator: OperatorUser = Depends(get_current_operator),
) -> list[dict[str, Any]]:
    await _touch_agent(db, "community-agent", "busy", f"Clustering {len(payload.comments)} comment(s)")
    rows = analyze_community_comments(
        db,
        comments=payload.comments,
        platform=payload.platform,
        project_id=payload.project_id,
    )
    await _touch_agent(db, "community-agent", "active", f"Extracted {len(rows)} community insight cluster(s)")
    await _emit_growth_note(
        db,
        sender_agent="community-agent",
        receiver_agent="ai-director",
        content=f"Analisis {len(payload.comments)} komentar ({payload.platform}) menghasilkan {len(rows)} klaster insight & draf respons (menunggu persetujuan manusia).",
        message_type="report",
    )
    return [_serialize_community(r) for r in rows]
