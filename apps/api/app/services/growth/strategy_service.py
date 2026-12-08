from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from app.models.entities import ProductionJob, utcnow
from app.models.growth_entities import (
    AgentTask,
    AudienceInsight,
    ContentIdea,
    ContentProject,
    FactCheck,
    ModelUsageLog,
    OpportunityScore,
    PackagingVariant,
    TrendReport,
)

# Exact required weights (sum = 1.00)
SCORE_WEIGHTS: dict[str, float] = {
    "trend": 0.20,
    "demand": 0.15,
    "originality": 0.15,
    "hook": 0.15,
    "retention": 0.15,
    "packaging": 0.10,
    "feasibility": 0.05,
    "research": 0.05,
}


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
            model="growth-strategy-v1",
            input_tokens=260,
            output_tokens=420,
            estimated_cost=0.0,
            task_id=task.id,
        )
    )
    return task


def classify_opportunity_score(total_score: float) -> str:
    if total_score >= 90.0:
        return "Exceptional opportunity"
    if total_score >= 80.0:
        return "High-priority production candidate"
    if total_score >= 70.0:
        return "Promising concept"
    if total_score >= 60.0:
        return "Requires refinement"
    return "Low priority"


def generate_content_ideas(
    db: Session,
    project: ContentProject,
    topic: str | None = None,
    count: int = 3,
) -> list[ContentIdea]:
    """
    Viral Content Strategist: generates >= 3 distinct creative angles with a structured
    ContentStrategyBrief JSON for each idea.
    """
    core_topic = (topic or project.title).strip()
    target_count = max(3, min(count, 6))

    angle_templates = [
        (
            "Eksperimen & Bukti Nyata",
            f"Menguji {core_topic} secara langsung dan membongkar apa yang benar-benar berhasil vs mitos.",
            "Penonton menyukai pembuktian langsung dibanding teori umum.",
            "Tunjukkan hasil/kontras nyata dalam 3 detik pertama, lalu bedah prosesnya.",
        ),
        (
            "Kesalahan Terbesar & Solusi Cepat",
            f"3 kesalahan fatal yang paling sering dilakukan saat menghadapi {core_topic} dan cara memperbaikinya.",
            "Loss aversion & rasa ingin menghindari kesalahan mendorong klik dan retensi.",
            "Mulai dari kesalahan paling mengejutkan yang sering dianggap benar.",
        ),
        (
            "Framework Langkah-demi-Langkah",
            f"Panduan ringkas 3 langkah menguasai {core_topic} untuk {project.target_audience}.",
            "Nilai praktis tinggi memicu save, share, dan repeat views.",
            "Janji hasil spesifik yang realistis + visual checklist bertahap.",
        ),
        (
            "Perbandingan Sebelum vs Sesudah",
            f"Transformasi nyata sebelum dan sesudah menerapkan pendekatan baru di {core_topic}.",
            "Kontras visual yang jelas mempertahankan perhatian hingga akhir video.",
            "Tampilkan kondisi awal yang relatable lalu transisi ke metode perbaikan.",
        ),
        (
            "Analisis Tren & Dampak Masa Depan",
            f"Mengapa {core_topic} berubah cepat sekarang dan apa artinya untuk {project.target_audience}.",
            "Curiosity gap tentang perubahan tren mendorong diskusi di komentar.",
            "Buka dengan fakta terverifikasi tentang pergeseran tren saat ini.",
        ),
        (
            "Studi Kasus Mini di Balik Layar",
            f"Bedah detail di balik layar bagaimana {core_topic} bekerja dari awal hingga selesai.",
            "Transparansi proses membangun otoritas dan kepercayaan audiens.",
            "Mulai dari tantangan utama yang harus dipecahkan di studi kasus.",
        ),
    ]

    ideas: list[ContentIdea] = []
    for idx in range(target_count):
        label, angle, why_it_works, hook_dir = angle_templates[idx % len(angle_templates)]
        concept = f"{core_topic} — {label}"
        brief = {
            "data_label": "ai_strategy_recommendation",
            "core_topic": core_topic,
            "target_audience": project.target_audience,
            "platform": project.platform,
            "content_format": project.content_format,
            "creative_angle": angle,
            "emotional_driver": why_it_works,
            "opening_hook_direction": hook_dir,
            "key_takeaway": f"Audiens memahami langkah konkret terkait {core_topic} tanpa janji berlebihan.",
            "cta_direction": "Ajak penonton menuliskan pengalaman atau pertanyaan lanjutan di kolom komentar.",
            "viral_disclaimer": "Skor dan strategi ini adalah alat prioritas berbasis data, bukan jaminan hasil viral.",
        }
        row = ContentIdea(
            project_id=project.id,
            concept=concept[:256],
            creative_angle=angle,
            target_audience=project.target_audience,
            format=project.content_format,
            recommendation=f"Rekomendasi Strategist ({label}): {why_it_works}",
            brief_json=json.dumps(brief),
            status="proposed",
        )
        db.add(row)
        ideas.append(row)

    project.status = "ideas_generated"
    project.updated_at = utcnow()
    _log_task(
        db,
        agent_id="viral-strategist",
        task_type="idea_generation",
        project_id=project.id,
        input_ref=core_topic,
        output_ref=f"ideas={len(ideas)}",
    )
    db.commit()
    for row in ideas:
        db.refresh(row)
    return ideas


