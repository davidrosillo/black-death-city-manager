import type { Warband } from '../types/game';

const BACKUP_FILENAME = 'black-death-city-warbands.json';
const DROPBOX_PATH = `/${BACKUP_FILENAME}`;

const STORAGE_KEYS = {
  googleToken: 'bdc_google_access_token',
  dropboxToken: 'bdc_dropbox_access_token',
  dropboxVerifier: 'bdc_dropbox_pkce_verifier',
};

export function getGoogleClientId(): string {
  return ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || '').trim();
}

export function getDropboxAppKey(): string {
  return ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_DROPBOX_APP_KEY || '').trim();
}

export function getGoogleToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.googleToken);
}

export function clearGoogleToken(): void {
  localStorage.removeItem(STORAGE_KEYS.googleToken);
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
        localStorage.setItem(STORAGE_KEYS.googleToken, resp.access_token);
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google sign-in popup was closed or blocked.'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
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

export function mergeWarbands(local: Warband[], remote: Warband[]): Warband[] {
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
  return Array.from(byId.values());
}

export async function inspectGoogleDriveBackup(
  token: string
): Promise<{ fileId: string; warbands: Warband[] } | null> {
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
  const parsed = (await resp.json()) as Warband[];
  if (!Array.isArray(parsed)) throw new Error('Invalid warbands JSON format on Google Drive.');
  return { fileId, warbands: parsed };
}

export async function exportToGoogleDrive(
  token: string,
  warbands: Warband[],
  knownFileId?: string | null
): Promise<string> {
  const existingId = knownFileId !== undefined ? knownFileId : await findDriveBackupFile(token);
  const bodyContent = JSON.stringify(warbands, null, 2);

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
  return `Saved ${warbands.length} warband(s) to Google Drive.`;
}

export async function importFromGoogleDrive(token: string): Promise<Warband[]> {
  const existing = await inspectGoogleDriveBackup(token);
  if (!existing) {
    throw new Error('No warbands backup found in your Google Drive.');
  }
  return existing.warbands;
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
