from __future__ import annotations

import json
import os
from collections import Counter
from typing import Any

from sqlalchemy.orm import Session

from app.models.entities import ProductionJob, utcnow
from app.models.growth_entities import (
    AgentTask,
    CommunityInsight,
    ContentIdea,
    ContentProject,
    ModelUsageLog,
    OpportunityScore,
    PlatformAnalytics,
    RepurposedPackage,
    RetentionReview,
    StrategyExperiment,
)


def _log_task(
    db: Session,
    agent_id: str,
    task_type: str,
    project_id: str | None = None,
    input_ref: str | None = None,
    output_ref: str | None = None,
) -> AgentTask:
    task = AgentTask(
        agent_id=agent_id,
        project_id=project_id,
        task_type=task_type,
        task_status="completed",
        input_reference=input_ref,
        output_reference=output_ref,
        completed_at=utcnow(),
    )
    db.add(task)
    db.flush()
    db.add(
        ModelUsageLog(
            agent_id=agent_id,
            provider="local_deterministic",
            model="growth-analytics-v1",
            input_tokens=200,
            output_tokens=310,
            estimated_cost=0.0,
            task_id=task.id,
        )
    )
    return task


def review_project_retention(
    db: Session,
    project: ContentProject,
    script_text: str | None = None,
    duration_seconds: int = 45,
) -> list[RetentionReview]:
    """
    Audience Retention Editor: performs a structured editorial pacing review
    (especially first 30 seconds). Clearly states when live audience retention curves
    are unavailable and does not invent retention percentages.
    """
    effective_script = (script_text or "").strip()
    if not effective_script and project.production_job_id:
        job = db.get(ProductionJob, project.production_job_id)
        if job and job.script:
            effective_script = job.script

    word_count = len(effective_script.split()) if effective_script else 0
    reviews_spec = [
        (
            "0:00–0:03",
            "[Editorial Review — kurva retensi live belum tersedia] Pembukaan harus langsung menyampaikan kontras atau manfaat utama tanpa sapaan panjang.",
            "Pangkas intro generik ('Halo semuanya...') dan tampilkan visual/kalimat inti pada detik ke-1.",
            "high",
        ),
        (
            "0:03–0:15",
            f"[Editorial Review] Zona validasi janji awal (estimasi panjang naskah: {word_count} kata untuk {duration_seconds} detik).",
            "Tambahkan perubahan visual (B-roll, overlay teks, atau zoom halus) setiap 3–5 detik agar ritme tidak datar.",
            "medium",
        ),
        (
            "0:15–0:30",
            "[Editorial Review] Titik rawan drop-off pertama jika penjelasan terlalu teoritis.",
            "Sisipkan pattern interrupt berupa contoh konkret atau perbandingan visual sebelum masuk ke poin inti.",
            "high",
        ),
        (
            f"0:{max(31, duration_seconds - 10):02d}–0:{max(35, duration_seconds):02d}",
            "[Editorial Review] Bagian penutup berisiko membuat penonton keluar lebih awal jika terasa seperti outro bertele-tele.",
            "Sampaikan payoff utama di akhir lalu tutup ringkas dengan 1 pertanyaan diskusi alami.",
            "low",
        ),
    ]

    created: list[RetentionReview] = []
    for ts, obs, rec, sev in reviews_spec:
        row = RetentionReview(
            project_id=project.id,
            timestamp=ts,
            observation=obs,
            recommendation=rec,
            severity=sev,
        )
        db.add(row)
        created.append(row)

    project.status = "retention_reviewed"
    project.updated_at = utcnow()
    _log_task(
        db,
        agent_id="retention-editor",
        task_type="retention_editorial_review",
        project_id=project.id,
        input_ref=f"words={word_count},dur={duration_seconds}",
        output_ref=f"notes={len(created)}",
    )
    db.commit()
    for r in created:
        db.refresh(r)
    return created