def score_content_idea(
    db: Session,
    idea: ContentIdea,
    inputs: dict[str, float | None] | None = None,
    evidence_notes: dict[str, Any] | None = None,
) -> OpportunityScore:
    """
    Weighted Viral Potential Scoring Engine (0-100):
    Trend 20% + Demand 15% + Originality 15% + Hook 15% + Retention 15% + Packaging 10% + Feasibility 5% + Research 5%.

    Strict honesty rules:
    - Missing evidence MUST NOT silently receive a high score; missing dimensions default conservatively to 40.0
      and are explicitly listed in `missing_information`.
    - Returns structured evidence JSON with strengths, risks, recommended_improvements, missing_information,
      confidence, and explicit disclaimer that this is an internal prioritization score, not a viral guarantee.
    """
    raw = inputs or {}
    project = db.get(ContentProject, idea.project_id)

    # Check real backing records in DB if caller did not supply explicit sub-scores
    trend_count = (
        db.query(TrendReport)
        .filter(TrendReport.niche == (project.niche if project else ""), TrendReport.is_incomplete == 0)
        .count()
        if project
        else 0
    )
    audience_count = db.query(AudienceInsight).count()
    verified_facts = (
        db.query(FactCheck)
        .filter(FactCheck.project_id == idea.project_id, FactCheck.verification_status == "verified")
        .count()
    )
    packaging_count = db.query(PackagingVariant).filter(PackagingVariant.project_id == idea.project_id).count()

    missing_info: list[str] = []
    evidence_map: dict[str, Any] = dict(evidence_notes or {})

    def _resolve_dim(key: str, db_fallback: float | None, missing_msg: str) -> float:
        val = raw.get(key)
        if val is not None:
            return round(max(0.0, min(100.0, float(val))), 2)
        if db_fallback is not None:
            return round(max(0.0, min(100.0, db_fallback)), 2)
        missing_info.append(missing_msg)
        # Conservative baseline when evidence is missing (never silently high!)
        return 40.0

    trend_score = _resolve_dim(
        "trend_score",
        72.0 if trend_count > 0 else None,
        "Data tren publik terverifikasi belum tersedia untuk niche ini.",
    )
    demand_score = _resolve_dim(
        "demand_score",
        70.0 if audience_count > 0 else None,
        "Profil riset permintaan audiens (Audience Intelligence) belum lengkap.",
    )
    originality_score = _resolve_dim(
        "originality_score",
        65.0 if len(idea.creative_angle) > 40 else None,
        "Perbandingan diferensiasi dengan kompetitor belum dilengkapi.",
    )
    hook_score = _resolve_dim(
        "hook_score",
        68.0 if project and project.story_blueprint_json else None,
        "Hook & Storytelling Blueprint belum dibuat untuk mengukur kekuatan pembuka.",
    )
    retention_score = _resolve_dim(
        "retention_score",
        66.0 if project and project.story_blueprint_json else None,
        "Struktur pacing/retensi belum diulas.",
    )
    packaging_score = _resolve_dim(
        "packaging_score",
        72.0 if packaging_count >= 3 else None,
        "Minimal 3 variasi judul & thumbnail belum disiapkan.",
    )
    feasibility_score = _resolve_dim(
        "feasibility_score",
        75.0,
        "Estimasi kelayakan produksi lokal belum diisi.",
    )
    research_score = _resolve_dim(
        "research_score",
        80.0 if verified_facts > 0 else None,
        "Belum ada klaim yang diverifikasi oleh Research & Fact Checker.",
    )

    total_score = round(
        trend_score * SCORE_WEIGHTS["trend"]
        + demand_score * SCORE_WEIGHTS["demand"]
        + originality_score * SCORE_WEIGHTS["originality"]
        + hook_score * SCORE_WEIGHTS["hook"]
        + retention_score * SCORE_WEIGHTS["retention"]
        + packaging_score * SCORE_WEIGHTS["packaging"]
        + feasibility_score * SCORE_WEIGHTS["feasibility"]
        + research_score * SCORE_WEIGHTS["research"],
        2,
    )
    classification = classify_opportunity_score(total_score)

    dims = {
        "trend": trend_score,
        "demand": demand_score,
        "originality": originality_score,
        "hook": hook_score,
        "retention": retention_score,
        "packaging": packaging_score,
        "feasibility": feasibility_score,
        "research": research_score,
    }
    strengths = [f"{k.title()} kuat ({v}/100)" for k, v in dims.items() if v >= 75.0]
    risks = [f"{k.title()} masih lemah atau minim bukti ({v}/100)" for k, v in dims.items() if v < 60.0]
    improvements = [
        f"Lengkapi bukti atau perkuat dimensi {k} sebelum eksekusi produksi."
        for k, v in dims.items()
        if v < 70.0
    ]

    # Confidence drops proportionally with missing evidence
    provided_ratio = max(0.0, (8 - len(missing_info)) / 8.0)
    confidence = round(0.30 + 0.65 * provided_ratio, 2)

    evidence_payload = {
        "data_label": "internal_prioritization_score",
        "disclaimer": "Skor prioritas internal berbasis bobot — BUKAN jaminan performa viral.",
        "weights": SCORE_WEIGHTS,
        "strengths": strengths or ["Konsep memiliki fondasi yang dapat dikembangkan lebih lanjut."],
        "risks": risks,
        "recommended_improvements": improvements or ["Siap diajukan ke AI Director untuk persetujuan produksi."],
        "missing_information": missing_info,
        "caller_evidence": evidence_map,
    }

    score_row = OpportunityScore(
        idea_id=idea.id,
        trend_score=trend_score,
        demand_score=demand_score,
        originality_score=originality_score,
        hook_score=hook_score,
        retention_score=retention_score,
        packaging_score=packaging_score,
        feasibility_score=feasibility_score,
        research_score=research_score,
        total_score=total_score,
        classification=classification,
        scoring_version="v1.0",
        evidence=json.dumps(evidence_payload),
        confidence=confidence,
    )
    db.add(score_row)
    if project:
        project.status = "opportunity_scored"
        project.updated_at = utcnow()
    _log_task(
        db,
        agent_id="viral-strategist",
        task_type="opportunity_scoring",
        project_id=idea.project_id,
        input_ref=idea.id,
        output_ref=f"score={total_score},class={classification}",
    )
    db.commit()
    db.refresh(score_row)
    return score_row


