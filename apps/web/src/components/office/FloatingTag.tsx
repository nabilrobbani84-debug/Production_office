import React from "react";
import { Html } from "@react-three/drei";
import type { AgentStatus } from "../../types/office";

interface FloatingTagProps {
  label: string;
  sublabel?: string | null;
  status: AgentStatus;
  position?: [number, number, number];
  onClick?: () => void;
  onHoverChange?: (hovered: boolean) => void;
  highlighted?: boolean;
  compact?: boolean;
}

const STATUS_CLASS: Record<AgentStatus, string> = {
  active: "status-active",
  idle: "status-idle",
  offline: "status-offline",
  error: "status-error",
  processing: "status-processing",
};

export const FloatingTag: React.FC<FloatingTagProps> = ({
  label,
  sublabel,
  status,
  position = [0, 1.55, 0],
  onClick,
  onHoverChange,
  highlighted = false,
  compact = false,
}) => {
  return (
    <Html position={position} center zIndexRange={[9, 0]} style={{ pointerEvents: "auto" }}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseLeave={() => onHoverChange?.(false)}
        className={`office-tag ${compact ? "office-tag-compact" : ""} ${
          highlighted ? "ring-2 ring-amber-400" : ""
        }`}
        aria-label={`${label} status ${status}`}
        title={`${label} (${status})${sublabel ? ` — ${sublabel}` : ""}`}
      >
        <span className={`status-dot ${STATUS_CLASS[status] ?? "status-offline"}`} />
        {!compact && (
          <span className="text-left">
            <span>{label}</span>
            {sublabel && (status === "processing" || highlighted) && (
              <span className="office-tag-sub">{sublabel}</span>
            )}
          </span>
        )}
      </button>
    </Html>
  );
};
