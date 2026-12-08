import React from "react";
import { Html } from "@react-three/drei";

interface SpeechBubble3DProps {
  agentName: string;
  accentColor: string;
  text?: string | null;
  typing?: boolean;
  sourceKind?: string;
  onClick?: () => void;
}

const SOURCE_BADGE: Record<string, { label: string; cls: string }> = {
  confirmed_production: { label: "Live", cls: "bg-emerald-100 text-emerald-800" },
  meeting: { label: "Meeting", cls: "bg-indigo-100 text-indigo-800" },
  user_directed: { label: "Direct", cls: "bg-amber-100 text-amber-800" },
  ai_discussion: { label: "Diskusi", cls: "bg-sky-100 text-sky-800" },
  ambient: { label: "Ambient", cls: "bg-slate-200 text-slate-700" },
};

export const SpeechBubble3D: React.FC<SpeechBubble3DProps> = ({
  agentName,
  accentColor,
  text,
  typing = false,
  sourceKind = "confirmed_production",
  onClick,
}) => {
  if (!typing && !text) return null;

  const badge = SOURCE_BADGE[sourceKind] ?? SOURCE_BADGE.ai_discussion;
  const truncated = text && text.length > 98 ? `${text.slice(0, 95)}...` : text;

  return (
    <Html position={[0, 2.28, 0]} center zIndexRange={[14, 0]} style={{ pointerEvents: "auto" }}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        className="group relative max-w-[230px] rounded-xl border border-slate-200 bg-white/96 px-3 py-2 text-left text-slate-900 shadow-2xl transition hover:scale-[1.03]"
        aria-label={`Speech bubble from ${agentName}`}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-900">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>{agentName}</span>
          </span>
          <span className={`rounded px-1.5 py-0.2 text-[8px] font-semibold ${badge.cls}`}>
            {badge.label}
          </span>
        </div>

        {typing ? (
          <div className="flex items-center gap-1 py-0.5 text-[10px] text-slate-500">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" />
            <span className="ml-1">mengetik...</span>
          </div>
        ) : (
          <p className="text-[10px] leading-snug text-slate-800">{truncated}</p>
        )}

        {/* Speech bubble pointer tail */}
        <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-slate-200 bg-white/96" />
      </button>
    </Html>
  );
};
