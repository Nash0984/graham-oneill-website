// Types for pinned-pack.js.
export function recordsFromApi(release: Record<string, unknown>, fetchRules?: typeof fetch): Promise<unknown[]>;
export function loadPinned<T>(options: { release: Record<string, unknown>; inBrowser: boolean; fetchRules?: typeof fetch; fromApi: (release: Record<string, unknown>, fetchRules?: typeof fetch) => Promise<T>; bundled: () => Promise<T>; empty: T }): Promise<{ files: T; source: 'rules API' | 'bundled copy' | null }>;