def generate_story_blueprint(
    db: Session,
    project: ContentProject,
    hook_style: str = "curiosity_with_proof",
    target_duration_seconds: int = 45,
) -> dict[str, Any]:
    """
    Hook & Storytelling Architect: builds a structured 10-beat storytelling blueprint
    and multiple opening hook variations with an explicit promise-accuracy check.
    """
    topic = project.title
    blueprint = {
        "project_id": project.id,
        "data_label": "ai_storytelling_blueprint",
        "hook_style": hook_style,
        "target_duration_seconds": target_duration_seconds,
        "opening_hook_variations": [
            {
                "variant": "A — Direct Contrast",
                "script": f"Kebanyakan orang salah paham soal {topic} — ini bukti nyata yang jarang dibahas.",
                "promise_accuracy_check": "Accurate if video immediately demonstrates a verified counter-example.",
            },
            {
                "variant": "B — Outcome First",
                "script": f"Dalam {target_duration_seconds} detik, lihat cara praktis menguasai {topic} tanpa buang waktu.",
                "promise_accuracy_check": "Accurate if all core steps fit cleanly within the stated duration.",
            },
            {
                "variant": "C — Audience Question",
                "script": f"Pernah bingung kenapa hasil {topic} kamu mentok? Ini penyebab utamanya.",
                "promise_accuracy_check": "Accurate if the root cause is backed by clear reasoning or data.",
            },
        ],
        "beats": [
            {"beat": 1, "name": "Opening Hook", "window": "0:00–0:03", "goal": "Tangkap perhatian dengan kontras atau pertanyaan tajam yang akurat."},
            {"beat": 2, "name": "Curiosity Setup", "window": "0:03–0:07", "goal": "Jelaskan apa yang akan dibuktikan/dipelajari tanpa clickbait palsu."},
            {"beat": 3, "name": "Context Establishment", "window": "0:07–0:12", "goal": f"Berikan konteks singkat mengapa {topic} penting untuk {project.target_audience}."},
            {"beat": 4, "name": "Tension / Problem", "window": "0:12–0:18", "goal": "Tunjukkan hambatan utama yang sering terjadi di lapangan."},
            {"beat": 5, "name": "Discovery / Insight", "window": "0:18–0:24", "goal": "Perkenalkan temuan utama atau kerangka solusi."},
            {"beat": 6, "name": "Pattern Interrupt", "window": "0:24–0:28", "goal": "Ganti ritme visual (cutaway, perbandingan layar, atau contoh konkret)."},
            {"beat": 7, "name": "Core Value Delivery", "window": "0:28–0:36", "goal": "Sampaikan langkah praktis yang langsung bisa diterapkan audiens."},
            {"beat": 8, "name": "Climax / Proof", "window": "0:36–0:40", "goal": "Tunjukkan hasil akhir yang jujur dan terukur."},
            {"beat": 9, "name": "Resolution / Takeaway", "window": "0:40–0:43", "goal": "Rangkum satu poin kunci yang mudah diingat."},
            {"beat": 10, "name": "Natural Ending / CTA", "window": "0:43–0:45", "goal": "Tutup dengan ajakan diskusi relevan tanpa memaksa."},
        ],
        "anti_clickbait_policy": "Semua janji di 3 detik pertama wajib dipenuhi secara jujur dalam isi video.",
    }
    project.story_blueprint_json = json.dumps(blueprint)
    project.status = "story_blueprint_ready"
    project.updated_at = utcnow()
    _log_task(
        db,
        agent_id="hook-architect",
        task_type="story_blueprint",
        project_id=project.id,
        input_ref=hook_style,
        output_ref="10_beats_3_hooks",
    )
    db.commit()
    return blueprint


