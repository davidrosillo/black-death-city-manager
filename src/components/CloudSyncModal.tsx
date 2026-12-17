import React, { useEffect, useState } from 'react';
import { AlertTriangle, Cloud, Download, HardDrive, LogOut, RefreshCw, Upload } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import type { Warband } from '../types/game';
import {
  connectGoogleDriveAutoSync,
  exportToGoogleDrive,
  getGoogleClientId,
  getGoogleToken,
  isGoogleAutoSyncEnabled,
  parseDriveBackupPayload,
  signOutGoogleDrive,
  type CloudSyncStatus,
} from '../utils/cloudSync';
import { useI18n } from '../i18n';

export type TransferMode = 'export' | 'import' | 'sync' | null;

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
  deletedWarbands?: Record<string, string>;
  syncStatus: CloudSyncStatus;
  lastSyncAt: string | null;
  onTriggerSync: () => Promise<void>;
  onSyncStatusChange: (status: CloudSyncStatus) => void;
  onImportWarbands: (wbs: Warband[], deleted?: Record<string, string>) => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  mode,
  onClose,
  warbands,
  deletedWarbands,
  syncStatus,
  lastSyncAt,
  onTriggerSync,
  onSyncStatusChange,
  onImportWarbands,
}) => {
  const { lang, t } = useI18n();
  const es = lang === 'es';
  const [connected, setConnected] = useState<boolean>(() =>
    isGoogleAutoSyncEnabled() || Boolean(getGoogleToken())
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<DriveConflict | null>(null);

  const googleConfigured = Boolean(getGoogleClientId());

  useEffect(() => {
    if (mode) {
      setConnected(isGoogleAutoSyncEnabled() || Boolean(getGoogleToken()));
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
      setConnected(isGoogleAutoSyncEnabled() || Boolean(getGoogleToken()));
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
    setStatusMsg(es ? 'Archivo JSON descargado.' : 'Backup file downloaded.');
  };

  const handleLocalImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseDriveBackupPayload(JSON.parse(String(reader.result)));
        if (parsed.warbands.length > 0) {
          onImportWarbands(parsed.warbands, parsed.deleted);
          setStatusMsg(
            es
              ? `Importadas ${parsed.warbands.length} banda(s) desde JSON local.`
              : `Imported ${parsed.warbands.length} warband(s) from local JSON.`
          );
        } else {
          setErrorMsg(es ? 'El archivo JSON no contiene bandas.' : 'Invalid warbands JSON file.');
        }
      } catch {
        setErrorMsg(es ? 'No se pudo leer el archivo JSON.' : 'Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleGoogleConnectAndSync = () =>
    runAction(async () => {
      if (!connected) {
        const res = await connectGoogleDriveAutoSync();
        setConnected(true);
        await onTriggerSync();
        setStatusMsg(
          res.persistent
            ? es
              ? 'Google Drive conectado. Tus bandas se sincronizarán automáticamente.'
              : 'Google Drive connected. Your warbands will now sync automatically.'
            : es
            ? 'Google Drive conectado (modo sesión temporal hasta configurar GOOGLE_CLIENT_SECRET).'
            : 'Google Drive connected (temporary session until GOOGLE_CLIENT_SECRET is configured).'
        );
      } else {
        await onTriggerSync();
        setStatusMsg(
          es ? 'Sincronización con Google Drive completada.' : 'Google Drive sync completed.'
        );
      }
    });

  const handleGoogleSignOut = () =>
    runAction(async () => {
      await signOutGoogleDrive();
      setConnected(false);
      setConflict(null);
      onSyncStatusChange('disconnected');
      setStatusMsg(
        es
          ? 'Desconectado de Google Drive. Tus bandas siguen guardadas localmente.'
          : 'Disconnected from Google Drive. Your warbands remain saved locally.'
      );
    });

  const isExport = mode === 'export';
  const isImport = mode === 'import';
  const modalTitle =
    mode === 'sync'
      ? es
        ? 'Sincronización y Copias de Seguridad'
        : 'Cloud Sync & Backups'
      : isExport
      ? es
        ? 'Exportar Bandas'
        : 'Export Warbands'
      : es
      ? 'Importar Bandas'
      : 'Import Warbands';

  const statusBadgeText =
    syncStatus === 'synced'
      ? es
        ? 'Sincronizado'
        : 'Synced'
      : syncStatus === 'syncing'
      ? es
        ? 'Sincronizando...'
        : 'Syncing...'
      : syncStatus === 'offline'
      ? es
        ? 'Sin conexión'
        : 'Offline'
      : syncStatus === 'error'
      ? es
        ? 'Error de sync'
        : 'Sync error'
      : connected
      ? t('connected')
      : t('notConnected');

  return (
    <ModalDialog
      open={mode !== null}
      onClose={onClose}
      title={modalTitle}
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
                        conflict.fileId,
                        deletedWarbands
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
                        conflict.fileId,
                        deletedWarbands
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

        {/* Google Drive Auto-Sync */}
        <section className="card-elevated">
          <div className="row-between">
            <div className="row-wrap">
              <Cloud size={18} aria-hidden="true" />
              <h3>{es ? 'Google Drive (Auto-Sync)' : 'Google Drive (Auto-Sync)'}</h3>
            </div>
            <span
              className={`badge ${
                syncStatus === 'synced' || connected
                  ? 'badge-plague'
                  : syncStatus === 'error'
                  ? 'badge-danger'
                  : ''
              }`}
            >
              {statusBadgeText}
            </span>
          </div>
          <p className="small muted">
            {connected
              ? es
                ? 'Tus bandas y fotos se sincronizan automáticamente con tu Google Drive en segundo plano.'
                : 'Your warbands and portraits sync automatically with your Google Drive in the background.'
              : es
              ? 'Conecta tu cuenta de Google una sola vez para sincronizar automáticamente tus bandas (y sus fotos) entre dispositivos.'
              : 'Connect your Google account once to automatically sync your warbands (and portraits) across devices.'}
          </p>
          {connected && lastSyncAt && (
            <p className="small muted">
              {es ? 'Última sincronización: ' : 'Last synced: '}
              {new Date(lastSyncAt).toLocaleString()}
            </p>
          )}
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !googleConfigured}
              onClick={handleGoogleConnectAndSync}
            >
              <RefreshCw size={15} className={busy ? 'spin' : undefined} aria-hidden="true" />{' '}
              {connected
                ? es
                  ? 'Sincronizar ahora'
                  : 'Sync now'
                : es
                ? 'Continuar con Google'
                : 'Continue with Google'}
            </button>
            {connected && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={handleGoogleSignOut}
              >
                <LogOut size={15} aria-hidden="true" /> {t('signOut')}
              </button>
            )}
          </div>
          {!googleConfigured && (
            <p className="small muted">
              {es
                ? 'La sincronización con Google Drive no está configurada en este despliegue.'
                : 'Google Drive sync is not configured on this deployment.'}
            </p>
          )}
        </section>

        {/* Local Device */}
        <section className="card-elevated">
          <div className="row-wrap">
            <HardDrive size={18} aria-hidden="true" />
            <h3>{es ? 'Archivo Local (JSON)' : 'Local File (JSON)'}</h3>
          </div>
          <p className="small muted">
            {es
              ? 'También puedes descargar o cargar una copia manual en formato JSON.'
              : 'You can also download or load a manual JSON backup file.'}
          </p>
          <div className="row-wrap">
            {!isImport && (
              <button type="button" className="btn" onClick={handleLocalExport}>
                <Download size={15} aria-hidden="true" />{' '}
                {es ? 'Descargar JSON' : 'Download JSON'}
              </button>
            )}
            {!isExport && (
              <label className="btn" style={{ cursor: 'pointer' }}>
                <Upload size={15} aria-hidden="true" />{' '}
                {es ? 'Cargar JSON' : 'Choose JSON File'}
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleLocalImport}
                  style={{ display: 'none' }}
                />
              </label>
            )}
          </div>
        </section>
      </div>
    </ModalDialog>
  );
};
