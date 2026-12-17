import type { PaginationMeta } from '../types/api';

const TOKEN_STORAGE_KEY = 'pagepulse_auth_token';
const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;
const CSV_REQUEST_TIMEOUT_MS = 45_000;

const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

let onUnauthorizedCallback: (() => void) | null = null;
export function registerUnauthorizedHandler(handler: () => void): void {
  onUnauthorizedCallback = handler;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  meta?: PaginationMeta;
  error?: {
    code?: string;
    message?: string;
  };
}

export function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      qs.set(key, String(val));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(
        408,
        'REQUEST_TIMEOUT',
        'Request timed out. The server may be waking up—please try again.'
      );
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Please check your connection and try again.'
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function rawRequest<T>(
  path: string,
  options: RequestInit = {},
  withMeta = false
): Promise<ApiEnvelope<T>> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetchWithTimeout(
    `${API_BASE_URL}${path}`,
    {
      ...options,
      headers,
    },
    DEFAULT_REQUEST_TIMEOUT_MS
  );

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload || !payload.success) {
    if (response.status === 401 && token && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    throw new ApiError(
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.message || `Request failed with status ${response.status}`
    );
  }

  if (!withMeta && payload.data === undefined) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'Missing response payload');
  }

  return payload;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await rawRequest<T>(path, { method: 'GET' });
  return res.data as T;
}

export async function apiGetPaginated<T>(
  path: string
): Promise<{ data: T[]; meta: PaginationMeta }> {
  const res = await rawRequest<T[]>(path, { method: 'GET' }, true);
  return {
    data: res.data ?? [],
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await rawRequest<T>(path, {
    method: 'POST',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res.data as T;
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const res = await rawRequest<T>(path, {
    method: 'PATCH',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res.data as T;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await rawRequest<T>(path, { method: 'DELETE' });
  return res.data as T;
}

export async function downloadAuthenticatedCsv(path: string, filename: string): Promise<void> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetchWithTimeout(
    `${API_BASE_URL}${path}`,
    { headers },
    CSV_REQUEST_TIMEOUT_MS
  );
  if (!response.ok) {
    const errPayload = (await response.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new ApiError(
      response.status,
      errPayload?.error?.code || 'EXPORT_FAILED',
      errPayload?.error?.message || 'Failed to export CSV'
    );
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