def generate_packaging_variants(
    db: Session,
    project: ContentProject,
    count: int = 3,
) -> list[PackagingVariant]:
    """
    Thumbnail & Packaging Designer: produces >= 3 distinct packaging concepts (title + thumbnail brief + prompt).
    Explicitly marks them as design proposals (never claims an A/B test has already been executed).
    """
    target_count = max(3, min(count, 5))
    topic = project.title
    concepts = [
        (
            f"Cara Nyata Menguasai {topic} (Tanpa Mitos)",
            "Close-up ekspresif di kiri + diagram kontras 'Salah vs Benar' di kanan, pencahayaan rim-light cyan/amber, maks 3 kata teks tebal.",
            "3-WORD OVERLAY: 'BUKTI NYATA'",
            "Deep slate background (#0F172A) with bright cyan (#38BDF8) and warm gold (#F59E0B) accent",
        ),
        (
            f"3 Kesalahan Terbesar di {topic} yang Jarang Disadari",
            "Objek utama terisolasi di tengah dengan 3 ikon peringatan minimalis, pencahayaan studio dramatis high-contrast, fokus visual bersih.",
            "2-WORD OVERLAY: 'STOP INI'",
            "Clean dark charcoal (#111827) with coral red (#F43F5E) focal cue and crisp white typography",
        ),
        (
            f"Dari Nol ke Terukur: Bedah Lengkap {topic}",
            "Split-screen Sebelum vs Sesudah dengan panah progres halus, pencahayaan natural editorial, estetika modern ala studio teknologi.",
            "3-WORD OVERLAY: 'HASIL NYATA'",
            "Crisp light neutral (#F8FAFC) vs deep navy (#1E293B) contrast split",
        ),
        (
            f"Mengapa {topic} Berubah Cepat Tahun Ini",
            "Grafik tren minimalis di belakang subjek utama dengan depth-of-field dangkal dan warna aksen emerald.",
            "2-WORD OVERLAY: 'TREN BARU'",
            "Obsidian dark (#09090B) with emerald (#10B981) highlight",
        ),
    ]

    existing_max_ver = (
        db.query(PackagingVariant)
        .filter(PackagingVariant.project_id == project.id)
        .count()
    )

    variants: list[PackagingVariant] = []
    for idx in range(target_count):
        title, desc, overlay, palette = concepts[idx % len(concepts)]
        meta = {
            "data_label": "design_proposal_untested",
            "ab_test_status": "not_executed",
            "text_overlay": overlay,
            "color_direction": palette,
            "visual_hierarchy": "1) Primary focal subject (60%) -> 2) Contrast cue (25%) -> 3) Short bold text (15%)",
            "image_generation_prompt": (
                f"Photorealistic YouTube thumbnail, 16:9 composition, topic: {topic}. "
                f"{desc} Color direction: {palette}. Ultra crisp studio lighting, clean uncluttered background."
            ),
        }
        row = PackagingVariant(
            project_id=project.id,
            title=title[:200],
            design_description=desc,
            metadata_json=json.dumps(meta),
            version=existing_max_ver + idx + 1,
            status="proposed",
        )
        db.add(row)
        variants.append(row)

    project.status = "packaging_ready"
    project.updated_at = utcnow()
    _log_task(
        db,
        agent_id="thumbnail-designer",
        task_type="packaging_generation",
        project_id=project.id,
        input_ref=topic,
        output_ref=f"variants={len(variants)}",
    )
    db.commit()
    for v in variants:
        db.refresh(v)
    return variants


