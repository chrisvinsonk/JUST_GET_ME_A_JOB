// just get me a job — CLI picking utilities.
// Mirrors Career-Ops cli-pick.mjs: picks a usable CLI from installed ones.

export type CliEntry = { id: string; installed?: boolean };

export function keepIfInstalled(savedId: string | null, clis: CliEntry[]): boolean {
  if (!savedId) return false;
  return clis.some((c) => c.id === savedId && c.installed);
}

export function pickDefaultInstalled(clis: CliEntry[], remembered: string | null): string | null {
  // Prefer the remembered CLI if installed
  if (remembered && clis.some((c) => c.id === remembered && c.installed)) return remembered;
  // Otherwise pick the sole installed CLI
  const installed = clis.filter((c) => c.installed);
  if (installed.length === 1) return installed[0].id;
  return null;
}

export function pickSoleInstalled(clis: CliEntry[]): string | null {
  const installed = clis.filter((c) => c.installed);
  return installed.length === 1 ? installed[0].id : null;
}

export function installedCliIds(clis: CliEntry[]): string[] {
  return clis.filter((c) => c.installed).map((c) => c.id);
}
