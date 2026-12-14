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
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
const standaloneOnly = !BASE_URL && typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1', '[::1]', '::1'].includes(window.location.hostname);
let adminToken = typeof localStorage === 'undefined' ? '' : localStorage.getItem('arena-admin-token') ?? '';
let connection: ConnectionState = { mode: 'demo', probing: !standaloneOnly };
let initialized = false;
let probePromise: Promise<ConnectionMode> | undefined;
const subscribers = new Set<() => void>();

function publish(next: Partial<ConnectionState>) { connection = { ...connection, ...next }; for (const listener of subscribers) listener(); }
export function getConnectionState(): ConnectionState { return connection; }
export function subscribeConnection(listener: () => void) { subscribers.add(listener); return () => subscribers.delete(listener); }
export function useConnectionState() { return useSyncExternalStore(subscribeConnection, getConnectionState, getConnectionState); }
export function setAdminToken(token: string) { adminToken = token.trim(); if (typeof localStorage !== 'undefined') { if (adminToken) localStorage.setItem('arena-admin-token', adminToken); else localStorage.removeItem('arena-admin-token'); } }
export function getAdminToken() { return adminToken; }

class ApiRequestError extends Error {}

async function liveRequest(path: string, method: string, body?: unknown, signal?: AbortSignal): Promise<Row> {
  const response = await fetch(`${BASE_URL}/api${path}`, {
    method,
    signal,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (response.status === 204 && method === 'DELETE') return { deleted: true };
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new Error('Expected a JSON API response.');
  const payload = await response.json();
  if (!response.ok) {
    if (response.status >= 400 && response.status < 500 && payload?.error?.message) {
      throw new ApiRequestError(payload.error.message);
    }
    throw new Error(`API unavailable (${response.status})`);
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Object.keys(payload).length) {
    throw new Error('Empty API response.');
  }
  if (path === '/system/health' && payload.connected !== true) throw new Error('Database unavailable.');
  return payload;
}

async function useStandalone(): Promise<'demo'> {
  await (await demoEngine()).initializeDemo();
  if (connection.probing || connection.mode !== 'demo') {
    publish({ mode: 'demo', probing: false, health: undefined });
  }
  return 'demo';
}

async function probe(timeoutMs = 800): Promise<ConnectionMode> {
  if (standaloneOnly) return useStandalone();
  publish({ probing: true });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const health = await liveRequest('/system/health', 'GET', undefined, controller.signal);
    publish({ mode: 'live', probing: false, health: { ...health, mode: 'live' } as Health });
    return 'live';
  } catch {
    return useStandalone();
  } finally {
    clearTimeout(timer);
  }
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

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const mode = await initializeConnection();
  if (mode === 'live') {
    try {
      const result = await liveRequest(path, method, body);
      if (path === '/system/health' && connection.mode === 'live') {
        publish({ health: { ...result, mode: 'live' } as Health });
      }
      return result as T;
    } catch (error) {
      if (error instanceof ApiRequestError) throw error;
      await useStandalone();
    }
  }
  const { standaloneRequest } = await demoEngine();
  const result = await standaloneRequest(path, method, body);
  if (path === '/system/health' && connection.mode === 'demo') {
    publish({ health: { ...result as Health, mode: 'demo' } });
  }
  return result as T;
}

export function resource<T extends Row = Row>(name: string, search = '') {
  return api<ApiCollection<T>>(`/${name}${search ? `?${search}` : ''}`);
}
export function recordPath(resourceName: string, keys: (string | number)[]) { return `/${resourceName}/${keys.map(encodeURIComponent).join('/')}`; }

