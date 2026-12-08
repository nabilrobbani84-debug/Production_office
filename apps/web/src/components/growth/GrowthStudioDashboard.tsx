import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Bot,
  CheckCircle2,
  Compass,
  FileSearch,
  Film,
  Flame,
  Gauge,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  MessageSquare,
  Moon,
  Send,
  Settings,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { api } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";

type SectionId =
  | "executive"
  | "trends"
  | "audience"
  | "competitors"
  | "opportunities"
  | "scoring"
  | "strategy"
  | "packaging"
  | "retention"
  | "analytics"
  | "community"
  | "team";

const NAV_ITEMS: { id: SectionId; label: string; icon: React.ReactNode }[] = [
  { id: "executive", label: "Executive Dashboard", icon: <Compass className="h-4 w-4" /> },
  { id: "trends", label: "Trend Intelligence", icon: <TrendingUp className="h-4 w-4" /> },
  { id: "audience", label: "Audience Intelligence", icon: <Users className="h-4 w-4" /> },
  { id: "competitors", label: "Competitor Research", icon: <Target className="h-4 w-4" /> },
  { id: "opportunities", label: "Content Opportunities", icon: <Flame className="h-4 w-4" /> },
  { id: "scoring", label: "Viral Potential Scoring", icon: <Gauge className="h-4 w-4" /> },
  { id: "strategy", label: "Content Strategy & Hooks", icon: <FileSearch className="h-4 w-4" /> },
  { id: "packaging", label: "Thumbnail Studio", icon: <ImageIcon className="h-4 w-4" /> },
  { id: "retention", label: "Retention & Repurpose", icon: <Activity className="h-4 w-4" /> },
  { id: "analytics", label: "Growth & Experiments", icon: <BarChart3 className="h-4 w-4" /> },
  { id: "community", label: "Community Intelligence", icon: <MessageCircle className="h-4 w-4" /> },
  { id: "team", label: "AI Team (22 Agents)", icon: <Bot className="h-4 w-4" /> },
];

