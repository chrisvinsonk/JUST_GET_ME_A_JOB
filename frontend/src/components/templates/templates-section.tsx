"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { FileText } from "lucide-react";

// Templates section — mirrors Career-Ops TemplatesSection.
// Lists available CV/cover-letter templates from config/templates/.
type TemplatesSectionProps = { kind: "cv" | "cover" };

export function TemplatesSection({ kind }: TemplatesSectionProps) {
  const [templates, setTemplates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const kindLabel = kind === "cv" ? "CV Templates" : "Cover Letter Templates";
  const endpoint = kind === "cv" ? "/api/cv/templates/default" : "/api/cover-letter/templates";

  useState(() => {
    fetch(endpoint)
      .then((r) => r.json())
      .then((d: any) => {
        setTemplates(d.templates ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div>
      <span className="mt-8 mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-nb-black">
        {kindLabel}
      </span>
      <div className="rounded-md border-2 border-nb-black bg-nb-white p-4">
        <p className="text-xs leading-relaxed text-nb-black opacity-70 mb-3">
          Choose a template for your {kind.toLowerCase()}. The template controls layout and styling of generated documents.
        </p>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-nb-black opacity-70">
            Loading…
          </div>
        ) : templates.length === 0 ? (
          <div className="text-sm text-nb-black opacity-50">No templates found.</div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {templates.map((t) => (
              <button
                key={t}
                type="button"
                className={cn(
                  "flex items-center gap-3 rounded-md border-2 border-nb-black bg-nb-white px-3 py-2 text-left transition-colors hover:bg-nb-sage",
                )}
              >
                <FileText className="w-4 h-4 text-nb-black" />
                <span className="text-sm font-bold text-nb-black">{t}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
