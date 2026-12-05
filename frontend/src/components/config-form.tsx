"use client";

import { useEffect, useState } from "react";
import { Check, Terminal, Loader2, CircleDashed, ExternalLink, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CadenceSettings } from "@/components/followups/cadence-settings";
import { PageFormatSettings } from "@/components/page-format-settings";
import { TemplatesSection } from "@/components/templates/templates-section";
import { writeConfig, CONFIG_KEY } from "@/lib/config-events";
import { keepIfInstalled, pickDefaultInstalled } from "@/lib/cli-pick";
import { readSavedCliId, persistCliId } from "@/lib/saved-cli";

type Cli = {
  id: string;
  name: string;
  run: string;
  url: string;
  installed: boolean;
  path: string | null;
};

type Mode = "cli" | "key" | "manual";

const PROVIDERS = [
  { id: "anthropic", label: "Anthropic (Claude)" },
  { id: "openai", label: "OpenAI" },
  { id: "google", "label": "Google (Gemini)" },
  { id: "openrouter", label: "OpenRouter" },
] as const;

type Appearance = {
  fonts: Record<string, unknown>;
  uiSize: number;
  previewSize: number;
  width: string;
  logos: boolean;
};

export function ConfigForm() {
  const [mode, setMode] = useState<Mode>("cli");
  const [clis, setClis] = useState<Cli[] | null>(null);
  const [cliId, setCliId] = useState<string>("");
  const [provider, setProvider] = useState("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [logos, setLogos] = useState(true);
  const [saved, setSaved] = useState(false);

  // Load saved prefs
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (v.mode === "cli") setMode("cli");
        if (v.cliId) setCliId(v.cliId);
        if (v.provider) setProvider(v.provider);
        if (typeof v.logos === "boolean") setLogos(v.logos);
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Load appearance from server (logos persisted here too)
  useEffect(() => {
    fetch("/api/config/appearance")
      .then((r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((d: Appearance | null) => {
        if (d && typeof d.logos === "boolean") setLogos(d.logos);
      })
      .catch(() => {
        /* appearance may not exist yet; keep local value */
      });
  }, []);

  // Detect installed CLIs
  useEffect(() => {
    fetch("/api/config/clis")
      .then((r) => r.json())
      .then((d: any) => {
        const list: Cli[] = d.clis ?? [];
        setClis(list);
        setCliId((prev) => {
          if (keepIfInstalled(prev, list)) return prev;
          return pickDefaultInstalled(list, typeof d.remembered === "string" ? d.remembered : null) ?? "";
        });
      })
      .catch(() => setClis([]));
  }, []);

  // Persist the highlighted CLI when Config was never saved.
  useEffect(() => {
    if (clis && cliId && !readSavedCliId()) persistCliId(cliId);
  }, [clis, cliId]);

  function save() {
    // The API key is deliberately NOT persisted: nothing reads it yet and a
    // secret must never sit in clear-text localStorage.
    writeConfig(localStorage, window, { mode, cliId, provider, logos });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const installed = clis?.filter((c) => c.installed) ?? [];

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="font-cabinet font-extrabold text-3xl text-nb-black mb-2">Config</h1>
      <p className="mt-1 text-sm text-nb-black">
        Run just get me a job on your own AI, right on your computer. Your CV and data never leave your machine.
      </p>

      {/* Engine mode */}
      <label className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
        AI Engine
      </label>
      <div>
        <ModeCard
          active={mode === "cli"}
          onClick={() => setMode("cli")}
          icon={Terminal}
          title="Use an AI tool you have"
          hint="Recommended"
        />
      </div>

      <div className="mt-6">
        {mode === "cli" && (
          <div>
            <p className="mb-1 text-sm text-nb-black">
              just get me a job uses an AI tool you already have — signed in, your own usage, nothing to paste.
            </p>
            <p className="mb-3 text-xs text-nb-black opacity-70">
              Works with Claude Code, Codex, OpenCode and more — free ones work great.
            </p>
            {clis === null ? (
              <div className="flex items-center gap-2 text-sm text-nb-black opacity-70">
                <Loader2 className="size-4 animate-spin" /> Checking what&apos;s on your computer…
              </div>
            ) : installed.length === 0 ? (
              <div className="rounded-md border-2 border-nb-black bg-nb-white p-4 text-sm text-nb-black">
                No AI tool yet? Free options like <span className="text-nb-black font-bold">OpenCode</span> with Qwen or GLM work great.{" "}
                <a href="https://opencode.ai" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-nb-black font-bold hover:underline">
                  Get OpenCode <ExternalLink className="size-3" />
                </a>
              </div>
            ) : (
              <div className="space-y-2">
                {clis.map((c) => {
                  const selected = c.id === cliId;
                  const rowClassName = cn(
                    "flex items-center gap-3 rounded-md border-2 border-nb-black px-4 py-3 text-sm transition-colors",
                    selected
                      ? "bg-nb-yellow border-nb-black"
                      : c.installed
                        ? "bg-nb-white border-nb-black"
                        : "border-nb-black/40 bg-nb-white/20",
                  );

                  if (c.installed) {
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCliId(c.id)}
                        aria-pressed={selected}
                        className={cn(rowClassName, "w-full cursor-pointer text-left")}
                      >
                        <Check className="text-nb-green-500" size={4} />
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          <span className={cn("font-bold", selected ? "text-nb-black" : "")}>
                            {c.name}
                          </span>
                          <span className="font-mono text-xs text-nb-black opacity-70">{c.run}</span>
                        </span>
                        <span className="hidden max-w-[40%] shrink-0 truncate text-xs text-nb-black opacity-50 sm:block">
                          {c.path}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div key={c.id} className={rowClassName}>
                      <Circle className="text-nb-black opacity-40" size={4} />
                      <button
                        type="button"
                        disabled
                        className="flex flex-1 items-center gap-2 text-left max-sm:min-h-[44px] cursor-default"
                      >
                        <span className="font-bold text-nb-black opacity-70">{c.name}</span>
                        <span className="font-mono text-xs text-nb-black opacity-50">{c.run}</span>
                      </button>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center justify-center gap-1 text-xs text-nb-black font-bold hover:underline max-sm:min-h-[44px]"
                      >
                        Install <ExternalLink className="size-3" />
                      </a>
                    </div>
                  );
                })}
                {installed.length === 0 && (
                  <p className="rounded-md border-2 border-nb-black bg-nb-white p-4 text-xs text-nb-black">
                    No supported CLI found on your PATH. Install one (e.g. Claude Code, Gemini CLI, OpenCode) to get started.
                  </p>
                )}
                <p className="mt-2 text-[11px] leading-relaxed text-nb-black opacity-50">
                  Best on <span className="text-nb-black font-bold">Claude Code</span> (live progress, the agentic apply + AI search,
                  reliable evaluation persistence). Other CLIs work for the core flows with reduced features.
                </p>
              </div>
            )}
          </div>
        )}

        {mode === "key" && (
          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
                Provider
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProvider(p.id)}
                    className={cn(
                      "rounded-md border-2 border-nb-black px-4 py-2.5 text-left text-sm transition-colors",
                      provider === p.id
                        ? "bg-nb-yellow text-nb-black font-bold border-nb-black"
                        : "bg-nb-white text-nb-black opacity-70 border-nb-black hover:bg-nb-sage hover:text-nb-black",
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
                Paste an AI key
              </label>
              <p className="mb-2 text-xs text-nb-black opacity-70">
                Bring a key from OpenAI, Anthropic, and others.
              </p>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-…"
                autoComplete="off"
                className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2.5 font-mono text-sm outline-none transition-colors focus:border-nb-black/50"
              />
              <p className="mt-2 text-xs text-nb-black opacity-70">
                Stored only in this browser — never sent anywhere but your chosen provider.
              </p>
            </div>
          </div>
        )}

        {mode === "manual" && (
          <div className="rounded-md border-2 border-nb-black bg-nb-white p-4 text-sm text-nb-black opacity-70">
            The easiest way in — no keys, nothing to set up. On the roadmap.
          </div>
        )}
      </div>

      {/* Appearance / privacy */}
      <label className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
        Appearance
      </label>
      <button
        type="button"
        onClick={() => {
          setLogos((v) => !v);
          // Persist logos to the server (config/ui-appearance.json) right away
          void fetch("/api/config/appearance", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ logos: !logos }),
          }).catch(() => {});
        }}
        className="flex w-full items-center justify-between gap-4 rounded-md border-2 border-nb-black bg-nb-white px-4 py-3 text-left transition-colors hover:bg-nb-sage"
      >
        <span className="min-w-0">
          <span className="block text-sm font-bold text-nb-black">Company logos</span>
          <span className="mt-0.5 block text-xs text-nb-black opacity-70">
            Show each company&apos;s real logo. Fetched once through your local server and cached on
            disk — only the employer domain is sent to a third party. Off = colored monograms only.
          </span>
        </span>
        <span
          className={cn(
            "relative h-6 w-11 shrink-0 rounded-full transition-colors",
            logos ? "bg-nb-black" : "bg-nb-sage/20",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-5 rounded-full bg-nb-white shadow transition-transform",
              logos ? "translate-x-[1.375rem]" : "translate-x-0.5",
            )}
          />
        </span>
      </button>

      <CadenceSettings />
      <PageFormatSettings />
      <TemplatesSection kind="cv" />
      <TemplatesSection kind="cover" />

      <div className="mt-8 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-full bg-nb-black px-5 py-2 text-sm font-bold text-nb-white transition-colors hover:bg-nb-sage",
          )}
        >
          {saved ? <Check className="size-4" /> : null}
          {saved ? "Saved" : "Save config"}
        </button>
        <span className="text-xs text-nb-black opacity-50">Local-first · on our roadmap</span>
      </div>
    </div>
  );
}

function ModeCard({
  active,
  onClick,
  icon: Icon,
  title,
  hint,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={cn(
        "flex flex-col gap-1.5 rounded-md border-2 border-nb-black px-4 py-3 text-left transition-colors",
        disabled
          ? "cursor-not-allowed border-nb-black bg-nb-white/20 opacity-55"
          : active
            ? "bg-nb-yellow border-nb-black"
            : "border-nb-black bg-nb-white hover:bg-nb-sage",
      )}
    >
      <Icon className={cn("size-4", active && !disabled ? "text-nb-black" : "text-nb-black opacity-50")} />
      <span className="text-sm font-bold text-nb-black">{title}</span>
      <span className="text-xs text-nb-black opacity-70">{hint}</span>
    </button>
  );
}
