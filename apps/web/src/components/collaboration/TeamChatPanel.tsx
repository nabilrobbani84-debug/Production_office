import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  MessageSquare,
  Search,
  Send,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "../../services/api";
import { voiceQueue } from "../../services/voiceQueue";
import { useOfficeStore } from "../../stores/officeStore";
import type { CollabMessage } from "../../types/office";

type ChatTab = "all" | "direct" | "tasks" | "meetings";

const SOURCE_TAG: Record<string, { text: string; cls: string }> = {
  confirmed_production: { text: "Confirmed Task", cls: "bg-emerald-500/20 text-emerald-300" },
  meeting: { text: "Meeting", cls: "bg-indigo-500/25 text-indigo-300" },
  user_directed: { text: "User Chat", cls: "bg-amber-500/20 text-amber-300" },
  ai_discussion: { text: "Diskusi Tim", cls: "bg-sky-500/20 text-sky-300" },
  ambient: { text: "Ambient", cls: "bg-slate-700 text-slate-300" },
};

const QUICK_PROMPTS = [
  { label: "Laporan progres hari ini", target: "ai-director", text: "AI Director, bagaimana progres produksi video hari ini?" },
  { label: "Diskusi Script & Subtitle", action: "discuss", sender: "script-agent", receiver: "subtitle-agent", topic: "pembagian segmen naskah & timing subtitle" },
  { label: "Feedback Voice -> Script", action: "discuss", sender: "voice-agent", receiver: "script-agent", topic: "kelancaran intonasi voice-over" },
  { label: "Koordinasi YouTube & IG", action: "discuss", sender: "youtube-bot", receiver: "instagram-bot", topic: "penyelarasan jadwal distribusi konten" },
];

