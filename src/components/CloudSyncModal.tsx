import React, { useEffect, useState } from 'react';
import { Cloud, Download, HardDrive, LogOut, Upload } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import type { Warband } from '../types/game';
import {
  clearGoogleToken,
  exportToGoogleDrive,
  getGoogleClientId,
  getGoogleToken,
  importFromGoogleDrive,
  signInGoogleDrive,
} from '../utils/cloudSync';
import { useI18n } from '../i18n';

export type TransferMode = 'export' | 'import' | null;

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

  const googleConfigured = Boolean(getGoogleClientId());

  useEffect(() => {
    if (mode) {
      setGoogleToken(getGoogleToken());
      setStatusMsg(null);
      setErrorMsg(null);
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
        const msg = await exportToGoogleDrive(tok, warbands);
        setStatusMsg(msg);
      } else if (mode === 'import') {
        const imported = await importFromGoogleDrive(tok);
        onImportWarbands(imported);
        setStatusMsg(`Imported ${imported.length} warband(s) from Google Drive.`);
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
              ? 'Save your warbands directly to your Google Drive.'
              : 'Restore your warbands directly from your Google Drive.'}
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
