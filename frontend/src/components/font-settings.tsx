"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import {
  ROLES, DEFAULTS, getServerSnapshot, getSnapshot, initAppearance, subscribe, updateAppearance,
  type FontChoice, type RoleId,
} from "@/lib/appearance";
import { MAX_FONT_DATA } from "@/lib/appearance-schema";

const COMMON = ["Segoe UI", "Arial", "Verdana", "Tahoma", "Calibri", "Georgia", "Cambria", "Trebuchet MS", "Consolas", "Courier New"];
const opt = { background: "var(--nb-white)", color: "var(--nb-black)" };
const label = "mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-nb-black";
const btn = "rounded-md border-2 border-nb-black px-2.5 py-1.5 text-xs text-nb-black transition-colors hover:bg-nb-yellow hover:text-nb-black";

export function FontSettings() {
  // The same store the sidebar width button uses, so neither can overwrite the other.
  const { settings: a, status, message } = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [fonts, setFonts] = useState<string[]>(COMMON);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void initAppearance();
  }, []);

  // Each change is applied to the current settings at the moment it happens
  // (also for an upload that finishes reading later).
  const setFont = (id: RoleId, f: FontChoice | null) =>
    updateAppearance((cur) => {
      const fonts = { ...cur.fonts };
      if (f) fonts[id] = f;
      else delete fonts[id];
      return { ...cur, fonts };
    });

  async function detect() {
    try {
      // Chromium-only; asks permission to read installed fonts.
      const list = await (window as any).queryLocalFonts?.();
      const families = list ? list.map((f: any) => f.family) : [];
      setFonts([...new Set(families)].sort());
      setMsg("");
    } catch {
      setMsg("Your browser cannot list system fonts. Pick from the common list instead.");
    }
  }

  function upload(id: RoleId, file: File) {
    const r = new FileReader();
    r.onload = () => {
      const data = String(r.result);
      // Refuse before changing the role, so the current font stays in place.
      if (data.length > MAX_FONT_DATA) {
        setMsg("That font file is too large (limit about 3 MB). Your current font was kept.");
        return;
      }
      setMsg("");
      setFont(id, { kind: "upload", family: `UserFont-${id}`, data });
    };
    r.readAsDataURL(file);
  }

  return (
    <div className="mx-auto max-w-2xl px-6 pb-16">
      <h2 className="font-cabinet font-extrabold text-3xl text-nb-black mb-4">Appearance</h2>
      <p className="mt-1 text-sm text-nb-black">
        Fonts, text size and page width. Saved in your config folder (config/ui-appearance.json), so they follow you across browsers.
      </p>
      {status === "error" && (
        <p role="alert" className="mt-3 rounded-md border-2 border-nb-black bg-nb-yellow p-3 text-sm text-nb-black">
          {message} Changes are switched off so the file is not overwritten.
        </p>
      )}

      <fieldset disabled={status !== "ready"} className="contents">
        <span className={cn(label, "mt-8")}>Page width</span>
        <div className="flex gap-2">
          {([
            ["small", "Small", "Centered, narrow"],
            ["medium", "Medium", "Wider, still centered"],
            ["full", "Full", "Uses the whole window"],
          ] as const).map(([w, name, hint]) => (
            <button
              key={w}
              onClick={() => updateAppearance((cur) => ({ ...cur, width: w }))}
              className={cn(
                "flex-1 rounded-md border-2 border-nb-black px-3 py-2 text-left transition-colors",
                a.width === w
                  ? "bg-nb-yellow text-nb-black font-bold"
                  : "bg-nb-white text-nb-black hover:bg-nb-sage",
              )}
            >
              <span className="block text-sm">{name}</span>
              <span className="block text-xs text-nb-black opacity-70">{hint}</span>
            </button>
          ))}
        </div>

        <span className={cn(label, "mt-8")}>Fonts</span>
        <div className="space-y-2">
          {ROLES.map((r) => {
            const cur = a.fonts[r.id];
            return (
              <div key={r.id} className="rounded-md border-2 border-nb-black bg-nb-white p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm text-nb-black">{r.label}</span>
                  <span className="truncate text-xs text-nb-black opacity-70">
                    {cur ? (cur.kind === "upload" ? "uploaded file" : cur.family) : "default"}
                  </span>
                </div>
                <p className="mb-2 text-xs text-nb-black opacity-70">{r.hint}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`${r.label} font`}
                    className="rounded-md border-2 border-nb-black px-2 py-1.5 text-xs"
                    style={opt}
                    value={cur?.kind === "system" ? cur.family : ""}
                    onChange={(e) => setFont(r.id, e.target.value ? { kind: "system", family: e.target.value } : null)}
                  >
                    <option value="" style={opt}>Default</option>
                    {fonts.map((f) => (
                      <option key={f} value={f} style={{ ...opt, fontFamily: f }}>{f}</option>
                    ))}
                  </select>
                  <label className={cn(btn, "cursor-pointer focus-within:ring-2 focus-within:ring-nb-black/60")}>
                    Upload font
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      className="sr-only"
                      aria-label={`Upload a font for ${r.label}`}
                      onChange={(e) => e.target.files?.[0] && upload(r.id, e.target.files[0])}
                    />
                  </label>
                  {cur && (
                    <button className={btn} onClick={() => setFont(r.id, null)}>
                      Reset
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <button className={cn(btn, "mt-2")} onClick={detect}>
          Load all fonts installed on this computer
        </button>
        <p className="mt-2 text-xs text-nb-black opacity-70">
          Only upload fonts you have the right to use. They are stored only in your own config folder.
        </p>

        <span className={cn(label, "mt-8")}>Text size</span>
        <div className="space-y-3 rounded-md border-2 border-nb-black bg-nb-white p-3">
          {([
            ["uiSize", "Interface", 80, 140],
            ["previewSize", "Preview text", 80, 160],
          ] as const).map(([k, name, min, max]) => (
            <div key={k} className="flex items-center gap-3 text-sm">
              <span className="w-28 text-nb-black">{name}</span>
              <input
                type="range"
                aria-label={`${name} text size`}
                min={min}
                max={max}
                step={5}
                value={a[k]}
                className="flex-1 accent-nb-black"
                onChange={(e) => updateAppearance((cur) => ({ ...cur, [k]: Number(e.target.value) }))}
              />
              <span className="w-12 text-right text-xs text-nb-black">{a[k]}%</span>
            </div>
          ))}
          <button className={btn} onClick={() => updateAppearance(() => DEFAULTS)}>
            Reset everything to defaults
          </button>
        </div>
      </fieldset>
      {(msg || (status === "ready" && message)) && (
        <p role="alert" className="mt-2 text-xs text-nb-black">{msg || message}</p>
      )}
    </div>
  );
}
