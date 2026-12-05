"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Follow-up cadence settings — mirrors Career-Ops followup_cadence config.
// Persisted to config/profile.yml (follow_ups.enabled + followup_cadence).
type Cadence = {
  follow_ups: { enabled: boolean };
  followup_cadence: {
    applied_first_days: number;
    applied_subsequent_days: number;
    applied_max_followups: number;
    reply_window_days: number;
    responded_initial_days: number;
    responded_subsequent_days: number;
    interview_thankyou_days: number;
    interview_followups: boolean;
  };
};

const DEFAULTS: Cadence = {
  follow_ups: { enabled: true },
  followup_cadence: {
    applied_first_days: 7,
    applied_subsequent_days: 7,
    applied_max_followups: 2,
    reply_window_days: 3,
    responded_initial_days: 1,
    responded_subsequent_days: 3,
    interview_thankyou_days: 1,
    interview_followups: false,
  },
};

export function CadenceSettings() {
  const [data, setData] = useState<Cadence | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(false);
    fetch("/api/config/followups")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d: Cadence) => setData({ ...DEFAULTS, ...d, followup_cadence: { ...DEFAULTS.followup_cadence, ...(d.followup_cadence ?? {}) } }))
      .catch(() => setLoadError(true));
  }, []);

  useEffect(load, [load]);

  const save = async () => {
    if (!data) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/config/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof j.error === "string" ? j.error : "Could not save.");
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch {
      setError("Could not save.");
    }
    setSaving(false);
  };

  if (loadError) {
    return (
      <div>
        <span className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
          Follow-up cadence
        </span>
        <div className="rounded-md border-2 border-nb-black bg-nb-white p-4">
          <p className="mt-3 text-sm text-nb-black opacity-70">
            <p className="text-nb-red-500">
              Couldn&apos;t read your follow-up cadence. Not guessing, to avoid writing a
              preference you never chose into <span className="font-mono text-nb-black">config/profile.yml</span>.
            </p>
            <button
              type="button"
              onClick={load}
              className="mt-2 rounded-md border-2 border-nb-black bg-nb-white px-3 py-1.5 text-xs font-bold transition-colors hover:bg-nb-sage"
            >
              Retry
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (data === null) {
    return (
      <div>
        <span className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
          Follow-up cadence
        </span>
        <div className="rounded-md border-2 border-nb-black bg-nb-white p-4">
          <div className="mt-3 flex items-center gap-2 text-sm text-nb-black opacity-70">
            <Loader2 className="size-4 animate-spin" /> Loading…
          </div>
        </div>
      </div>
    );
  }

  const fc = data.followup_cadence;

  return (
    <div>
      <span className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
        Follow-up cadence
      </span>
      <div className="rounded-md border-2 border-nb-black bg-nb-white p-4">
        <p className="text-xs leading-relaxed text-nb-black opacity-70 mb-4">
          When the Follow-ups tracker nudges you. Saved to{" "}
          <span className="font-mono text-nb-black">config/profile.yml</span> — the CLI uses the
          same values.
        </p>

        {/* Track follow-ups toggle */}
        <button
          type="button"
          onClick={() => setData({ ...data, follow_ups: { enabled: !data.follow_ups.enabled } })}
          className="flex w-full items-center justify-between gap-4 rounded-md border-2 border-nb-black bg-nb-white px-4 py-3 text-left transition-colors hover:bg-nb-sage mb-4"
        >
          <span className="min-w-0">
            <span className="block text-sm font-bold text-nb-black">Track follow-ups</span>
            <span className="mt-0.5 block text-xs text-nb-black opacity-70">
              Off hides the Follow-ups page and stops scheduling follow-up dates. Saved as{" "}
              <span className="font-mono text-nb-black">follow_ups.enabled</span>.
            </span>
          </span>
          <span
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              data.follow_ups.enabled ? "bg-nb-black" : "bg-nb-sage/20",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-nb-white shadow transition-transform",
                data.follow_ups.enabled ? "translate-x-[1.375rem]" : "translate-x-0.5",
              )}
            />
          </span>
        </button>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-nb-black">First follow-up</label>
            <input
              type="number"
              value={fc.applied_first_days}
              onChange={(e) => {
                const v = parseInt(e.target.value) || 7;
                setData({ ...data, followup_cadence: { ...fc, applied_first_days: v } });
              }}
              min="1"
              className="rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
            />
            <span className="text-xs text-nb-black opacity-50">days after applying before the 1st nudge is due</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-nb-black">Between follow-ups</label>
            <input
              type="number"
              value={fc.applied_subsequent_days}
              onChange={(e) => {
                const v = parseInt(e.target.value) || 7;
                setData({ ...data, followup_cadence: { ...fc, applied_subsequent_days: v } });
              }}
              min="1"
              className="rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
            />
            <span className="text-xs text-nb-black opacity-50">days between nudges while Applied</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-nb-black">Max follow-ups</label>
            <input
              type="number"
              value={fc.applied_max_followups}
              onChange={(e) => {
                const v = parseInt(e.target.value) || 2;
                setData({ ...data, followup_cadence: { ...fc, applied_max_followups: v } });
              }}
              min="1"
              className="rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
            />
            <span className="text-xs text-nb-black opacity-50">after this many with no reply the lead goes cold</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-nb-black">Reply window</label>
            <input
              type="number"
              value={fc.reply_window_days}
              onChange={(e) => {
                const v = parseInt(e.target.value) || 3;
                setData({ ...data, followup_cadence: { ...fc, reply_window_days: v } });
              }}
              min="1"
              className="rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
            />
            <span className="text-xs text-nb-black opacity-50">answer a company response within this many days</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-nb-black">Responded / assessment cadence</label>
            <div className="flex gap-2">
              <input
                type="number"
                value={fc.responded_initial_days}
                onChange={(e) => {
                  const v = parseInt(e.target.value) || 1;
                  setData({ ...data, followup_cadence: { ...fc, responded_initial_days: v } });
                }}
                min="1"
                className="flex-1 rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
              />
              <span className="text-xs text-nb-black opacity-50">initial</span>
              <input
                type="number"
                value={fc.responded_subsequent_days}
                onChange={(e) => {
                  const v = parseInt(e.target.value) || 3;
                  setData({ ...data, followup_cadence: { ...fc, responded_subsequent_days: v } });
                }}
                min="1"
                className="flex-1 rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
              />
              <span className="text-xs text-nb-black opacity-50">subsequent</span>
            </div>
            <span className="text-xs text-nb-black opacity-50">days between touches while in Responded or Assessment</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-nb-black">Thank-you note</label>
            <input
              type="number"
              value={fc.interview_thankyou_days}
              onChange={(e) => {
                const v = parseInt(e.target.value) || 1;
                setData({ ...data, followup_cadence: { ...fc, interview_thankyou_days: v } });
              }}
              min="1"
              className="rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-sm font-bold"
            />
            <span className="text-xs text-nb-black opacity-50">due within this many days of reaching Interview</span>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-4 pt-4 border-t border-nb-black/20">
          <button
            type="button"
            onClick={() => setData({ ...data, followup_cadence: { ...fc, interview_followups: !fc.interview_followups } })}
            className="flex items-center gap-2 rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-left transition-colors hover:bg-nb-sage"
          >
            <span
              className={cn(
                "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                fc.interview_followups ? "bg-nb-black" : "bg-nb-sage/20",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-4 rounded-full bg-nb-white shadow transition-transform",
                  fc.interview_followups ? "translate-x-[1.125rem]" : "translate-x-0.5",
                )}
              />
            </span>
            <span className="text-sm text-nb-black">Include interview rows in follow-ups</span>
          </button>
        </div>

        {error && <p role="alert" className="mt-3 text-xs text-nb-red-500">{error}</p>}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className={cn(
            "mt-4 inline-flex items-center gap-2 rounded-md border-2 border-nb-black bg-nb-white px-3 py-1.5 text-xs font-bold transition-colors hover:bg-nb-sage",
            "disabled:pointer-events-none disabled:opacity-60",
          )}
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : saved ? <span className="text-nb-green-500">Saved</span> : null}
          {saved ? "Saved" : "Save cadence"}
        </button>
      </div>
    </div>
  );
}
