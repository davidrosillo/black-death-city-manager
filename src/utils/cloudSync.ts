import type { Warband } from '../types/game';

const BACKUP_FILENAME = 'black-death-city-warbands.json';
const DROPBOX_PATH = `/${BACKUP_FILENAME}`;

const STORAGE_KEYS = {
  googleToken: 'bdc_google_access_token',
  googleTokenExpiresAt: 'bdc_google_token_expires_at',
  googleAutoSync: 'bdc_google_auto_sync',
  googleLastSyncAt: 'bdc_google_last_sync_at',
  dropboxToken: 'bdc_dropbox_access_token',
  dropboxVerifier: 'bdc_dropbox_pkce_verifier',
};

export interface DriveBackupPayloadV2 {
  version: 2;
  warbands: Warband[];
  deleted?: Record<string, string>;
}

export type CloudSyncStatus = 'disconnected' | 'syncing' | 'synced' | 'offline' | 'error';

export function getGoogleClientId(): string {
  return ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || '').trim();
}

export function getDropboxAppKey(): string {
  return ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_DROPBOX_APP_KEY || '').trim();
}

export function getGoogleToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.googleToken);
}

export function isGoogleAutoSyncEnabled(): boolean {
  return localStorage.getItem(STORAGE_KEYS.googleAutoSync) === '1';
}

export function getGoogleLastSyncAt(): string | null {
  return localStorage.getItem(STORAGE_KEYS.googleLastSyncAt);
}

function setGoogleSessionToken(token: string, expiresInSec = 3600): void {
  localStorage.setItem(STORAGE_KEYS.googleToken, token);
  const expiresAt = Date.now() + Math.max(60, expiresInSec) * 1000;
  localStorage.setItem(STORAGE_KEYS.googleTokenExpiresAt, String(expiresAt));
}

export function clearGoogleToken(): void {
  localStorage.removeItem(STORAGE_KEYS.googleToken);
  localStorage.removeItem(STORAGE_KEYS.googleTokenExpiresAt);
}

export async function signOutGoogleDrive(): Promise<void> {
  clearGoogleToken();
  localStorage.removeItem(STORAGE_KEYS.googleAutoSync);
  localStorage.removeItem(STORAGE_KEYS.googleLastSyncAt);
  try {
    await fetch('/api/auth/google/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // ignore offline logout
  }
}

export function getDropboxToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.dropboxToken);
}

export function clearDropboxToken(): void {
  localStorage.removeItem(STORAGE_KEYS.dropboxToken);
}

// ================= GOOGLE DRIVE (GIS Token Client + Drive API v3) =================

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisCodeResponse {
  code?: string;
  error?: string;
  error_description?: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          initCodeClient: (config: {
            client_id: string;
            scope: string;
            ux_mode: 'popup' | 'redirect';
            select_account?: boolean;
            callback: (resp: GisCodeResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => { requestCode: () => void };
        };
      };
    };
  }
}

async function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

export async function signInGoogleDrive(): Promise<string> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('Google Drive sync is not configured on this site yet.');
  }
  await loadGisScript();
  return new Promise<string>((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(new Error('Google Identity Services unavailable.'));
      return;
    }
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google sign-in failed'));
          return;
        }
        setGoogleSessionToken(resp.access_token, 3600);
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup was closed or blocked.'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export async function refreshGoogleAccessToken(): Promise<string | null> {
  try {
    const resp = await fetch('/api/auth/google/refresh', {
      method: 'POST',
      credentials: 'same-origin',
    });
    if (!resp.ok) {
      if (resp.status === 401) {
        clearGoogleToken();
      }
      return null;
    }
    const data = (await resp.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    setGoogleSessionToken(data.access_token, data.expires_in || 3600);
    localStorage.setItem(STORAGE_KEYS.googleAutoSync, '1');
    return data.access_token;
  } catch {
    return null;
  }
}

export async function getValidGoogleToken(forceRefresh = false): Promise<string | null> {
  const token = getGoogleToken();
  const expiresAt = Number(localStorage.getItem(STORAGE_KEYS.googleTokenExpiresAt) || '0');
  if (!forceRefresh && token && expiresAt > Date.now() + 60_000) {
    return token;
  }
  const refreshed = await refreshGoogleAccessToken();
  if (refreshed) return refreshed;
  // If no refresh cookie yet (e.g. legacy token before expiry), return token if still valid
  if (!forceRefresh && token && (!expiresAt || expiresAt > Date.now() + 30_000)) {
    return token;
  }
  return null;
}

