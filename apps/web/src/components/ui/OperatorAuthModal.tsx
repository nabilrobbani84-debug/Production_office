import React, { useState } from "react";
import { Lock, X } from "lucide-react";
import { api } from "../../services/api";
import { useOfficeStore } from "../../stores/officeStore";

export const OperatorAuthModal: React.FC = () => {
  const open = useOfficeStore((s) => s.authModalOpen);
  const setOpen = useOfficeStore((s) => s.setAuthModalOpen);
  const setAuth = useOfficeStore((s) => s.setAuth);
  const addToast = useOfficeStore((s) => s.addToast);

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      setAuth(res.access_token, res.username);
      setPassword("");
      setOpen(false);
      addToast({
        level: "success",
        title: "Operator Authenticated",
        message: `Signed in as ${res.username}. Protected QA, production, and upload actions are unlocked.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-700/80 bg-[#0b172e] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Lock className="h-4 w-4 text-amber-400" />
            <span>Operator Sign-In</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          <p className="text-xs leading-relaxed text-slate-400">
            Authenticate with your local operator credentials configured in{" "}
            <code className="rounded bg-slate-800 px-1 py-0.5 text-slate-200">.env</code>{" "}
            (<code className="text-slate-300">SEED_ADMIN_USERNAME</code> /{" "}
            <code className="text-slate-300">SEED_ADMIN_PASSWORD</code>).
          </p>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              className="w-full rounded border border-slate-700 bg-[#071022] px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full rounded border border-slate-700 bg-[#071022] px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
