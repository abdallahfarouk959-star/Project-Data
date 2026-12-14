import { useSyncExternalStore } from 'react';
const demoEngine = () => import('./standaloneEngine');

export type Row = Record<string, unknown>;
export interface Health { status: string; connected: boolean; mode?: 'live' | 'demo'; database: string; server: string; authentication: string; totalRows: number | null; tables: { Table_Name: string; Row_Count: number }[]; checkedAt: string; message?: string }
export interface Tournament extends Row { Tournament_ID: number; Name: string; Start_Date: string; End_Date: string; Location: string; Registration_Fee: number; Status: 'Upcoming' | 'Ongoing' | 'Finished'; Game_ID: number; Game_Title?: string; Duration_Days?: number; Matches_Count?: number }
export interface Match extends Row { Match_ID: number; Match_Date: string; Stage: string; Format: 1 | 3 | 5; Tournament_ID: number; Referee_ID: number; Tournament_Name?: string; Referee_Name?: string; teams?: Row[] }
export interface AnalyticalQuery { id: number; section: number; sectionTitle: string; title: string; businessQuestion: string; concepts: string[]; sql: string; isQualityCheck: boolean }
export interface QueryResult { queryId: number; data: Row[]; columns: string[]; rowCount: number; executionTimeMs: number; passed?: boolean }
export interface ApiPagination { page: number; limit: number; total: number }
export interface ApiCollection<T extends Row = Row> { data: T[]; pagination: ApiPagination }

export type ConnectionMode = 'live' | 'demo';
export interface ConnectionState { mode: ConnectionMode; probing: boolean; health?: Health }
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
let adminToken = typeof localStorage === 'undefined' ? '' : localStorage.getItem('arena-admin-token') ?? '';
let connection: ConnectionState = { mode: 'demo', probing: true };
let initialized = false;
let probePromise: Promise<ConnectionMode> | undefined;
const subscribers = new Set<() => void>();

function publish(next: Partial<ConnectionState>) { connection = { ...connection, ...next }; for (const listener of subscribers) listener(); }
export function getConnectionState(): ConnectionState { return connection; }
export function subscribeConnection(listener: () => void) { subscribers.add(listener); return () => subscribers.delete(listener); }
export function useConnectionState() { return useSyncExternalStore(subscribeConnection, getConnectionState, getConnectionState); }
export function setAdminToken(token: string) { adminToken = token.trim(); if (typeof localStorage !== 'undefined') { if (adminToken) localStorage.setItem('arena-admin-token', adminToken); else localStorage.removeItem('arena-admin-token'); } }
export function getAdminToken() { return adminToken; }

async function probe(timeoutMs = 800): Promise<ConnectionMode> {
  publish({ probing: true });
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${BASE_URL}/api/system/health`, { signal: controller.signal, headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {} });
    const health = await response.json().catch(() => undefined) as Health | undefined;
    // Any HTTP response proves the Express server is present, even if SQL Server is down.
    if (!response.status) throw new Error('Health endpoint did not respond.');
    publish({ mode: 'live', probing: false, health: health ? { ...health, mode: 'live' } : undefined });
    return 'live';
  } catch {
    await (await demoEngine()).initializeDemo();
    publish({ mode: 'demo', probing: false, health: undefined });
    return 'demo';
  } finally { clearTimeout(timer); }
}

export async function initializeConnection(): Promise<ConnectionMode> {
  if (probePromise) return probePromise;
  if (initialized) return connection.mode;
  probePromise = probe(800).finally(() => { initialized = true; probePromise = undefined; });
  return probePromise;
}

export async function retryLiveConnection(): Promise<boolean> {
  initialized = false;
  const mode = await initializeConnection();
  return mode === 'live';
}

export async function resetDemoData() {
  const health = (await demoEngine()).resetDemoData() as Health;
  publish({ mode: 'demo', probing: false, health: { ...health, mode: 'demo' } });
  return health;
}

async function liveRequest<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}/api${path}`, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message ?? `Request failed (${response.status})`);
  if (path === '/system/health') publish({ mode: 'live', probing: false, health: { ...payload, mode: 'live' } as Health });
  return payload as T;
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const pending = initializeConnection();
  // Reads may use the local snapshot immediately while discovery runs. Writes
  // always wait for the selected target, so a live mutation is never redirected
  // into provisional demo state. Subscribers revalidate once discovery resolves.
  const mode = connection.probing && method === 'GET' ? connection.mode : await pending;
  if (mode === 'demo') {
    const { standaloneRequest } = await demoEngine();
    const result = await standaloneRequest(path, method, body) as T;
    if (path === '/system/health' && !connection.probing && result && typeof result === 'object') publish({ mode: 'demo', health: { ...(result as unknown as Health), mode: 'demo' } });
    return result;
  }
  try { return await liveRequest<T>(path, method, body); }
  catch (error) {
    // A refused/timed-out browser connection means the static demo can continue offline.
    if (error instanceof TypeError || error instanceof DOMException && error.name === 'AbortError') {
      const { initializeDemo, standaloneRequest } = await demoEngine();
      publish({ mode: 'demo', probing: false, health: undefined }); await initializeDemo();
      const result = await standaloneRequest(path, method, body) as T;
      if (path === '/system/health' && result && typeof result === 'object') publish({ mode: 'demo', probing: false, health: { ...(result as unknown as Health), mode: 'demo' } });
      return result;
    }
    throw error;
  }
}

export function resource<T extends Row = Row>(name: string, search = '') {
  return api<ApiCollection<T>>(`/${name}${search ? `?${search}` : ''}`);
}
export function recordPath(resourceName: string, keys: (string | number)[]) { return `/${resourceName}/${keys.map(encodeURIComponent).join('/')}`; }