export const GrowthStudioDashboard: React.FC = () => {
  const open = useOfficeStore((s) => s.growthDashboardOpen);
  const setOpen = useOfficeStore((s) => s.setGrowthDashboardOpen);
  const authToken = useOfficeStore((s) => s.authToken);
  const setAuthModalOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const setCreateJobModalOpen = useOfficeStore((s) => s.setCreateJobModalOpen);
  const setTeamChatOpen = useOfficeStore((s) => s.setTeamChatOpen);
  const setSettingsModalOpen = useOfficeStore((s) => s.setSettingsModalOpen);
  const setActiveDockTab = useOfficeStore((s) => s.setActiveDockTab);
  const agents = useOfficeStore((s) => s.agents);
  const departments = useOfficeStore((s) => s.departments);
  const addToast = useOfficeStore((s) => s.addToast);

  const [section, setSection] = useState<SectionId>("executive");
  const [dark, setDark] = useState(true);
  const [busy, setBusy] = useState(false);

  // Domain state
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [trends, setTrends] = useState<Array<Record<string, unknown>>>([]);
  const [audienceList, setAudienceList] = useState<Array<Record<string, unknown>>>([]);
  const [competitors, setCompetitors] = useState<Array<Record<string, unknown>>>([]);
  const [projects, setProjects] = useState<Array<Record<string, unknown>>>([]);
  const [ideas, setIdeas] = useState<Array<Record<string, unknown>>>([]);
  const [experiments, setExperiments] = useState<Array<Record<string, unknown>>>([]);
  const [community, setCommunity] = useState<Array<Record<string, unknown>>>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [packagingList, setPackagingList] = useState<Array<Record<string, unknown>>>([]);
  const [retentionList, setRetentionList] = useState<Array<Record<string, unknown>>>([]);

  // Forms
  const [trendNiche, setTrendNiche] = useState("AI Productivity");
  const [audSegment, setAudSegment] = useState("Kreator & Tech Enthusiast Indonesia");
  const [audQuestion, setAudQuestion] = useState("Bagaimana membuat konten edukasi yang cepat dipahami?");
  const [compChannel, setCompChannel] = useState("Tech Creator ID");
  const [compTopic, setCompTopic] = useState("Workflow AI Gratis");
  const [projTitle, setProjTitle] = useState("Cara Membangun Studio Konten AI Lokal Tanpa Biaya");
  const [projNiche, setProjNiche] = useState("AI & Content Creation");
  const [projFormat, setProjFormat] = useState("short_form");
  const [commentText, setCommentText] = useState(
    "Keren banget penjelasannya!\nBagaimana cara setting subtitle otomatis?\nBuatkan part 2 tentang optimasi thumbnail dong"
  );
  const [expHyp, setExpHyp] = useState("Hook kontras 3 detik pertama meningkatkan retensi awal dibanding intro sapaan.");
  const [expVar, setExpVar] = useState("direct_contrast_hook_v1");

  const refreshAll = useCallback(async () => {
    try {
      const [ov, tr, au, cp, pr, idList, ex, cm] = await Promise.all([
        api.getGrowthOverview(),
        api.getTrends(),
        api.getAudienceInsights(),
        api.getCompetitors(),
        api.getContentProjects(),
        api.getContentIdeas(),
        api.getExperiments(),
        api.getCommunityInsights(),
      ]);
      setOverview(ov);
      setTrends(tr);
      setAudienceList(au);
      setCompetitors(cp);
      setProjects(pr);
      setIdeas(idList);
      setExperiments(ex);
      setCommunity(cm);
      if (!selectedProjectId && pr.length > 0) {
        setSelectedProjectId(String(pr[0].id));
      }
    } catch {
      // silent during initial background load
    }
  }, [selectedProjectId]);

  useEffect(() => {
    if (open) {
      void refreshAll();
    }
  }, [open, refreshAll]);

  useEffect(() => {
    if (!open || !selectedProjectId) return;
    void Promise.all([api.getPackaging(selectedProjectId), api.getRetention(selectedProjectId)])
      .then(([pkg, ret]) => {
        setPackagingList(pkg);
        setRetentionList(ret);
      })
      .catch(() => {});
  }, [open, selectedProjectId]);

  if (!open) return null;

  const ensureAuth = (): boolean => {
    if (!authToken) {
      setAuthModalOpen(true);
      addToast({ level: "info", title: "Growth HQ", message: "Login operator diperlukan untuk menjalankan aksi ini." });
      return false;
    }
    return true;
  };

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    if (!ensureAuth()) return;
    setBusy(true);
    try {
      await fn();
      addToast({ level: "success", title: "Growth HQ", message: successMsg });
      await refreshAll();
    } catch (err) {
      addToast({ level: "error", title: "Growth HQ", message: err instanceof Error ? err.message : "Aksi gagal dijalankan" });
    } finally {
      setBusy(false);
    }
  };

  const shellCls = dark
    ? "bg-[#090d16]/95 text-slate-100 border-slate-800"
    : "bg-white/95 text-slate-900 border-slate-200";
  const cardCls = dark
    ? "bg-[#111827]/90 border-slate-800/90"
    : "bg-slate-50 border-slate-200/90";
  const inputCls = dark
    ? "bg-[#0b1220] border-slate-700 text-slate-100 placeholder:text-slate-500"
    : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400";
  const mutedCls = dark ? "text-slate-400" : "text-slate-500";

  const summary = (overview?.summary as Record<string, number | null> | undefined) ?? {};
  const baselines = (overview?.baselines as Record<string, Record<string, unknown>> | undefined) ?? {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-md">
      <div
        className={`flex h-[90vh] w-full max-w-6xl overflow-hidden rounded-2xl border shadow-2xl transition-colors ${shellCls}`}
      >
        {/* Apple-style clean sidebar */}
        <aside
          className={`flex w-60 shrink-0 flex-col border-r p-3 ${
            dark ? "border-slate-800 bg-[#070b13]" : "border-slate-200 bg-slate-100/80"
          }`}
        >
          <div className="mb-3 flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold tracking-tight">Growth HQ</div>
                <div className={`text-[10px] ${mutedCls}`}>AI Media Company</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDark(!dark)}
              className={`rounded-lg p-1.5 transition ${
                dark ? "hover:bg-slate-800 text-amber-300" : "hover:bg-slate-200 text-slate-700"
              }`}
              title="Toggle Dark / Light Mode"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>

          <nav className="flex-1 space-y-0.5 overflow-y-auto pr-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                  section === item.id
                    ? dark
                      ? "bg-sky-500/20 text-sky-300"
                      : "bg-sky-600 text-white"
                    : dark
                      ? "text-slate-300 hover:bg-slate-800/70"
                      : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            ))}

            <div className={`my-2 border-t pt-2 ${dark ? "border-slate-800" : "border-slate-200"}`}>
              <div className={`px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider ${mutedCls}`}>
                Studio Shortcuts
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setCreateJobModalOpen(true);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs ${
                  dark ? "text-slate-300 hover:bg-slate-800/70" : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Film className="h-3.5 w-3.5 text-amber-400" />
                <span>Production Pipeline</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setActiveDockTab("distribution");
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs ${
                  dark ? "text-slate-300 hover:bg-slate-800/70" : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Send className="h-3.5 w-3.5 text-pink-400" />
                <span>Distribution Center</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setTeamChatOpen(true);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs ${
                  dark ? "text-slate-300 hover:bg-slate-800/70" : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                <span>Conversation Center</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setSettingsModalOpen(true);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs ${
                  dark ? "text-slate-300 hover:bg-slate-800/70" : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Settings className="h-3.5 w-3.5 text-slate-400" />
                <span>Studio Settings</span>
              </button>
            </div>
          </nav>
        </aside>

        {/* Main workspace */}
        <section className="flex flex-1 flex-col overflow-hidden">
          <header
            className={`flex items-center justify-between border-b px-6 py-3.5 ${
              dark ? "border-slate-800" : "border-slate-200"
            }`}
          >
            <div>
              <h2 className="text-sm font-semibold">
                {NAV_ITEMS.find((i) => i.id === section)?.label}
              </h2>
              <p className={`text-[11px] ${mutedCls}`}>
                Data-driven content growth system · Tidak ada metrik fiktif atau jaminan viral palsu
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`rounded-lg p-1.5 transition ${
                dark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200 text-slate-600"
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {/* EXECUTIVE DASHBOARD */}
            {section === "executive" && (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    { label: "Content Projects", value: summary.total_projects ?? 0 },
                    { label: "Content Ideas", value: summary.total_ideas ?? 0 },
                    {
                      label: "Avg Opportunity Score",
                      value: summary.avg_opportunity_score != null ? `${summary.avg_opportunity_score}/100` : "N/A",
                    },
                    { label: "AI Team Active", value: `${agents.length} Agents · ${departments.length} Rooms` },
                  ].map((kpi) => (
                    <div key={kpi.label} className={`rounded-xl border p-4 ${cardCls}`}>
                      <div className={`text-[11px] font-medium ${mutedCls}`}>{kpi.label}</div>
                      <div className="mt-1.5 text-lg font-bold tracking-tight">{kpi.value}</div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {(["long_form", "short_form"] as const).map((fmt) => {
                    const b = baselines[fmt] ?? {};
                    return (
                      <div key={fmt} className={`rounded-xl border p-4 ${cardCls}`}>
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider">
                            {fmt === "long_form" ? "Long-Form Baseline" : "Short-Form Baseline"}
                          </h3>
                          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-400">
                            {String(b.data_status ?? "unavailable")}
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <div className={mutedCls}>Views</div>
                            <div className="font-mono font-semibold">
                              {b.total_views != null ? String(b.total_views) : "Unavailable"}
                            </div>
                          </div>
                          <div>
                            <div className={mutedCls}>Avg CTR</div>
                            <div className="font-mono font-semibold">
                              {b.avg_ctr_pct != null ? `${b.avg_ctr_pct}%` : "Unavailable"}
                            </div>
                          </div>
                          <div>
                            <div className={mutedCls}>Retention</div>
                            <div className="font-mono font-semibold">
                              {b.avg_retention_pct != null ? `${b.avg_retention_pct}%` : "Unavailable"}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className={`rounded-xl border p-4 text-xs ${cardCls}`}>
                  <div className="font-semibold text-sky-400">Transparansi Data & Integritas Analitik</div>
                  <p className={`mt-1 leading-relaxed ${mutedCls}`}>
                    {String(
                      overview?.honesty_notice ??
                        "Metrik bernilai Unavailable berarti data resmi platform belum diimpor atau kredensial API belum aktif."
                    )}
                  </p>
                </div>
              </>
            )}

            {/* TREND INTELLIGENCE */}
            {section === "trends" && (
              <>
                <div className={`flex flex-wrap items-end gap-2 rounded-xl border p-4 ${cardCls}`}>
                  <div className="flex-1 min-w-[200px]">
                    <label className={`mb-1 block text-[11px] ${mutedCls}`}>Niche / Topik Tren</label>
                    <input
                      value={trendNiche}
                      onChange={(e) => setTrendNiche(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          await api.scanTrends({ niche: trendNiche, platform: "youtube", region: "ID" });
                        },
                        "Trend Scout selesai memindai sinyal publik."
                      )
                    }
                    className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                  >
                    Scan Public Trends
                  </button>
                </div>

                <div className="space-y-2.5">
                  {trends.map((t) => (
                    <div key={String(t.id)} className={`rounded-xl border p-4 ${cardCls}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold">{String(t.topic)}</div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            t.is_incomplete
                              ? "bg-amber-500/20 text-amber-400"
                              : "bg-emerald-500/20 text-emerald-400"
                          }`}
                        >
                          {t.is_incomplete ? "Incomplete Signal" : `${String(t.trend_direction)} · ${Math.round(Number(t.confidence ?? 0) * 100)}%`}
                        </span>
                      </div>
                      <div className={`mt-1 text-[11px] ${mutedCls}`}>
                        Sumber: {String(t.source_name)} · Platform: {String(t.platform)} ({String(t.region)})
                      </div>
                      {Boolean(t.source_url) && (
                        <a
                          href={String(t.source_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-[11px] text-sky-400 underline"
                        >
                          {String(t.source_url)}
                        </a>
                      )}
                    </div>
                  ))}
                  {trends.length === 0 && (
                    <p className={`text-xs ${mutedCls}`}>Belum ada laporan tren. Klik "Scan Public Trends" untuk memulai.</p>
                  )}
                </div>
              </>
            )}

            {/* AUDIENCE INTELLIGENCE */}
            {section === "audience" && (
              <>
                <div className={`grid gap-2 rounded-xl border p-4 md:grid-cols-3 ${cardCls}`}>
                  <input
                    value={audSegment}
                    onChange={(e) => setAudSegment(e.target.value)}
                    placeholder="Segmen audiens"
                    className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  />
                  <input
                    value={audQuestion}
                    onChange={(e) => setAudQuestion(e.target.value)}
                    placeholder="Pertanyaan nyata audiens"
                    className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          await api.analyzeAudience({
                            segment: audSegment,
                            niche: trendNiche,
                            observed_questions: [audQuestion],
                          });
                        },
                        "Audience Intelligence memperbarui profil audiens."
                      )
                    }
                    className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                  >
                    Analyze Audience
                  </button>
                </div>

                <div className="space-y-2.5">
                  {audienceList.map((a) => (
                    <div key={String(a.id)} className={`rounded-xl border p-4 text-xs ${cardCls}`}>
                      <div className="font-semibold">{String(a.segment)} · {String(a.interest)}</div>
                      <div className={`mt-1 ${mutedCls}`}>Masalah: {String(a.audience_problem)}</div>
                      <div className="mt-1">Kebutuhan Konten: {String(a.content_need)}</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* COMPETITOR RESEARCH */}
            {section === "competitors" && (
              <>
                <div className={`grid gap-2 rounded-xl border p-4 md:grid-cols-3 ${cardCls}`}>
                  <input
                    value={compChannel}
                    onChange={(e) => setCompChannel(e.target.value)}
                    placeholder="Nama channel kompetitor"
                    className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  />
                  <input
                    value={compTopic}
                    onChange={(e) => setCompTopic(e.target.value)}
                    placeholder="Topik yang dibahas"
                    className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          await api.analyzeCompetitor({
                            channel_name: compChannel,
                            platform: "youtube",
                            topic: compTopic,
                          });
                        },
                        "Analisis celah kompetitor tersimpan."
                      )
                    }
                    className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                  >
                    Analyze Competitor Gap
                  </button>
                </div>

                <div className="space-y-2.5">
                  {competitors.map((c) => (
                    <div key={String(c.id)} className={`rounded-xl border p-4 text-xs ${cardCls}`}>
                      <div className="font-semibold">
                        {String(c.channel_name)} ({String(c.platform)}) — {String(c.topic)}
                      </div>
                      <p className={`mt-1 ${mutedCls}`}>{String(c.content_gap)}</p>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* CONTENT OPPORTUNITIES & SCORING */}
            {(section === "opportunities" || section === "scoring") && (
              <>
                <div className={`grid gap-2 rounded-xl border p-4 md:grid-cols-4 ${cardCls}`}>
                  <input
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="Judul Content Project"
                    className={`md:col-span-2 rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  />
                  <select
                    value={projFormat}
                    onChange={(e) => setProjFormat(e.target.value)}
                    className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  >
                    <option value="short_form">Short-Form (9:16)</option>
                    <option value="long_form">Long-Form (16:9)</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          const p = await api.createContentProject({
                            title: projTitle,
                            niche: projNiche,
                            target_audience: audSegment,
                            platform: "youtube",
                            content_format: projFormat,
                          });
                          setSelectedProjectId(String(p.id));
                          await api.generateContentIdeas({ project_id: String(p.id), count: 3 });
                        },
                        "Content Project & 3 sudut kreatif berhasil dibuat."
                      )
                    }
                    className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                  >
                    + Create & Generate 3 Angles
                  </button>
                </div>

                <div className="space-y-2.5">
                  {ideas.map((idea) => {
                    const sc = idea.latest_score as Record<string, unknown> | null;
                    return (
                      <div key={String(idea.id)} className={`rounded-xl border p-4 text-xs ${cardCls}`}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold">{String(idea.concept)}</div>
                            <div className={`mt-0.5 ${mutedCls}`}>{String(idea.creative_angle)}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {sc && (
                              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300">
                                {String(sc.total_score)}/100 · {String(sc.classification)}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  async () => {
                                    await api.scoreContentIdea(String(idea.id));
                                  },
                                  "Opportunity Score berhasil dihitung."
                                )
                              }
                              className="rounded-md border border-sky-500/40 px-2.5 py-1 text-[11px] font-medium text-sky-400 hover:bg-sky-500/10"
                            >
                              Score
                            </button>
                            {idea.status !== "approved" ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    async () => {
                                      await api.approveContentIdea(String(idea.id));
                                    },
                                    "Ide disetujui & diteruskan ke Script Agent di Production Pipeline!"
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve → Production
                              </button>
                            ) : (
                              <span className="rounded-md bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-400">
                                Approved
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* STRATEGY, PACKAGING, RETENTION */}
            {(section === "strategy" || section === "packaging" || section === "retention") && (
              <>
                <div className={`flex flex-wrap items-center gap-2 rounded-xl border p-4 ${cardCls}`}>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className={`min-w-[240px] flex-1 rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  >
                    <option value="">Pilih Content Project...</option>
                    {projects.map((p) => (
                      <option key={String(p.id)} value={String(p.id)}>
                        {String(p.title)} ({String(p.status)})
                      </option>
                    ))}
                  </select>
                  {section === "strategy" && (
                    <button
                      type="button"
                      disabled={busy || !selectedProjectId}
                      onClick={() =>
                        runAction(
                          async () => {
                            await api.generateStoryBlueprint(selectedProjectId);
                          },
                          "10-beat Storytelling Blueprint & 3 Hook siap."
                        )
                      }
                      className="rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
                    >
                      Generate 10-Beat Blueprint
                    </button>
                  )}
                  {section === "packaging" && (
                    <button
                      type="button"
                      disabled={busy || !selectedProjectId}
                      onClick={() =>
                        runAction(
                          async () => {
                            const res = await api.generatePackaging(selectedProjectId, 3);
                            setPackagingList(res);
                          },
                          "3 konsep judul & thumbnail berhasil dibuat."
                        )
                      }
                      className="rounded-lg bg-fuchsia-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-fuchsia-400 disabled:opacity-50"
                    >
                      Generate 3 Packaging Variants
                    </button>
                  )}
                  {section === "retention" && (
                    <>
                      <button
                        type="button"
                        disabled={busy || !selectedProjectId}
                        onClick={() =>
                          runAction(
                            async () => {
                              const res = await api.reviewRetention(selectedProjectId);
                              setRetentionList(res);
                            },
                            "Editorial Retention Review selesai."
                          )
                        }
                        className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                      >
                        Run Retention Review
                      </button>
                      <button
                        type="button"
                        disabled={busy || !selectedProjectId}
                        onClick={() =>
                          runAction(
                            async () => {
                              await api.repurposeProject(selectedProjectId);
                            },
                            "4 paket Short-Form Repurposing dibuat."
                          )
                        }
                        className="rounded-lg bg-pink-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-pink-400 disabled:opacity-50"
                      >
                        Repurpose Shorts/Reels
                      </button>
                    </>
                  )}
                </div>

                {section === "packaging" && (
                  <div className="grid gap-3 md:grid-cols-3">
                    {packagingList.map((pkg) => (
                      <div key={String(pkg.id)} className={`rounded-xl border p-4 text-xs ${cardCls}`}>
                        <div className="text-[10px] font-semibold uppercase text-fuchsia-400">
                          Variant #{String(pkg.version)} · Untested Design Proposal
                        </div>
                        <div className="mt-1 font-semibold">{String(pkg.title)}</div>
                        <p className={`mt-1.5 ${mutedCls}`}>{String(pkg.design_description)}</p>
                      </div>
                    ))}
                  </div>
                )}

                {section === "retention" && (
                  <div className="space-y-2">
                    {retentionList.map((r) => (
                      <div key={String(r.id)} className={`rounded-xl border p-3.5 text-xs ${cardCls}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-amber-400">{String(r.timestamp)}</span>
                          <span className="rounded bg-slate-700/60 px-2 py-0.5 text-[10px] uppercase">
                            {String(r.severity)}
                          </span>
                        </div>
                        <p className={`mt-1 ${mutedCls}`}>{String(r.observation)}</p>
                        <p className="mt-1 font-medium">Rekomendasi: {String(r.recommendation)}</p>
                      </div>
                    ))}
                  </div>
                )}

                {section === "strategy" && selectedProjectId && (
                  <div className={`rounded-xl border p-4 text-xs ${cardCls}`}>
                    {(() => {
                      const prj = projects.find((p) => String(p.id) === selectedProjectId);
                      const bp = prj?.story_blueprint as Record<string, unknown> | null;
                      if (!bp) {
                        return <p className={mutedCls}>Belum ada blueprint. Klik "Generate 10-Beat Blueprint".</p>;
                      }
                      const beats = (bp.beats as Array<Record<string, unknown>>) ?? [];
                      return (
                        <div className="space-y-2">
                          <div className="font-semibold text-orange-400">10-Beat Storytelling Structure</div>
                          <div className="grid gap-2 md:grid-cols-2">
                            {beats.map((b) => (
                              <div key={String(b.beat)} className="rounded-lg border border-slate-700/50 p-2.5">
                                <div className="font-semibold">
                                  #{String(b.beat)} {String(b.name)}{" "}
                                  <span className={`font-mono text-[10px] ${mutedCls}`}>({String(b.window)})</span>
                                </div>
                                <div className={`mt-0.5 text-[11px] ${mutedCls}`}>{String(b.goal)}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}

            {/* GROWTH ANALYTICS & EXPERIMENTS */}
            {section === "analytics" && (
              <>
                <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 ${cardCls}`}>
                  <div className="text-xs">
                    <div className="font-semibold">Authorized Platform Analytics Sync</div>
                    <div className={mutedCls}>
                      Memeriksa kredensial API resmi YouTube/TikTok/Instagram tanpa membuat angka fiktif.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          const res = await api.syncGrowthAnalytics({ platform: "youtube" });
                          addToast({ level: "info", title: "Analytics Sync", message: String(res.message ?? res.status) });
                        },
                        "Pemeriksaan sinkronisasi analitik selesai."
                      )
                    }
                    className="rounded-lg bg-blue-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-400 disabled:opacity-50"
                  >
                    Check YouTube API Sync
                  </button>
                </div>

                <div className={`grid gap-2 rounded-xl border p-4 md:grid-cols-3 ${cardCls}`}>
                  <input
                    value={expHyp}
                    onChange={(e) => setExpHyp(e.target.value)}
                    placeholder="Hipotesis eksperimen"
                    className={`md:col-span-2 rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          await api.createExperiment({
                            hypothesis: expHyp,
                            content_format: "short_form",
                            audience: audSegment,
                            variant: expVar,
                          });
                        },
                        "Strategy Experiment tercatat."
                      )
                    }
                    className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                  >
                    + Create Experiment
                  </button>
                </div>

                <div className="space-y-2">
                  {experiments.map((e) => (
                    <div key={String(e.id)} className={`rounded-xl border p-3.5 text-xs ${cardCls}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{String(e.variant)}</span>
                        <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] text-blue-300">
                          {String(e.status)} · {String(e.content_format)}
                        </span>
                      </div>
                      <p className={`mt-1 ${mutedCls}`}>{String(e.hypothesis)}</p>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* COMMUNITY INTELLIGENCE */}
            {section === "community" && (
              <>
                <div className={`space-y-2 rounded-xl border p-4 ${cardCls}`}>
                  <label className={`block text-[11px] ${mutedCls}`}>
                    Tempel komentar audiens (satu komentar per baris)
                  </label>
                  <textarea
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className={`w-full rounded-lg border p-2.5 text-xs ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        async () => {
                          const lines = commentText
                            .split("\n")
                            .map((l) => l.trim())
                            .filter(Boolean);
                          await api.analyzeCommunity({ platform: "youtube", comments: lines });
                        },
                        "Community Agent mengelompokkan komentar & draf balasan."
                      )
                    }
                    className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    Analyze Comments
                  </button>
                </div>

                <div className="space-y-2">
                  {community.map((c) => (
                    <div key={String(c.id)} className={`rounded-xl border p-3.5 text-xs ${cardCls}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{String(c.topic)}</span>
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-400">
                          {String(c.sentiment_category)} · {String(c.frequency)}x
                        </span>
                      </div>
                      <div className={`mt-1 ${mutedCls}`}>Contoh: "{String(c.audience_question)}"</div>
                      <div className="mt-1">{String(c.recommended_action)}</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* AI TEAM MANAGEMENT (22 AGENTS) */}
            {section === "team" && (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {agents.map((a) => (
                  <div key={a.id} className={`rounded-xl border p-3.5 text-xs ${cardCls}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{a.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          a.status === "active" || a.status === "processing"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-slate-700/60 text-slate-300"
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <div className={`mt-0.5 text-[11px] ${mutedCls}`}>
                      {a.role} · <Layers className="inline h-3 w-3" /> {a.department}
                    </div>
                    <div className={`mt-1.5 truncate text-[11px] ${mutedCls}`}>{a.current_task}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