export async function connectGoogleDriveAutoSync(): Promise<{
  token: string;
  persistent: boolean;
}> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('Google Drive sync is not configured on this site yet.');
  }
  await loadGisScript();

  const code = await new Promise<string>((resolve, reject) => {
    if (!window.google?.accounts?.oauth2?.initCodeClient) {
      reject(new Error('Google Identity Services code client unavailable.'));
      return;
    }
    const client = window.google.accounts.oauth2.initCodeClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.file',
      ux_mode: 'popup',
      select_account: true,
      callback: (resp) => {
        if (resp.error || !resp.code) {
          reject(new Error(resp.error_description || resp.error || 'Google sign-in failed'));
          return;
        }
        resolve(resp.code);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup was closed or blocked.'));
      },
    });
    client.requestCode();
  });

  const resp = await fetch('/api/auth/google/exchange', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = (await resp.json()) as {
    access_token?: string;
    expires_in?: number;
    has_refresh_token?: boolean;
    error?: string;
    message?: string;
  };

  if (!resp.ok || !data.access_token) {
    if (data.error === 'MISSING_GOOGLE_SECRET') {
      // Fallback to browser-only token if server secret is not yet configured
      const tok = await signInGoogleDrive();
      localStorage.setItem(STORAGE_KEYS.googleAutoSync, '1');
      return { token: tok, persistent: false };
    }
    throw new Error(data.message || data.error || 'Failed to connect Google Drive.');
  }

  setGoogleSessionToken(data.access_token, data.expires_in || 3600);
  localStorage.setItem(STORAGE_KEYS.googleAutoSync, '1');
  return { token: data.access_token, persistent: Boolean(data.has_refresh_token) };
}

async function readGoogleError(resp: Response, fallback: string): Promise<string> {
  try {
    const data = (await resp.json()) as { error?: { message?: string } };
    if (data?.error?.message) return `${fallback}: ${data.error.message}`;
  } catch {
    // ignore
  }
  return `${fallback} (${resp.status})`;
}

async function findDriveBackupFile(token: string): Promise<string | null> {
  const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
  const resp = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (resp.status === 401) {
    clearGoogleToken();
    throw new Error('Google session expired. Please sign in again.');
  }
  if (!resp.ok) throw new Error(await readGoogleError(resp, 'Google Drive search failed'));
  const data = (await resp.json()) as { files?: { id: string }[] };
  return data.files?.[0]?.id ?? null;
}

const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function parseDriveBackupPayload(raw: unknown): {
  warbands: Warband[];
  deleted: Record<string, string>;
} {
  if (Array.isArray(raw)) {
    return { warbands: raw as Warband[], deleted: {} };
  }
  if (raw && typeof raw === 'object' && Array.isArray((raw as DriveBackupPayloadV2).warbands)) {
    const obj = raw as DriveBackupPayloadV2;
    return {
      warbands: obj.warbands,
      deleted: obj.deleted && typeof obj.deleted === 'object' ? obj.deleted : {},
    };
  }
  throw new Error('Invalid warbands JSON format on Google Drive.');
}

export function pruneDeletedMap(deleted: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!deleted) return out;
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  for (const [id, iso] of Object.entries(deleted)) {
    const ts = Date.parse(iso);
    if (!Number.isNaN(ts) && ts >= cutoff) {
      out[id] = iso;
    }
  }
  return out;
}

export function mergeWarbands(local: Warband[], remote: Warband[]): Warband[] {
  return mergeWarbandsWithDeletions(local, remote, {}, {}).warbands;
}