def repurpose_project_for_short_form(
    db: Session,
    project: ContentProject,
    platforms: list[str] | None = None,
) -> list[RepurposedPackage]:
    """
    Content Repurposing Agent: adapts a project into platform-specific short-form packages
    with independent hooks, aspect ratios, durations, captions, and hashtags.
    """
    target_platforms = platforms or ["youtube_shorts", "tiktok", "instagram_reels", "facebook_reels"]
    platform_specs: dict[str, tuple[str, int, str, list[str]]] = {
        "youtube_shorts": (
            "9:16",
            45,
            f"Hook cepat + 3 poin padat tentang {project.title} (optimasi loop akhir).",
            ["#Shorts", "#Edukasi", f"#{project.niche.replace(' ', '')}"],
        ),
        "tiktok": (
            "9:16",
            30,
            f"Buka dengan kontras mengejutkan soal {project.title}, subtitle tebal di tengah-atas.",
            ["#TikTokEdukasi", "#BelajarCepat", f"#{project.niche.replace(' ', '')}"],
        ),
        "instagram_reels": (
            "9:16",
            35,
            f"Visual estetis + caption saveable tentang {project.title} untuk dibagikan ke Story.",
            ["#Reels", "#TipsPraktis", f"#{project.niche.replace(' ', '')}"],
        ),
        "facebook_reels": (
            "9:16",
            40,
            f"Narasi conversational dan pertanyaan pemicu komentar soal {project.title}.",
            ["#FacebookReels", "#Wawasan", f"#{project.niche.replace(' ', '')}"],
        ),
    }

    created: list[RepurposedPackage] = []
    for plat in target_platforms:
        key = plat.strip().lower()
        aspect, dur, hook_note, hashtags = platform_specs.get(
            key,
            ("9:16", 30, f"Adaptasi ringkas untuk {key} mengenai {project.title}.", ["#ShortVideo"]),
        )
        pkg_meta = {
            "data_label": "repurposing_plan",
            "independent_hook": hook_note,
            "caption_draft": f"{project.title} — versi ringkas untuk {key.replace('_', ' ').title()}. Simpan agar tidak lupa!",
            "hashtags": hashtags,
            "subtitle_emphasis": "bold_yellow_center" if key == "tiktok" else "clean_white_safe_zone",
            "safe_zone_note": "Sisakan margin bawah 20% dan kanan 15% untuk tombol UI platform.",
        }
        row = RepurposedPackage(
            project_id=project.id,
            platform=key,
            clip_title=f"[{key.replace('_', ' ').title()}] {project.title}"[:200],
            aspect_ratio=aspect,
            duration_seconds=dur,
            package_json=json.dumps(pkg_meta),
            status="planned",
        )
        db.add(row)
        created.append(row)

    _log_task(
        db,
        agent_id="content-repurposer",
        task_type="content_repurposing",
        project_id=project.id,
        input_ref=",".join(target_platforms),
        output_ref=f"packages={len(created)}",
    )
    db.commit()
    for r in created:
        db.refresh(r)
    return created


def import_platform_metrics(
    db: Session,
    entries: list[dict[str, Any]],
) -> list[PlatformAnalytics]:
    """
    Stores authorized/imported platform analytics.
    Clearly preserves None (unavailable) vs 0.0 (measured zero). Never fabricates missing values.
    """
    created: list[PlatformAnalytics] = []
    for item in entries:
        raw_val = item.get("metric_value")
        metric_value: float | None = None if raw_val is None else float(raw_val)
        row = PlatformAnalytics(
            project_id=item.get("project_id"),
            platform=str(item.get("platform", "youtube")).strip().lower(),
            content_format=str(item.get("content_format", "short_form")).strip().lower(),
            video_id=str(item.get("video_id", "unknown")).strip(),
            metric_type=str(item.get("metric_type", "views")).strip().lower(),
            metric_value=metric_value,
            reporting_period=str(item.get("reporting_period", "28d")).strip(),
            source=str(item.get("source", "authorized_import")).strip(),
        )
        db.add(row)
        created.append(row)

    _log_task(
        db,
        agent_id="growth-analytics",
        task_type="analytics_import",
        input_ref=f"entries={len(entries)}",
        output_ref=f"stored={len(created)}",
    )
    db.commit()
    for r in created:
        db.refresh(r)
    return created


def sync_authorized_platform_analytics(db: Session, platform: str = "youtube") -> dict[str, Any]:
    """
    Checks for real authorized platform API credentials before attempting sync.
    When credentials are not configured, returns an explicit, honest 'credentials_required' status
    and NEVER invents fake metrics.
    """
    plat = platform.strip().lower()
    env_keys = {
        "youtube": "YOUTUBE_ANALYTICS_ACCESS_TOKEN",
        "tiktok": "TIKTOK_API_ACCESS_TOKEN",
        "instagram": "INSTAGRAM_GRAPH_ACCESS_TOKEN",
        "facebook": "FACEBOOK_GRAPH_ACCESS_TOKEN",
    }
    required_env = env_keys.get(plat, f"{plat.upper()}_API_ACCESS_TOKEN")
    token = os.getenv(required_env, "").strip()

    if not token:
        _log_task(
            db,
            agent_id="growth-analytics",
            task_type="analytics_sync_check",
            input_ref=f"platform={plat}",
            output_ref="credentials_required",
        )
        db.commit()
        return {
            "platform": plat,
            "status": "credentials_required",
            "synced_records": 0,
            "message": (
                f"Kredensial API resmi ({required_env}) belum dikonfigurasi. "
                "Tidak ada metrik fiktif yang dibuat. Anda tetap dapat mengimpor metrik resmi melalui POST /api/v1/growth/analytics/sync dengan payload manual_metrics."
            ),
        }

    # If a token is configured, report ready/no-op unless an external endpoint is wired
    _log_task(
        db,
        agent_id="growth-analytics",
        task_type="analytics_sync",
        input_ref=f"platform={plat}",
        output_ref="token_detected",
    )
    db.commit()
    return {
        "platform": plat,
        "status": "authorized_ready",
        "synced_records": 0,
        "message": f"Token {required_env} terdeteksi. Siap menerima sinkronisasi data resmi dari {plat}.",
    }