def approve_idea_and_handoff(
    db: Session,
    idea: ContentIdea,
    target_platforms: list[str] | None = None,
    duration_seconds: int = 12,
    language: str = "id",
) -> tuple[ContentIdea, ContentProject, ProductionJob]:
    """
    Approves a ContentIdea and hands it off cleanly to the EXISTING Production Pipeline
    (Script Agent -> Muse AI -> Voice -> Subtitle -> FFmpeg -> QA -> Human Approval Gate)
    without breaking or bypassing the existing 15-stage production state machine.
    """
    project = db.get(ContentProject, idea.project_id)
    if project is None:
        raise ValueError("Parent content project not found")

    idea.status = "approved"
    # Mark sibling proposed ideas as archived/deferred if still proposed
    siblings = (
        db.query(ContentIdea)
        .filter(ContentIdea.project_id == project.id, ContentIdea.id != idea.id, ContentIdea.status == "proposed")
        .all()
    )
    for sib in siblings:
        sib.status = "deferred"

    platforms = target_platforms or [project.platform or "youtube"]
    aspect_ratio = "9:16" if project.content_format == "short_form" else "16:9"

    # Build a rich brief payload for Script Agent
    brief_data: dict[str, Any] = {}
    try:
        brief_data = json.loads(idea.brief_json or "{}")
    except Exception:
        brief_data = {}

    story_data: dict[str, Any] = {}
    if project.story_blueprint_json:
        try:
            story_data = json.loads(project.story_blueprint_json)
        except Exception:
            story_data = {}

    handoff_script_seed = (
        f"[APPROVED STRATEGY BRIEF]\n"
        f"Concept: {idea.concept}\n"
        f"Angle: {idea.creative_angle}\n"
        f"Audience: {idea.target_audience}\n"
        f"Hook Direction: {brief_data.get('opening_hook_direction', 'Direct value hook')}\n"
    )
    if story_data.get("opening_hook_variations"):
        first_hook = story_data["opening_hook_variations"][0].get("script", "")
        handoff_script_seed += f"Suggested Opening Hook: {first_hook}\n"

    job = ProductionJob(
        title=idea.concept[:200],
        description=f"{project.title} — {idea.creative_angle} (Target: {idea.target_audience}, Lang: {language})"[:500],
        script=handoff_script_seed,
        aspect_ratio=aspect_ratio,
        duration_seconds=max(5, min(60, duration_seconds)),
        target_platforms=json.dumps(platforms),
        status="queued",
        production_stage="queued",
        progress=0.0,
    )
    db.add(job)
    db.flush()

    project.production_job_id = job.id
    project.status = "handed_off_to_production"
    project.updated_at = utcnow()

    _log_task(
        db,
        agent_id="ai-director",
        task_type="idea_approval_handoff",
        project_id=project.id,
        input_ref=idea.id,
        output_ref=job.id,
    )
    _log_task(
        db,
        agent_id="script-agent",
        task_type="receive_approved_brief",
        project_id=project.id,
        input_ref=job.id,
        output_ref="ready_for_script_generation",
    )
    db.commit()
    db.refresh(idea)
    db.refresh(project)
    db.refresh(job)
    return idea, project, job
