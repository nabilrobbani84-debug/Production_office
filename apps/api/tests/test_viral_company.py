from __future__ import annotations

from fastapi.testclient import TestClient


def test_01_all_22_agents_and_10_departments_seeded(client: TestClient) -> None:
    depts = client.get("/api/v1/departments")
    assert depts.status_code == 200
    dept_ids = {d["id"] for d in depts.json()}
    assert len(dept_ids) == 10
    for required in ["planning", "video", "audio", "subtitles", "qa", "distribution", "trend_lab", "creative_strategy", "research_packaging", "growth_center"]:
        assert required in dept_ids

    agents = client.get("/api/v1/agents")
    assert agents.status_code == 200
    assert len(agents.json()) == 22


def test_02_new_agents_unique_3d_coordinates_and_personas(client: TestClient) -> None:
    from app.services.collaboration.agent_registry import AGENT_PERSONAS

    agents = client.get("/api/v1/agents").json()
    coords = [(round(a["position"][0], 2), round(a["position"][2], 2)) for a in agents]
    assert len(coords) == len(set(coords)), "Every agent must have a unique non-overlapping 3D seat"

    for new_id in [
        "trend-scout",
        "audience-intel",
        "viral-strategist",
        "hook-architect",
        "fact-checker",
        "thumbnail-designer",
        "retention-editor",
        "growth-analytics",
        "community-agent",
        "content-repurposer",
    ]:
        assert new_id in AGENT_PERSONAS
        assert any(a["id"] == new_id for a in agents)


