// just get me a job — config events (localStorage sharing).
// Mirrors Career-Ops config-events.mjs: config changes are written to localStorage
// and dispatched as a custom event so other tabs/windows can react.

export const CONFIG_KEY = "career-ops:config";
export const CONFIG_EVENT = "career-ops:config-changed";

/**
 * Write config to localStorage and dispatch a change event.
 */
export function writeConfig(storage: Storage, target: EventTarget | null, value: Record<string, unknown>) {
  storage.setItem(CONFIG_KEY, JSON.stringify(value));
  target?.dispatchEvent(new Event(CONFIG_EVENT));
}

/**
 * Subscribe to config changes (cross-tab and same-tab).
 */
export function subscribeConfig(target: EventTarget, onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    const key = event.key;
    if (key == null || key === CONFIG_KEY) onChange();
  };
  target.addEventListener("storage", onStorage);
  target.addEventListener(CONFIG_EVENT, onChange);
  return () => {
    target.removeEventListener("storage", onStorage);
    target.removeEventListener(CONFIG_EVENT, onChange);
  };
}
