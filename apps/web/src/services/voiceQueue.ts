/**
 * Optional Sequential Browser Speech Synthesis Queue for AI Agent Dialogue.
 * - Default MUTED until user explicitly enables audio.
 * - Strictly sequential queue (never plays overlapping voices).
 * - Assigns distinct pitch/rate profiles per agent with Indonesian (id-ID) preference.
 */

const AGENT_VOICE_TUNING: Record<string, { pitch: number; rate: number }> = {
  "ai-director": { pitch: 0.9, rate: 1.0 },
  "script-agent": { pitch: 1.08, rate: 1.04 },
  "voice-agent": { pitch: 1.12, rate: 0.96 },
  "subtitle-agent": { pitch: 1.04, rate: 1.0 },
  "video-team": { pitch: 0.94, rate: 1.04 },
  "qa-team": { pitch: 0.88, rate: 0.98 },
  "youtube-bot": { pitch: 1.0, rate: 1.06 },
  "instagram-bot": { pitch: 1.16, rate: 1.04 },
};

interface QueuedSpeech {
  agentId: string;
  text: string;
}

class VoiceAudioQueue {
  private queue: QueuedSpeech[] = [];
  private speaking = false;
  private muted = true; // Default MUTED per requirement
  private volume = 0.7;
  private mutedAgents = new Set<string>();

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.clear();
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  toggleAgentMute(agentId: string, isMuted: boolean) {
    if (isMuted) this.mutedAgents.add(agentId);
    else this.mutedAgents.delete(agentId);
  }

  clear() {
    this.queue = [];
    this.speaking = false;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  enqueue(agentId: string, text: string) {
    if (this.muted || this.mutedAgents.has(agentId) || !text.trim()) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    // Cap backlog to prevent runaway voice queues
    if (this.queue.length >= 4) {
      this.queue.shift();
    }
    this.queue.push({ agentId, text: text.slice(0, 240) });
    if (!this.speaking) {
      this.pump();
    }
  }

  private pump() {
    if (this.muted || this.queue.length === 0) {
      this.speaking = false;
      return;
    }
    const next = this.queue.shift()!;
    this.speaking = true;

    const utter = new SpeechSynthesisUtterance(next.text);
    const tuning = AGENT_VOICE_TUNING[next.agentId] ?? { pitch: 1.0, rate: 1.0 };
    utter.lang = "id-ID";
    utter.pitch = tuning.pitch;
    utter.rate = tuning.rate;
    utter.volume = this.volume;

    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith("id"));
    if (idVoice) utter.voice = idVoice;

    utter.onend = () => {
      this.speaking = false;
      this.pump();
    };
    utter.onerror = () => {
      this.speaking = false;
      this.pump();
    };
    window.speechSynthesis.speak(utter);
  }
}

export const voiceQueue = new VoiceAudioQueue();