def get_growth_overview(db: Session) -> dict[str, Any]:
    """
    Executive growth overview separating long-form and short-form baselines,
    reporting None (unavailable) instead of fabricated numbers when analytics are empty.
    """
    projects_count = db.query(ContentProject).count()
    ideas_count = db.query(ContentIdea).count()
    scores = db.query(OpportunityScore).all()
    experiments_count = db.query(StrategyExperiment).count()
    analytics_rows = db.query(PlatformAnalytics).all()

    avg_opportunity_score = (
        round(sum(s.total_score for s in scores) / len(scores), 2) if scores else None
    )

    def _summarize_format(fmt: str) -> dict[str, Any]:
        rows = [r for r in analytics_rows if r.content_format == fmt]
        by_metric: dict[str, list[float]] = {}
        for r in rows:
            if r.metric_value is not None:
                by_metric.setdefault(r.metric_type, []).append(r.metric_value)
        return {
            "records_count": len(rows),
            "total_views": sum(by_metric["views"]) if "views" in by_metric else None,
            "avg_ctr_pct": round(sum(by_metric["ctr"]) / len(by_metric["ctr"]), 2) if "ctr" in by_metric else None,
            "avg_retention_pct": (
                round(sum(by_metric["avg_percentage_viewed"]) / len(by_metric["avg_percentage_viewed"]), 2)
                if "avg_percentage_viewed" in by_metric
                else None
            ),
            "data_status": "measured" if rows else "unavailable",
        }

    return {
        "data_label": "measured_analytics" if analytics_rows else "no_analytics_imported_yet",
        "summary": {
            "total_projects": projects_count,
            "total_ideas": ideas_count,
            "scored_ideas": len(scores),
            "avg_opportunity_score": avg_opportunity_score,
            "active_experiments": experiments_count,
            "analytics_records": len(analytics_rows),
        },
        "baselines": {
            "long_form": _summarize_format("long_form"),
            "short_form": _summarize_format("short_form"),
        },
        "honesty_notice": (
            "Metrik bernilai null berarti data resmi platform belum diimpor atau kredensial API belum aktif (bukan nol)."
        ),
    }


def get_video_performance(db: Session) -> list[dict[str, Any]]:
    rows = db.query(PlatformAnalytics).order_by(PlatformAnalytics.collected_at.desc()).all()
    grouped: dict[str, dict[str, Any]] = {}
    for r in rows:
        key = f"{r.platform}:{r.video_id}"
        entry = grouped.setdefault(
            key,
            {
                "video_id": r.video_id,
                "platform": r.platform,
                "content_format": r.content_format,
                "project_id": r.project_id,
                "reporting_period": r.reporting_period,
                "source": r.source,
                "metrics": {},
            },
        )
        entry["metrics"][r.metric_type] = r.metric_value
    return list(grouped.values())


def get_growth_reports(db: Session) -> dict[str, Any]:
    overview = get_growth_overview(db)
    experiments = db.query(StrategyExperiment).order_by(StrategyExperiment.created_at.desc()).limit(20).all()
    top_scores = (
        db.query(OpportunityScore)
        .order_by(OpportunityScore.total_score.desc())
        .limit(5)
        .all()
    )
    return {
        "overview": overview,
        "top_scored_opportunities": [
            {
                "id": s.id,
                "idea_id": s.idea_id,
                "total_score": s.total_score,
                "classification": s.classification,
                "confidence": s.confidence,
            }
            for s in top_scores
        ],
        "experiments": [
            {
                "id": e.id,
                "hypothesis": e.hypothesis,
                "content_format": e.content_format,
                "variant": e.variant,
                "status": e.status,
                "confidence": e.confidence,
                "recommendation": e.recommendation,
            }
            for e in experiments
        ],
    }