export const TeamChatPanel: React.FC = () => {
  const open = useOfficeStore((s) => s.teamChatOpen);
  const setOpen = useOfficeStore((s) => s.setTeamChatOpen);
  const messages = useOfficeStore((s) => s.messages);
  const meetings = useOfficeStore((s) => s.meetings);
  const agents = useOfficeStore((s) => s.agents);
  const activeConversationId = useOfficeStore((s) => s.activeConversationId);
  const audioMuted = useOfficeStore((s) => s.audioMuted);
  const audioVolume = useOfficeStore((s) => s.audioVolume);
  const ambientEnabled = useOfficeStore((s) => s.ambientEnabled);

  const appendMessage = useOfficeStore((s) => s.appendMessage);
  const upsertMeeting = useOfficeStore((s) => s.upsertMeeting);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const selectAgent = useOfficeStore((s) => s.selectAgent);
  const setActiveConversationId = useOfficeStore((s) => s.setActiveConversationId);
  const setAudioMuted = useOfficeStore((s) => s.setAudioMuted);
  const setAudioVolume = useOfficeStore((s) => s.setAudioVolume);
  const setAmbientEnabled = useOfficeStore((s) => s.setAmbientEnabled);
  const addToast = useOfficeStore((s) => s.addToast);

  const [tab, setTab] = useState<ChatTab>("all");
  const [search, setSearch] = useState("");
  const [agentFilter, setAgentFilter] = useState("all");
  const [targetAgent, setTargetAgent] = useState("ai-director");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Meeting composer state
  const [meetingTitle, setMeetingTitle] = useState("Evaluasi Produksi Harian");
  const [meetingAgenda, setMeetingAgenda] = useState("Review naskah, audio, hasil render FFmpeg, dan kesiapan QA.");
  const [meetingParticipants, setMeetingParticipants] = useState<string[]>([
    "ai-director",
    "script-agent",
    "voice-agent",
    "video-team",
    "qa-team",
  ]);

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (activeConversationId && m.conversation_id !== activeConversationId) return false;
      if (tab === "direct" && m.source_kind !== "user_directed") return false;
      if (tab === "tasks" && !m.related_task_id) return false;
      if (agentFilter !== "all" && m.sender_id !== agentFilter && m.receiver_id !== agentFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.content.toLowerCase().includes(q) ||
          m.sender_name.toLowerCase().includes(q) ||
          (m.receiver_name ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [messages, tab, agentFilter, search, activeConversationId]);

  const focusAgentIn3D = (msg: CollabMessage) => {
    const idToFocus = msg.sender_id === "user" ? msg.receiver_id : msg.sender_id;
    const found = agents.find((a) => a.id === idToFocus);
    if (found) {
      selectDepartment(found.department, found.position);
      selectAgent(found.id);
    }
  };

  const handleSendChat = async (e?: React.FormEvent, overrideText?: string, overrideTarget?: string) => {
    e?.preventDefault();
    const content = (overrideText ?? input).trim();
    const dest = overrideTarget ?? targetAgent;
    if (!content || sending) return;
    setSending(true);
    try {
      const res = await api.sendUserChat({ target_agent_id: dest, content });
      if (res.user_message) appendMessage(res.user_message);
      if (res.agent_reply) appendMessage(res.agent_reply);
      if (!overrideText) setInput("");
    } catch (err) {
      addToast({
        level: "error",
        title: "Gagal Mengirim Pesan",
        message: err instanceof Error ? err.message : "Backend tidak merespons.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleQuickDiscussion = async (sender: string, receiver: string, topic: string) => {
    if (sending) return;
    setSending(true);
    try {
      const res = await api.startDiscussion({ sender_id: sender, receiver_id: receiver, topic });
      res.messages.forEach((m) => appendMessage(m));
      const found = agents.find((a) => a.id === sender);
      if (found) selectDepartment(found.department, found.position);
    } catch (err) {
      addToast({
        level: "error",
        title: "Gagal Memulai Diskusi",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSending(false);
    }
  };

  const handleStartMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || !meetingTitle.trim()) return;
    setSending(true);
    try {
      // Focus 3D camera onto Room A conference zone where agents gather!
      selectDepartment("planning", [-3.35, 0.25, -1.35]);
      const res = await api.startMeeting({
        title: meetingTitle.trim(),
        agenda: meetingAgenda.trim(),
        participant_ids: meetingParticipants,
      });
      upsertMeeting(res.meeting);
      res.messages.forEach((m) => appendMessage(m));
      addToast({
        level: "success",
        title: "Meeting Selesai",
        message: `${res.meeting.title} — ${res.meeting.action_items.length} action item tersimpan.`,
      });
    } catch (err) {
      addToast({
        level: "error",
        title: "Meeting Gagal",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSending(false);
    }
  };

  const toggleParticipant = (id: string) => {
    if (id === "ai-director") return;
    setMeetingParticipants((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id].slice(0, 6)
    );
  };

  const toggleAudio = () => {
    const next = !audioMuted;
    setAudioMuted(next);
    voiceQueue.setMuted(next);
  };

  const toggleAmbient = async () => {
    const next = !ambientEnabled;
    setAmbientEnabled(next);
    try {
      await api.updateCollabSettings(next);
    } catch {
      // keep local state
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 420, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 420, opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-auto fixed bottom-44 right-4 top-16 z-30 flex w-[min(94vw,430px)] flex-col overflow-hidden rounded-lg border border-slate-700/85 bg-[#081327]/95 shadow-2xl backdrop-blur-md"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-amber-400" />
              <div>
                <h2 className="text-xs font-bold text-slate-100">Team Collaboration &amp; Meetings</h2>
                <p className="text-[10px] text-slate-400">Klik pesan untuk fokus kamera ke karakter 3D</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Voice audio toggle (default MUTED) */}
              <button
                type="button"
                onClick={toggleAudio}
                className={`rounded border px-2 py-1 text-[10px] inline-flex items-center gap-1 ${
                  audioMuted
                    ? "border-slate-700 bg-[#0b172e] text-slate-400"
                    : "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                }`}
                title={audioMuted ? "Aktifkan suara TTS percakapan" : "Bisukan suara percakapan"}
              >
                {audioMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{audioMuted ? "Muted" : "Audio On"}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close team chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Sub-controls: Tabs + Audio volume + Ambient toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#071022] px-3 py-1.5 text-[11px]">
            <div className="flex gap-1">
              {(
                [
                  ["all", "All Team"],
                  ["direct", "Direct"],
                  ["tasks", "Tasks"],
                  ["meetings", `Meetings (${meetings.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setActiveConversationId(null);
                  }}
                  className={`rounded px-2 py-1 text-[10px] font-medium ${
                    tab === id ? "bg-slate-800 text-amber-300" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!audioMuted && (
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.1}
                  value={audioVolume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setAudioVolume(v);
                    voiceQueue.setVolume(v);
                  }}
                  className="w-14 accent-emerald-400"
                  title="Volume suara agent"
                />
              )}
              <button
                type="button"
                onClick={toggleAmbient}
                className={`rounded border px-1.5 py-0.5 text-[9px] ${
                  ambientEnabled
                    ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 text-slate-500"
                }`}
                title="Aktifkan/matikan dialog ambient kantor"
              >
                Ambient: {ambientEnabled ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          {/* Meetings Tab */}
          {tab === "meetings" ? (
            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
              <form
                onSubmit={handleStartMeeting}
                className="space-y-2 rounded border border-indigo-500/30 bg-indigo-950/20 p-3"
              >
                <div className="flex items-center gap-1.5 font-semibold text-indigo-300">
                  <Users className="h-3.5 w-3.5" />
                  <span>Panggil Tim ke Ruang Meeting (Room A)</span>
                </div>
                <input
                  type="text"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  placeholder="Topik rapat..."
                  required
                  className="w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={meetingAgenda}
                  onChange={(e) => setMeetingAgenda(e.target.value)}
                  placeholder="Agenda rapat..."
                  className="w-full rounded border border-slate-700 bg-[#071022] px-2.5 py-1.5 text-xs text-slate-100"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {agents.slice(0, 10).map((a) => {
                    const checked = meetingParticipants.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleParticipant(a.id)}
                        className={`rounded border px-2 py-0.5 text-[10px] ${
                          checked
                            ? "border-indigo-400 bg-indigo-500/25 text-indigo-200"
                            : "border-slate-700 bg-[#071022] text-slate-400"
                        }`}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  disabled={sending}
                  className="w-full rounded bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                >
                  {sending ? "Rapat sedang berlangsung..." : "Mulai Meeting di Kantor 3D"}
                </button>
              </form>

              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Riwayat Meeting &amp; Action Items
                </div>
                {meetings.length === 0 ? (
                  <p className="py-4 text-center text-slate-500">Belum ada riwayat meeting.</p>
                ) : (
                  meetings.map((m) => (
                    <div key={m.id} className="rounded border border-slate-800 bg-[#0b1830] p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">{m.title}</span>
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                          {m.status}
                        </span>
                      </div>
                      {m.summary && <p className="mt-1 text-[11px] text-slate-300">{m.summary}</p>}
                      {m.action_items.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-slate-800 pt-1.5">
                          {m.action_items.map((item) => (
                            <li key={item.id} className="flex items-start gap-1.5 text-[10px] text-slate-300">
                              <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                              <span>
                                <strong className="text-slate-200">{item.assigned_agent_id}:</strong>{" "}
                                {item.task_description}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Search & Agent Filter */}
              <div className="flex items-center gap-2 border-b border-slate-800/80 px-3 py-2 text-xs">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari pesan..."
                    className="w-full rounded border border-slate-700 bg-[#071022] py-1 pl-7 pr-2 text-[11px] text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <select
                  value={agentFilter}
                  onChange={(e) => setAgentFilter(e.target.value)}
                  className="rounded border border-slate-700 bg-[#071022] px-2 py-1 text-[11px] text-slate-200"
                >
                  <option value="all">Semua Agent</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {activeConversationId && (
                <div className="flex items-center justify-between bg-amber-500/10 px-3 py-1 text-[10px] text-amber-300">
                  <span>Menampilkan thread aktif ({activeConversationId})</span>
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(null)}
                    className="underline hover:text-white"
                  >
                    Tampilkan semua
                  </button>
                </div>
              )}

              {/* Messages Feed */}
              <div className="flex-1 space-y-2 overflow-y-auto p-3 text-xs">
                {filteredMessages.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    Belum ada percakapan. Kirim instruksi ke AI Director atau picu diskusi cepat di bawah.
                  </div>
                ) : (
                  filteredMessages.map((m) => {
                    const tag = SOURCE_TAG[m.source_kind] ?? SOURCE_TAG.ai_discussion;
                    const isUser = m.sender_id === "user";
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => focusAgentIn3D(m)}
                        className={`w-full rounded-lg border p-2.5 text-left transition hover:border-amber-400/50 ${
                          isUser
                            ? "border-amber-500/35 bg-amber-950/20"
                            : "border-slate-800 bg-[#0b1830]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: m.sender_color }}
                            />
                            <span className="font-semibold text-slate-100">{m.sender_name}</span>
                            {m.receiver_name && m.receiver_name !== "all" && (
                              <span className="text-[10px] text-slate-400">→ {m.receiver_name}</span>
                            )}
                          </div>
                          <span className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${tag.cls}`}>
                            {tag.text}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">{m.content}</p>
                        <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                          <span className="font-mono">{m.message_type}</span>
                          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Quick Collaborative Action Chips */}
              <div className="flex flex-wrap gap-1 border-t border-slate-800/80 bg-[#071022] px-3 py-1.5">
                {QUICK_PROMPTS.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      if (qp.action === "discuss" && qp.sender && qp.receiver && qp.topic) {
                        handleQuickDiscussion(qp.sender, qp.receiver, qp.topic);
                      } else if (qp.text && qp.target) {
                        handleSendChat(undefined, qp.text, qp.target);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#0b1830] px-2 py-0.5 text-[10px] text-slate-300 hover:border-amber-400 hover:text-amber-200 disabled:opacity-50"
                  >
                    <Sparkles className="h-2.5 w-2.5 text-amber-400" />
                    <span>{qp.label}</span>
                  </button>
                ))}
              </div>

              {/* Direct User Composer */}
              <form
                onSubmit={(e) => handleSendChat(e)}
                className="flex items-center gap-1.5 border-t border-slate-800 bg-[#071022] p-2.5"
              >
                <select
                  value={targetAgent}
                  onChange={(e) => setTargetAgent(e.target.value)}
                  className="w-28 shrink-0 rounded border border-slate-700 bg-[#0b1830] px-1.5 py-1.5 text-[10px] text-amber-300"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Kirim instruksi / pertanyaan..."
                  className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0b1830] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="rounded bg-amber-500 p-1.5 text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
