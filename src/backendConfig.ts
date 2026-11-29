// =============================================================================
// External Backend & Cross-Device API Configuration Layer
// Supports both same-origin Node/Express hosting and static hosting (GitHub Pages)
// connected to a deployed external backend via VITE_API_BASE_URL or ?apiBase=
// =============================================================================

const STORAGE_CUSTOM_API_BASE_KEY = 'chess_royale_api_base_url';

function sanitizeApiBase(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\/[a-zA-Z0-9._:-]+(\/.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function getExternalApiBase(): string {
  // 1. Build-time environment variable (e.g. GitHub Actions vars.VITE_API_BASE_URL or .env)
  try {
    const envVal = (import.meta as unknown as { env?: Record<string, unknown> })?.env
      ?.VITE_API_BASE_URL;
    const cleanedEnv = sanitizeApiBase(envVal);
    if (cleanedEnv) return cleanedEnv;
  } catch {
    // ignore
  }

  if (typeof window === 'undefined') return '';

  // 2. Runtime global injection (window.__CHESS_ROYALE_API_BASE__)
  const globalVal = sanitizeApiBase(
    (window as unknown as { __CHESS_ROYALE_API_BASE__?: unknown }).__CHESS_ROYALE_API_BASE__
  );
  if (globalVal) return globalVal;

  // 3. Optional ?apiBase=https://... query parameter (persisted cleanly for mobile/PC testing)
  try {
    const params = new URLSearchParams(window.location.search);
    const paramVal = params.get('apiBase');
    if (paramVal === 'clear' || paramVal === 'reset') {
      localStorage.removeItem(STORAGE_CUSTOM_API_BASE_KEY);
      return '';
    }
    const cleanedParam = sanitizeApiBase(paramVal);
    if (cleanedParam) {
      localStorage.setItem(STORAGE_CUSTOM_API_BASE_KEY, cleanedParam);
      return cleanedParam;
    }
    const saved = sanitizeApiBase(localStorage.getItem(STORAGE_CUSTOM_API_BASE_KEY));
    if (saved) return saved;
  } catch {
    // ignore
  }

  return '';
}

export function isStaticFrontendHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  return (
    host.includes('github.io') ||
    host.includes('zipline') ||
    window.location.protocol === 'file:'
  );
}

export function hasLiveCrossDeviceBackend(): boolean {
  if (getExternalApiBase()) return true;
  return !isStaticFrontendHost();
}

export function buildApiUrl(apiPath: string): string {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = getExternalApiBase();
  return base ? `${base}${cleanPath}` : cleanPath;
}