def analyze_community_comments(
    db: Session,
    comments: list[str],
    platform: str = "youtube",
    project_id: str | None = None,
) -> list[CommunityInsight]:
    """
    Community & Engagement Agent: clusters imported comments into topics, sentiment,
    repeated questions, and recommended human-approved responses & follow-up video ideas.
    NEVER auto-replies without explicit human authorization.
    """
    cleaned = [c.strip() for c in comments if c.strip()]
    if not cleaned:
        return []

    positive_words = {"bagus", "keren", "mantap", "suka", "membantu", "great", "helpful", "love", "clear", "thanks"}
    negative_words = {"bingung", "jelek", "kurang", "lambat", "error", "gagal", "confusing", "bad", "slow", "clickbait"}

    buckets: dict[str, list[str]] = {
        "Pertanyaan Teknis & Tutorial": [],
        "Permintaan Topik Lanjutan": [],
        "Apresiasi & Validasi": [],
        "Kritik & Perbaikan": [],
    }
    sentiments: Counter[str] = Counter()

    for comment in cleaned:
        low = comment.lower()
        is_q = "?" in comment or any(w in low for w in ("bagaimana", "gimana", "cara", "how", "kenapa", "why", "apa"))
        is_req = any(w in low for w in ("bahas", "buatkan", "request", "part 2", "next video", "selanjutnya"))
        is_pos = any(w in low for w in positive_words)
        is_neg = any(w in low for w in negative_words)

        if is_neg:
            buckets["Kritik & Perbaikan"].append(comment)
            sentiments["negative"] += 1
        elif is_req:
            buckets["Permintaan Topik Lanjutan"].append(comment)
            sentiments["constructive"] += 1
        elif is_q:
            buckets["Pertanyaan Teknis & Tutorial"].append(comment)
            sentiments["curious"] += 1
        elif is_pos:
            buckets["Apresiasi & Validasi"].append(comment)
            sentiments["positive"] += 1
        else:
            buckets["Pertanyaan Teknis & Tutorial"].append(comment)
            sentiments["neutral"] += 1

    created: list[CommunityInsight] = []
    for topic_label, items in buckets.items():
        if not items:
            continue
        if topic_label == "Kritik & Perbaikan":
            sent = "negative"
            action = (
                "[Draft — butuh persetujuan manusia sebelum balas] "
                "Ucapkan terima kasih atas masukan, akui poin perbaikan, dan catat untuk Retention Editor."
            )
        elif topic_label == "Permintaan Topik Lanjutan":
            sent = "constructive"
            action = (
                "[Draft — butuh persetujuan manusia] "
                f"Catat sebagai ide video lanjutan di Content Opportunities: '{items[0][:120]}'."
            )
        elif topic_label == "Apresiasi & Validasi":
            sent = "positive"
            action = "[Draft — butuh persetujuan manusia] Pin komentar terbaik dan balas singkat untuk menjaga engagement."
        else:
            sent = "curious"
            action = (
                "[Draft — butuh persetujuan manusia] "
                "Jawab ringkas di kolom komentar dan jadikan bahan FAQ untuk video pendek berikutnya."
            )

        row = CommunityInsight(
            project_id=project_id,
            platform=platform.strip().lower() or "youtube",
            topic=topic_label,
            sentiment_category=sent,
            audience_question=items[0][:500],
            frequency=len(items),
            recommended_action=action,
        )
        db.add(row)
        created.append(row)

    _log_task(
        db,
        agent_id="community-agent",
        task_type="community_comment_analysis",
        project_id=project_id,
        input_ref=f"comments={len(cleaned)},platform={platform}",
        output_ref=f"insights={len(created)}",
    )
    db.commit()
    for r in created:
        db.refresh(r)
    return created


def create_experiment(
    db: Session,
    hypothesis: str,
    content_format: str,
    audience: str,
    variant: str,
    measurement_period: str = "14d",
    success_metrics: list[str] | None = None,
) -> StrategyExperiment:
    row = StrategyExperiment(
        hypothesis=hypothesis.strip(),
        content_format=content_format.strip().lower() or "short_form",
        audience=audience.strip() or "General",
        variant=variant.strip(),
        measurement_period=measurement_period.strip() or "14d",
        success_metrics=json.dumps(success_metrics or ["ctr", "avg_percentage_viewed", "shares"]),
        status="planned",
        confidence=0.0,
        recommendation="Belum ada hasil — kumpulkan data resmi selama periode pengukuran sebelum menarik kesimpulan.",
    )
    db.add(row)
    _log_task(
        db,
        agent_id="growth-analytics",
        task_type="create_strategy_experiment",
        input_ref=variant,
        output_ref=row.id,
    )
    db.commit()
    db.refresh(row)
    return row