def test_03_trend_scout_honest_offline_fallback(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.post(
        "/api/v1/intelligence/trends/scan",
        json={
            "niche": "Local AI Video",
            "platform": "youtube",
            "region": "ID",
            "seed_topics": ["Workflow Studio Lokal"],
            "allow_network": False,
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    data = resp.json()
    assert len(data) == 1
    assert data[0]["is_incomplete"] is True
    assert data[0]["report_data"]["observed_points"] is None
    assert data[0]["confidence"] <= 0.3


def test_04_trend_listing_and_provenance(client: TestClient, auth_headers: dict[str, str]) -> None:
    client.post(
        "/api/v1/intelligence/trends/scan",
        json={"niche": "Creator Economy", "platform": "tiktok", "allow_network": False},
        headers=auth_headers,
    )
    listing = client.get("/api/v1/intelligence/trends")
    assert listing.status_code == 200
    rows = listing.json()
    assert len(rows) >= 1
    assert "source_name" in rows[0]
    assert "observed_at" in rows[0]


def test_05_audience_intelligence_and_privacy_guard(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.post(
        "/api/v1/intelligence/audience/analyze",
        json={
            "segment": "Indonesian Solo Creators",
            "niche": "AI Video",
            "observed_questions": [
                "Bagaimana cara render video cepat di laptop?",
                "What is their religion?",  # Must be stripped by privacy guard
            ],
            "pain_points": ["Render lambat di GPU 4GB"],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    body = resp.json()
    qs = body["profile"]["recurring_questions"]
    assert len(qs) == 1
    assert "religion" not in qs[0].lower()
    assert "No sensitive personal attributes" in body["profile"]["privacy_compliance"]


def test_06_competitor_gap_analysis(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.post(
        "/api/v1/intelligence/competitors/analyze",
        json={
            "channel_name": "Competitor Alpha",
            "platform": "youtube",
            "topic": "AI Automation",
            "notes": "Video terlalu panjang tanpa demo langsung.",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    assert "Competitor Alpha" in resp.json()["content_gap"]
    assert client.get("/api/v1/intelligence/competitors").status_code == 200


def test_07_content_project_crud(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.post(
        "/api/v1/content/projects",
        json={
            "title": "Zero-Budget AI Studio Guide",
            "niche": "AI Productivity",
            "target_audience": "Indie Creators",
            "platform": "youtube",
            "content_format": "short_form",
            "priority": "high",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    prj = resp.json()
    assert prj["status"] == "ideation"
    listed = client.get("/api/v1/content/projects").json()
    assert any(p["id"] == prj["id"] for p in listed)


def test_08_viral_strategist_generates_at_least_3_angles(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Local Whisper Subtitles", "niche": "AI", "target_audience": "Creators", "platform": "youtube", "content_format": "short_form"},
        headers=auth_headers,
    ).json()
    resp = client.post(
        "/api/v1/content/ideas/generate",
        json={"project_id": prj["id"], "count": 3},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    ideas = resp.json()
    assert len(ideas) == 3
    angles = {i["creative_angle"] for i in ideas}
    assert len(angles) == 3
    assert "viral_disclaimer" in ideas[0]["brief"]


def test_09_weighted_opportunity_score_exact_formula(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Exact Weight Test", "niche": "Tech", "target_audience": "Devs", "platform": "youtube", "content_format": "long_form"},
        headers=auth_headers,
    ).json()
    ideas = client.post(
        "/api/v1/content/ideas/generate",
        json={"project_id": prj["id"], "count": 3},
        headers=auth_headers,
    ).json()

    resp = client.post(
        f"/api/v1/content/ideas/{ideas[0]['id']}/score",
        json={
            "trend_score": 90,       # 18.0
            "demand_score": 80,      # 12.0
            "originality_score": 80, # 12.0
            "hook_score": 90,        # 13.5
            "retention_score": 80,   # 12.0
            "packaging_score": 90,   # 9.0
            "feasibility_score": 100,# 5.0
            "research_score": 80,    # 4.0 -> total = 85.5
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    sc = resp.json()
    assert sc["total_score"] == 85.5
    assert sc["classification"] == "High-priority production candidate"
    assert sc["confidence"] >= 0.9


def test_10_missing_evidence_scores_conservatively(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "No Evidence Idea", "niche": "UnknownNicheXYZ", "target_audience": "All", "platform": "youtube", "content_format": "short_form"},
        headers=auth_headers,
    ).json()
    ideas = client.post(
        "/api/v1/content/ideas/generate",
        json={"project_id": prj["id"], "count": 3},
        headers=auth_headers,
    ).json()
    sc = client.post(f"/api/v1/content/ideas/{ideas[0]['id']}/score", json={}, headers=auth_headers).json()
    assert sc["total_score"] < 70.0
    assert len(sc["evidence"]["missing_information"]) >= 3
    assert sc["confidence"] < 0.8


def test_11_fact_checker_flags_unverified_claims_without_fake_citations(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Fact Check Project", "niche": "AI", "target_audience": "All", "platform": "youtube", "content_format": "long_form"},
        headers=auth_headers,
    ).json()
    resp = client.post(
        f"/api/v1/content/{prj['id']}/fact-check",
        json={
            "claims": [
                {
                    "claim": "FFmpeg supports libass subtitle rendering.",
                    "source_url": "https://ffmpeg.org/ffmpeg-filters.html#subtitles-1",
                    "supporting_excerpt": "Draw subtitles on top of input video using the libass library.",
                },
                {
                    "claim": "99% of videos go viral with red thumbnails.",
                },
            ]
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    rows = resp.json()
    assert rows[0]["verification_status"] == "verified"
    assert rows[1]["verification_status"] == "unverified"
    assert rows[1]["source_url"] is None


def test_12_story_blueprint_10_beats_and_hooks(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Hook Blueprint Demo", "niche": "AI", "target_audience": "Creators", "platform": "youtube", "content_format": "short_form"},
        headers=auth_headers,
    ).json()
    resp = client.post(
        f"/api/v1/content/{prj['id']}/story-blueprint",
        json={"hook_style": "curiosity_with_proof", "target_duration_seconds": 45},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    bp = resp.json()
    assert len(bp["beats"]) == 10
    assert len(bp["opening_hook_variations"]) == 3


def test_13_packaging_designer_3_untested_variants(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Packaging Studio Demo", "niche": "AI", "target_audience": "Creators", "platform": "youtube", "content_format": "long_form"},
        headers=auth_headers,
    ).json()
    resp = client.post(
        f"/api/v1/content/{prj['id']}/packaging/generate",
        json={"count": 3},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    variants = resp.json()
    assert len(variants) == 3
    for v in variants:
        assert v["metadata"]["ab_test_status"] == "not_executed"


def test_14_approve_idea_handoff_to_production_pipeline(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Handoff Pipeline Video", "niche": "AI", "target_audience": "Creators", "platform": "youtube", "content_format": "short_form"},
        headers=auth_headers,
    ).json()
    ideas = client.post(
        "/api/v1/content/ideas/generate",
        json={"project_id": prj["id"], "count": 3},
        headers=auth_headers,
    ).json()

    approve_resp = client.post(
        f"/api/v1/content/ideas/{ideas[0]['id']}/approve",
        json={"target_platforms": ["youtube", "tiktok"], "duration_seconds": 12},
        headers=auth_headers,
    )
    assert approve_resp.status_code == 200
    payload = approve_resp.json()
    assert payload["idea"]["status"] == "approved"
    assert payload["project"]["production_job_id"] == payload["production_job"]["id"]
    assert payload["production_job"]["status"] == "queued"
    assert "[APPROVED STRATEGY BRIEF]" in payload["production_job"]["script"]


def test_15_retention_editorial_review_covers_first_30s(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Retention Review Test", "niche": "AI", "target_audience": "Creators", "platform": "youtube", "content_format": "short_form"},
        headers=auth_headers,
    ).json()
    resp = client.post(
        f"/api/v1/content/{prj['id']}/retention/review",
        json={"script_text": "Halo semua, hari ini kita bahas AI video.", "duration_seconds": 45},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    notes = resp.json()
    assert len(notes) >= 3
    assert any("0:00" in n["timestamp"] for n in notes)


def test_16_content_repurposing_multi_platform_packages(client: TestClient, auth_headers: dict[str, str]) -> None:
    prj = client.post(
        "/api/v1/content/projects",
        json={"title": "Multi-Platform Repurpose", "niche": "AI", "target_audience": "Creators", "platform": "youtube", "content_format": "long_form"},
        headers=auth_headers,
    ).json()
    resp = client.post(
        f"/api/v1/content/{prj['id']}/repurpose",
        json={"platforms": ["youtube_shorts", "tiktok", "instagram_reels", "facebook_reels"]},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    pkgs = resp.json()
    assert len(pkgs) == 4
    assert {p["platform"] for p in pkgs} == {"youtube_shorts", "tiktok", "instagram_reels", "facebook_reels"}


def test_17_growth_analytics_sync_honest_credentials_required(client: TestClient, auth_headers: dict[str, str]) -> None:
    resp = client.post(
        "/api/v1/growth/analytics/sync",
        json={"platform": "youtube"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "credentials_required"
    assert body["synced_records"] == 0


def test_18_growth_analytics_separates_long_and_short_form_and_null_vs_zero(client: TestClient, auth_headers: dict[str, str]) -> None:
    sync_resp = client.post(
        "/api/v1/growth/analytics/sync",
        json={
            "platform": "youtube",
            "manual_metrics": [
                {"platform": "youtube", "content_format": "short_form", "video_id": "vid-s1", "metric_type": "views", "metric_value": 1200},
                {"platform": "youtube", "content_format": "short_form", "video_id": "vid-s1", "metric_type": "ctr", "metric_value": 6.4},
                {"platform": "youtube", "content_format": "long_form", "video_id": "vid-l1", "metric_type": "views", "metric_value": 0},
                {"platform": "youtube", "content_format": "long_form", "video_id": "vid-l1", "metric_type": "ctr", "metric_value": None},
            ],
        },
        headers=auth_headers,
    )
    assert sync_resp.status_code == 200
    assert sync_resp.json()["synced_records"] == 4

    ov = client.get("/api/v1/growth/overview").json()
    assert ov["baselines"]["short_form"]["total_views"] == 1200.0
    assert ov["baselines"]["long_form"]["total_views"] == 0.0
    assert ov["baselines"]["long_form"]["avg_ctr_pct"] is None

    videos = client.get("/api/v1/growth/videos").json()
    assert len(videos) >= 2
    assert client.get("/api/v1/growth/reports").status_code == 200


def test_19_community_clustering_and_strategy_experiments(client: TestClient, auth_headers: dict[str, str]) -> None:
    comm = client.post(
        "/api/v1/community/analyze",
        json={
            "platform": "youtube",
            "comments": [
                "Keren banget tutorialnya!",
                "Bagaimana cara install Whisper di Windows?",
                "Buatkan part 2 tentang audio ducking ya!",
                "Suaranya agak kurang keras di awal.",
            ],
        },
        headers=auth_headers,
    )
    assert comm.status_code == 201
    clusters = comm.json()
    assert len(clusters) >= 3
    assert all("butuh persetujuan manusia" in c["recommended_action"].lower() for c in clusters)
    assert client.get("/api/v1/community/insights").status_code == 200

    exp = client.post(
        "/api/v1/growth/experiments",
        json={
            "hypothesis": "Opening contrast hook improves 30s retention.",
            "content_format": "short_form",
            "audience": "Creators",
            "variant": "hook_contrast_v1",
        },
        headers=auth_headers,
    )
    assert exp.status_code == 201
    assert len(client.get("/api/v1/growth/experiments").json()) >= 1


def test_20_jwt_auth_and_agent_tasks_conversations_endpoints(client: TestClient, auth_headers: dict[str, str]) -> None:
    # Unauthenticated mutation must be rejected with 401
    unauth = client.post(
        "/api/v1/content/projects",
        json={"title": "Unauthorized Project", "niche": "AI", "target_audience": "All", "platform": "youtube", "content_format": "short_form"},
    )
    assert unauth.status_code == 401

    # Trigger an authenticated scan so trend-scout has both a task and a conversation message
    client.post(
        "/api/v1/intelligence/trends/scan",
        json={"niche": "Auth Check", "allow_network": False},
        headers=auth_headers,
    )
    tasks = client.get("/api/v1/agents/trend-scout/tasks")
    assert tasks.status_code == 200
    assert len(tasks.json()) >= 1

    convos = client.get("/api/v1/agents/trend-scout/conversations")
    assert convos.status_code == 200
    assert len(convos.json()) >= 1
