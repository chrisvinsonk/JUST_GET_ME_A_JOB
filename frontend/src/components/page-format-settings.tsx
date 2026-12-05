"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Page format → config/profile.yml (page_format). Server-persisted because the
// CLI and the web must render the same paper size. A profile can also say
// `auto` (the sheet follows the employer's country).

type State = { formats: string[]; default: string; override: string | null };

const LABELS: Record<string, string> = { a4: "A4", letter: "US Letter" };
const HINTS: Record<string, string> = {
  a4: "210 × 297 mm, Europe and most of the world",
  letter: "8.5 × 11 in, US and Canada",
};

export function PageFormatSettings() {
  const [state, setState] = useState<State | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(false);
    fetch("/api/config/page-format")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d: State) => {
        setState(d);
        setChoice(d.override);
      })
      .catch(() => setLoadError(true));
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    if (!state) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/config/page-format", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page_format: choice }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof j.error === "string" ? j.error : "Could not save.");
      } else {
        setState({ ...state, override: choice });
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch {
      setError("Could not save.");
    }
    setSaving(false);
  };

  const unchanged = state !== null && choice === state.override;

  const options: { value: string | null; label: string; hint: string }[] = [
    ...(state?.formats ?? []).map((f) => ({ value: f, label: LABELS[f] ?? f.toUpperCase(), hint: HINTS[f] ?? "" })),
    {
      value: null,
      label: "No preference",
      hint: `Use the project default (${LABELS[state?.default ?? ""] ?? state?.default ?? ""})`,
    },
  ];

  return (
    <div>
      <span className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
        Page format
      </span>
      <div className="rounded-md border-2 border-nb-black bg-nb-white p-4">
        <p className="text-xs leading-relaxed text-nb-black opacity-70">
          Paper size for your CV and cover-letter PDFs. Saved to{" "}
          <span className="font-mono text-nb-black">config/profile.yml</span>. The CLI uses the same
          value, and a <span className="font-mono text-nb-black">--format</span> flag still wins for a
          single render.
        </p>
        {loadError ? (
          <div className="mt-3 text-sm text-nb-black opacity-70">
            <p className="text-nb-red-500">
              Couldn&apos;t read your current page format. Not guessing, to avoid writing a
              preference you never chose into <span className="font-mono text-nb-black">config/profile.yml</span>.
            </p>
            <button
              type="button"
              onClick={load}
              className="mt-2 rounded-md border-2 border-nb-black bg-nb-white px-3 py-1.5 text-xs font-bold transition-colors hover:bg-nb-sage"
            >
              Retry
            </button>
          </div>
        ) : state === null ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-nb-black opacity-70">
            <Loader2 className="size-4 animate-spin" /> Loading…
          </div>
        ) : (
          <>
            {state.override === "auto" && (
              <p className="mt-3 text-xs leading-relaxed text-nb-black opacity-70">
                Your profile is set to <span className="font-mono text-nb-black">auto</span>: each PDF uses the
                sheet for the employer&apos;s country. It stays that way until you pick a size here.
              </p>
            )}
            <div role="group" className="mt-3 grid gap-2 sm:grid-cols-3">
              {options.map((o) => (
                <button
                  key={o.value ?? "unset"}
                  type="button"
                  onClick={() => {
                    setChoice(o.value);
                    setError(null);
                  }}
                  aria-pressed={choice === o.value}
                  className={cn(
                    "rounded-md border-2 border-nb-black px-4 py-2.5 text-left transition-colors max-sm:min-h-[44px]",
                    choice === o.value
                      ? "bg-nb-yellow text-nb-black font-bold border-nb-black"
                      : "bg-nb-white text-nb-black opacity-70 border-nb-black hover:bg-nb-sage hover:text-nb-black",
                  )}
                >
                  <span className="block text-sm font-bold text-nb-black">{o.label}</span>
                  <span className="mt-0.5 block text-xs text-nb-black opacity-50">{o.hint}</span>
                </button>
              ))}
            </div>
            {error && <p role="alert" className="mt-3 text-xs text-nb-red-500">{error}</p>}
            <button
              type="button"
              onClick={save}
              disabled={saving || unchanged}
              className={cn(
                "mt-4 inline-flex items-center gap-2 rounded-md border-2 border-nb-black bg-nb-white px-3 py-1.5 text-xs font-bold transition-colors hover:bg-nb-sage",
                "disabled:pointer-events-none disabled:opacity-60",
              )}
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : saved ? <Check className="size-3.5 text-nb-green-500" /> : null}
              {saved ? "Saved" : "Save page format"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