export function mergeWarbandsWithDeletions(
  local: Warband[],
  remote: Warband[],
  localDeleted: Record<string, string> = {},
  remoteDeleted: Record<string, string> = {}
): { warbands: Warband[]; deleted: Record<string, string> } {
  const mergedDeleted = pruneDeletedMap({ ...remoteDeleted });
  for (const [id, iso] of Object.entries(localDeleted)) {
    const existingTs = Date.parse(mergedDeleted[id] || '0') || 0;
    const localTs = Date.parse(iso || '0') || 0;
    if (localTs > existingTs) {
      mergedDeleted[id] = iso;
    }
  }

  const byId = new Map<string, Warband>();
  for (const r of remote) {
    byId.set(r.id, r);
  }
  for (const l of local) {
    const existing = byId.get(l.id);
    if (!existing) {
      byId.set(l.id, l);
    } else {
      const lTime = Date.parse(l.updatedAt || '0') || 0;
      const rTime = Date.parse(existing.updatedAt || '0') || 0;
      if (lTime >= rTime) {
        byId.set(l.id, l);
      }
    }
  }

  // Filter out warbands whose deletion tombstone is newer than their last update
  const warbands: Warband[] = [];
  for (const wb of byId.values()) {
    const delTs = Date.parse(mergedDeleted[wb.id] || '0') || 0;
    const wbTs = Date.parse(wb.updatedAt || '0') || 0;
    if (delTs > wbTs) continue;
    warbands.push(wb);
  }

  return { warbands, deleted: mergedDeleted };
}

export async function inspectGoogleDriveBackup(
  token: string
): Promise<{ fileId: string; warbands: Warband[]; deleted: Record<string, string> } | null> {
  const fileId = await findDriveBackupFile(token);
  if (!fileId) return null;
  const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (resp.status === 401) {
    clearGoogleToken();
    throw new Error('Google session expired. Please sign in again.');
  }
  if (!resp.ok) throw new Error(await readGoogleError(resp, 'Google Drive download failed'));
  const parsed = parseDriveBackupPayload(await resp.json());
  return { fileId, warbands: parsed.warbands, deleted: parsed.deleted };
}

