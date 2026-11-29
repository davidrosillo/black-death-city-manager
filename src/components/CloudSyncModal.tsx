import React, { useEffect, useState } from 'react';
import { AlertTriangle, Cloud, Download, HardDrive, LogOut, Upload } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import type { Warband } from '../types/game';
import {
  clearGoogleToken,
  exportToGoogleDrive,
  getGoogleClientId,
  getGoogleToken,
  importFromGoogleDrive,
  inspectGoogleDriveBackup,
  mergeWarbands,
  signInGoogleDrive,
} from '../utils/cloudSync';
import { useI18n } from '../i18n';

export type TransferMode = 'export' | 'import' | null;

interface DriveConflict {
  kind: 'export' | 'import';
  token: string;
  fileId: string | null;
  remoteWarbands: Warband[];
  mergedWarbands: Warband[];
}

interface CloudSyncModalProps {
  mode: TransferMode;
  onClose: () => void;
  warbands: Warband[];
  onImportWarbands: (wbs: Warband[]) => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  mode,
  onClose,
  warbands,
  onImportWarbands,
}) => {
  const { t } = useI18n();
  const [googleToken, setGoogleToken] = useState<string | null>(() => getGoogleToken());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<DriveConflict | null>(null);

  const googleConfigured = Boolean(getGoogleClientId());

  useEffect(() => {
    if (mode) {
      setGoogleToken(getGoogleToken());
      setStatusMsg(null);
      setErrorMsg(null);
      setConflict(null);
    }
  }, [mode]);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await fn();
    } catch (err) {
      setGoogleToken(getGoogleToken());
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLocalExport = () => {
    const blob = new Blob([JSON.stringify(warbands, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `black-death-city-warbands-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup file downloaded.');
  };

  const handleLocalImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed) && parsed.length > 0) {
          onImportWarbands(parsed);
          setStatusMsg(`Imported ${parsed.length} warband(s) from local JSON.`);
        } else {
          setErrorMsg('Invalid warbands JSON file.');
        }
      } catch {
        setErrorMsg('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleGoogleAction = () =>
    runAction(async () => {
      let tok = googleToken;
      if (!tok) {
        tok = await signInGoogleDrive();
        setGoogleToken(tok);
      }

      if (mode === 'export') {
        const existing = await inspectGoogleDriveBackup(tok);
        if (existing) {
          const localMap = new Map(warbands.map((w) => [w.id, w]));
          const hasRemoteOnlyOrNewer = existing.warbands.some((r) => {
            const loc = localMap.get(r.id);
            if (!loc) return true;
            return (Date.parse(r.updatedAt || '0') || 0) > (Date.parse(loc.updatedAt || '0') || 0);
          });
          if (hasRemoteOnlyOrNewer) {
            const merged = mergeWarbands(warbands, existing.warbands);
            setConflict({
              kind: 'export',
              token: tok,
              fileId: existing.fileId,
              remoteWarbands: existing.warbands,
              mergedWarbands: merged,
            });
            return;
          }
        }
        const msg = await exportToGoogleDrive(tok, warbands, existing?.fileId ?? null);
        setStatusMsg(msg);
      } else if (mode === 'import') {
        const remote = await importFromGoogleDrive(tok);
        const remoteIds = new Set(remote.map((r) => r.id));
        const hasLocalOnly = warbands.some((l) => !remoteIds.has(l.id));
        if (hasLocalOnly && warbands.length > 0) {
          const merged = mergeWarbands(warbands, remote);
          setConflict({
            kind: 'import',
            token: tok,
            fileId: null,
            remoteWarbands: remote,
            mergedWarbands: merged,
          });
          return;
        }
        onImportWarbands(remote);
        setStatusMsg(`Imported ${remote.length} warband(s) from Google Drive.`);
      }
    });

  const isExport = mode === 'export';

  return (
    <ModalDialog
      open={mode !== null}
      onClose={onClose}
      title={isExport ? 'Export Warbands' : 'Import Warbands'}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t('close')}
        </button>
      }
    >
      <div className="stack">
        {statusMsg && (
          <div className="card-elevated small" role="status" aria-live="polite">
            <strong>{statusMsg}</strong>
          </div>
        )}
        {errorMsg && (
          <div className="card-elevated card-danger small" role="alert">
            <strong>{errorMsg}</strong>
          </div>
        )}

        {conflict && (
          <section className="card-elevated card-warning">
            <div className="row-wrap">
              <AlertTriangle size={18} color="var(--warning)" aria-hidden="true" />
              <strong>
                {conflict.kind === 'export'
                  ? 'Google Drive already has other or newer warbands'
                  : 'This device has warbands not in the Google Drive backup'}
              </strong>
            </div>
            <p className="small muted">
              Google Drive has <strong>{conflict.remoteWarbands.length}</strong> warband(s); this
              device has <strong>{warbands.length}</strong>. Choose how to proceed without losing
              data:
            </p>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    if (conflict.kind === 'export') {
                      const msg = await exportToGoogleDrive(
                        conflict.token,
                        conflict.mergedWarbands,
                        conflict.fileId
                      );
                      onImportWarbands(conflict.mergedWarbands);
                      setConflict(null);
                      setStatusMsg(`Merged & ${msg}`);
                    } else {
                      onImportWarbands(conflict.mergedWarbands);
                      setConflict(null);
                      setStatusMsg(
                        `Merged ${conflict.mergedWarbands.length} warband(s) (kept all from Drive and device).`
                      );
                    }
                  })
                }
              >
                Merge Both ({conflict.mergedWarbands.length} warband(s))
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    if (conflict.kind === 'export') {
                      const msg = await exportToGoogleDrive(
                        conflict.token,
                        warbands,
                        conflict.fileId
                      );
                      setConflict(null);
                      setStatusMsg(msg);
                    } else {
                      onImportWarbands(conflict.remoteWarbands);
                      setConflict(null);
                      setStatusMsg(
                        `Replaced local data with ${conflict.remoteWarbands.length} warband(s) from Google Drive.`
                      );
                    }
                  })
                }
              >
                {conflict.kind === 'export'
                  ? `Overwrite Drive (${warbands.length})`
                  : `Replace Device (${conflict.remoteWarbands.length})`}
              </button>
            </div>
          </section>
        )}

        {/* Local Device */}
        <section className="card-elevated">
          <div className="row-wrap">
            <HardDrive size={18} aria-hidden="true" />
            <h3>Local File (JSON)</h3>
          </div>
          <p className="small muted">
            {isExport
              ? 'Download a JSON backup file directly to your device.'
              : 'Load warbands from a JSON backup file on your device.'}
          </p>
          {isExport ? (
            <button type="button" className="btn btn-primary" onClick={handleLocalExport}>
              <Download size={15} aria-hidden="true" /> Download JSON
            </button>
          ) : (
            <label className="btn btn-primary" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
              <Upload size={15} aria-hidden="true" /> Choose JSON File
              <input
                type="file"
                accept="application/json"
                onChange={handleLocalImport}
                style={{ display: 'none' }}
              />
            </label>
          )}
        </section>

        {/* Google Drive */}
        <section className="card-elevated">
          <div className="row-between">
            <div className="row-wrap">
              <Cloud size={18} aria-hidden="true" />
              <h3>{t('googleDrive')}</h3>
            </div>
            <span className={`badge ${googleToken ? 'badge-plague' : ''}`}>
              {googleToken ? t('connected') : t('notConnected')}
            </span>
          </div>
          <p className="small muted">
            {isExport
              ? 'Save your warbands to Google Drive (checks for existing backups before overwriting).'
              : 'Restore your warbands from Google Drive.'}
          </p>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !googleConfigured}
              onClick={handleGoogleAction}
            >
              {isExport ? (
                <Download size={15} aria-hidden="true" />
              ) : (
                <Upload size={15} aria-hidden="true" />
              )}{' '}
              {googleToken
                ? isExport
                  ? 'Save to Google Drive'
                  : 'Load from Google Drive'
                : isExport
                ? 'Sign in & Save to Drive'
                : 'Sign in & Load from Drive'}
            </button>
            {googleToken && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  clearGoogleToken();
                  setGoogleToken(null);
                  setConflict(null);
                  setStatusMsg('Signed out from Google Drive.');
                }}
              >
                <LogOut size={15} aria-hidden="true" /> {t('signOut')}
              </button>
            )}
          </div>
          {!googleConfigured && (
            <p className="small muted">Google Drive sync is not configured on this deployment.</p>
          )}
        </section>
      </div>
    </ModalDialog>
  );
};