export async function exportToGoogleDrive(
  token: string,
  warbands: Warband[],
  knownFileId?: string | null,
  deleted?: Record<string, string>
): Promise<string> {
  const existingId = knownFileId !== undefined ? knownFileId : await findDriveBackupFile(token);
  const payload: DriveBackupPayloadV2 = {
    version: 2,
    warbands,
    deleted: pruneDeletedMap(deleted),
  };
  const bodyContent = JSON.stringify(payload, null, 2);

  if (existingId) {
    const resp = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: bodyContent,
      }
    );
    if (resp.status === 401) {
      clearGoogleToken();
      throw new Error('Google session expired. Please sign in again.');
    }
    if (!resp.ok) throw new Error(await readGoogleError(resp, 'Google Drive update failed'));
    localStorage.setItem(STORAGE_KEYS.googleLastSyncAt, new Date().toISOString());
    return `Saved ${warbands.length} warband(s) to Google Drive.`;
  }

  const boundary = '-------bdc314159265';
  const metadata = JSON.stringify({ name: BACKUP_FILENAME, mimeType: 'application/json' });
  const multipartBody =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${bodyContent}\r\n--${boundary}--`;

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (resp.status === 401) {
    clearGoogleToken();
    throw new Error('Google session expired. Please sign in again.');
  }
  if (!resp.ok) throw new Error(await readGoogleError(resp, 'Google Drive upload failed'));
  localStorage.setItem(STORAGE_KEYS.googleLastSyncAt, new Date().toISOString());
  return `Saved ${warbands.length} warband(s) to Google Drive.`;
}

export async function importFromGoogleDrive(token: string): Promise<Warband[]> {
  const existing = await inspectGoogleDriveBackup(token);
  if (!existing) {
    throw new Error('No warbands backup found in your Google Drive.');
  }
  return existing.warbands;
}

/**
 * Bidirectional auto-sync with Google Drive:
 * - Refreshes the access token silently if needed (and retries once on 401).
 * - Downloads remote backup (if any), merges with local warbands + deletion tombstones.
 * - Uploads back to Drive if local had newer changes or remote file didn't exist yet.
 */
export async function syncWarbandsWithGoogleDrive(
  localWarbands: Warband[],
  localDeleted: Record<string, string> = {},
  options: { pushOnly?: boolean } = {}
): Promise<{
  warbands: Warband[];
  deleted: Record<string, string>;
  pulledChanges: boolean;
  lastSyncAt: string;
} | null> {
  let token = await getValidGoogleToken(false);
  if (!token) return null;

  const runWithToken = async (tok: string) => {
    const existing = await inspectGoogleDriveBackup(tok);
    if (!existing) {
      await exportToGoogleDrive(tok, localWarbands, null, localDeleted);
      const now = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.googleLastSyncAt, now);
      return {
        warbands: localWarbands,
        deleted: pruneDeletedMap(localDeleted),
        pulledChanges: false,
        lastSyncAt: now,
      };
    }

    const merged = mergeWarbandsWithDeletions(
      localWarbands,
      existing.warbands,
      localDeleted,
      existing.deleted
    );

    const localSig = JSON.stringify(
      localWarbands.map((w) => [w.id, w.updatedAt || '']).sort()
    );
    const remoteSig = JSON.stringify(
      existing.warbands.map((w) => [w.id, w.updatedAt || '']).sort()
    );
    const mergedSig = JSON.stringify(
      merged.warbands.map((w) => [w.id, w.updatedAt || '']).sort()
    );

    const pulledChanges = !options.pushOnly && mergedSig !== localSig;
    const needsPush = options.pushOnly || mergedSig !== remoteSig || Object.keys(merged.deleted).length !== Object.keys(existing.deleted).length;

    if (needsPush) {
      await exportToGoogleDrive(tok, merged.warbands, existing.fileId, merged.deleted);
    }

    const now = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.googleLastSyncAt, now);
    return {
      warbands: merged.warbands,
      deleted: merged.deleted,
      pulledChanges,
      lastSyncAt: now,
    };
  };

  try {
    return await runWithToken(token);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('expired') || msg.includes('401')) {
      const refreshed = await getValidGoogleToken(true);
      if (refreshed) {
        return await runWithToken(refreshed);
      }
    }
    throw err;
  }
}

// ================= DROPBOX (OAuth 2.0 PKCE + Files API v2) =================

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function generatePkcePair(): Promise<{ verifier: string; challenge: string }> {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  const verifier = base64UrlEncode(raw);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

export async function startDropboxAuth(): Promise<void> {
  const appKey = getDropboxAppKey();
  if (!appKey) {
    throw new Error('Dropbox sync is not configured on this site yet.');
  }
  const { verifier, challenge } = await generatePkcePair();
  sessionStorage.setItem(STORAGE_KEYS.dropboxVerifier, verifier);
  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const url =
    `https://www.dropbox.com/oauth2/authorize` +
    `?client_id=${encodeURIComponent(appKey)}` +
    `&response_type=code` +
    `&code_challenge=${encodeURIComponent(challenge)}` +
    `&code_challenge_method=S256` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}`;
  window.location.assign(url);
}

export async function handleDropboxOAuthCallback(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const verifier = sessionStorage.getItem(STORAGE_KEYS.dropboxVerifier);
  const appKey = getDropboxAppKey();
  if (!code || !verifier || !appKey) return false;

  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const body = new URLSearchParams({
    code,
    grant_type: 'authorization_code',
    client_id: appKey,
    code_verifier: verifier,
    redirect_uri: redirectUri,
  });

  const resp = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  sessionStorage.removeItem(STORAGE_KEYS.dropboxVerifier);
  window.history.replaceState({}, document.title, window.location.pathname);

  if (!resp.ok) return false;
  const data = (await resp.json()) as { access_token?: string };
  if (data.access_token) {
    localStorage.setItem(STORAGE_KEYS.dropboxToken, data.access_token);
    return true;
  }
  return false;
}

export async function exportToDropbox(token: string, warbands: Warband[]): Promise<string> {
  const resp = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': JSON.stringify({
        path: DROPBOX_PATH,
        mode: 'overwrite',
        autorename: false,
        mute: false,
      }),
    },
    body: JSON.stringify(warbands, null, 2),
  });
  if (resp.status === 401) {
    clearDropboxToken();
    throw new Error('Dropbox session expired. Please sign in again.');
  }
  if (!resp.ok) throw new Error(`Dropbox upload failed (${resp.status})`);
  return `Saved ${DROPBOX_PATH} to Dropbox (${warbands.length} warband(s)).`;
}

export async function importFromDropbox(token: string): Promise<Warband[]> {
  const resp = await fetch('https://content.dropboxapi.com/2/files/download', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Dropbox-API-Arg': JSON.stringify({ path: DROPBOX_PATH }),
    },
  });
  if (resp.status === 401) {
    clearDropboxToken();
    throw new Error('Dropbox session expired. Please sign in again.');
  }
  if (!resp.ok) throw new Error(`Dropbox download failed (${resp.status}). Make sure ${DROPBOX_PATH} exists.`);
  const parsed = (await resp.json()) as Warband[];
  if (!Array.isArray(parsed)) throw new Error('Invalid warbands JSON format.');
  return parsed;
}
