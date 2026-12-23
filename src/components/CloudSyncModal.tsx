import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  Download,
  FileCode,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Link2,
  LogOut,
  RefreshCw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import type { Warband } from '../types/game';
import {
  connectGoogleDriveAutoSync,
  exportToGoogleDrive,
  getGoogleClientId,
  getGoogleToken,
  isGoogleAutoSyncEnabled,
  signOutGoogleDrive,
  type CloudSyncStatus,
} from '../utils/cloudSync';
import { generateWarbandRosterPdf } from '../utils/rosterPdfExport';
import { formatWarbandRosterText } from '../utils/rosterTextExport';
import { createShortWarbandLink } from '../utils/warbandShareLink';
import {
  exportWarbandAsBdcKeepJson,
  exportWarbandAsCsv,
  exportWarbandAsMarkdown,
  importWarbandsFromAnyText,
} from '../utils/warbandFormats';
import { useI18n } from '../i18n';

export type TransferMode = 'export' | 'import' | 'sync' | 'manage' | null;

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
  activeWarband?: Warband | null;
  canDelete?: boolean;
  onDeleteActiveWarband?: (id: string) => void;
  deletedWarbands?: Record<string, string>;
  syncStatus: CloudSyncStatus;
  lastSyncAt: string | null;
  onTriggerSync: () => Promise<void>;
  onSyncStatusChange: (status: CloudSyncStatus) => void;
  onImportWarbands: (wbs: Warband[], deleted?: Record<string, string>) => void;
}

function downloadBlobFile(content: BlobPart, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'warband'
  );
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  mode,
  onClose,
  warbands,
  activeWarband,
  canDelete = false,
  onDeleteActiveWarband,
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [shareTextValue, setShareTextValue] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [shareLinkValue, setShareLinkValue] = useState('');
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const googleConfigured = Boolean(getGoogleClientId());

  useEffect(() => {
    if (mode) {
      setConnected(isGoogleAutoSyncEnabled() || Boolean(getGoogleToken()));
      setStatusMsg(null);
      setErrorMsg(null);
      setConflict(null);
      setConfirmDelete(false);
      setShowSharePanel(false);
      setShareCopied(false);
      setShareLinkCopied(false);
      setShareLinkValue('');
      setMdCopied(false);
      setPasteText('');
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
    downloadBlobFile(
      JSON.stringify(warbands, null, 2),
      `black-death-city-warbands-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    setStatusMsg(es ? 'Copia de seguridad JSON descargada.' : 'JSON backup downloaded.');
  };

  const handleExportBdcKeep = () => {
    if (!activeWarband) return;
    downloadBlobFile(
      exportWarbandAsBdcKeepJson(activeWarband),
      `${slugifyName(activeWarband.name)}.bdckeep.json`,
      'application/json'
    );
    setStatusMsg(
      es ? 'Archivo JSON compatible con BDCkeep descargado.' : 'BDCkeep-compatible JSON downloaded.'
    );
  };

  const handleExportMarkdown = () => {
    if (!activeWarband) return;
    downloadBlobFile(
      exportWarbandAsMarkdown(activeWarband, lang),
      `${slugifyName(activeWarband.name)}.md`,
      'text/markdown;charset=utf-8'
    );
    setStatusMsg(es ? 'Archivo Markdown (.md) descargado.' : 'Markdown (.md) file downloaded.');
  };

  const handleCopyMarkdown = async () => {
    if (!activeWarband) return;
    try {
      await navigator.clipboard.writeText(exportWarbandAsMarkdown(activeWarband, lang));
      setMdCopied(true);
      setErrorMsg(null);
      setStatusMsg(
        es ? 'Banda copiada en Markdown al portapapeles.' : 'Warband copied as Markdown to clipboard.'
      );
      setTimeout(() => setMdCopied(false), 2000);
    } catch {
      setErrorMsg(
        es ? 'No se pudo copiar al portapapeles.' : 'Could not copy to clipboard.'
      );
    }
  };

  const handleExportCsv = () => {
    if (!activeWarband) return;
    downloadBlobFile(
      exportWarbandAsCsv(activeWarband),
      `${slugifyName(activeWarband.name)}.csv`,
      'text/csv;charset=utf-8'
    );
    setStatusMsg(es ? 'Archivo CSV descargado.' : 'CSV file downloaded.');
  };

  const handleExportPdf = async () => {
    if (!activeWarband) return;
    const bytes = await generateWarbandRosterPdf(activeWarband, lang);
    downloadBlobFile(
      bytes.buffer as ArrayBuffer,
      `${slugifyName(activeWarband.name)}-roster.pdf`,
      'application/pdf'
    );
    setStatusMsg(es ? 'Hoja de banda PDF descargada.' : 'Warband PDF downloaded.');
  };

  const handleOpenSharePanel = async () => {
    if (!activeWarband) return;
    if (showSharePanel) {
      setShowSharePanel(false);
      return;
    }
    setShareTextValue(formatWarbandRosterText(activeWarband, lang));
    setShareCopied(false);
    setShareLinkCopied(false);
    setShareLinkValue('');
    setShowSharePanel(true);
    try {
      const { url } = await createShortWarbandLink(activeWarband);
      setShareLinkValue(url);
    } catch {
      setShareLinkValue('');
    }
  };

  const importFromText = (rawText: string, filename?: string): boolean => {
    try {
      const parsed = importWarbandsFromAnyText(rawText, filename);
      if (parsed.warbands.length > 0) {
        const importedIds = new Set(parsed.warbands.map((w) => w.id));
        const merged = [
          ...parsed.warbands,
          ...warbands.filter((w) => !importedIds.has(w.id) && !parsed.deleted?.[w.id]),
        ];
        onImportWarbands(merged, parsed.deleted);
        setErrorMsg(null);
        setStatusMsg(
          es
            ? `Importadas ${parsed.warbands.length} banda(s) (${parsed.sourceLabel}).`
            : `Imported ${parsed.warbands.length} warband(s) (${parsed.sourceLabel}).`
        );
        return true;
      }
      setErrorMsg(
        es
          ? 'No se encontraron bandas válidas en el texto o archivo.'
          : 'No valid warbands found in this text or file.'
      );
      return false;
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : es
          ? 'No se pudo interpretar el contenido.'
          : 'Could not parse content.'
      );
      return false;
    }
  };

  const handleLocalImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importFromText(String(reader.result ?? ''), file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteImport = () => {
    const trimmed = pasteText.trim();
    if (!trimmed) return;
    if (importFromText(trimmed)) {
      setPasteText('');
    }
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
    mode === 'manage'
      ? es
        ? 'Gestionar, Exportar y Sincronizar'
        : 'Manage, Export & Sync'
      : mode === 'sync'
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

        {/* Export / Share */}
        {!isImport && (
          <section className="card-elevated">
            <div className="row-wrap">
              <Download size={18} aria-hidden="true" />
              <h3>{es ? 'Guardar y Exportar' : 'Save & Export'}</h3>
            </div>
            <p className="small muted">
              {es
                ? 'Exporta tu banda en JSON (compatible con BDCkeep.com), Markdown, CSV, PDF o compártela mediante enlace.'
                : 'Export your warband as JSON (BDCkeep.com compatible), Markdown, CSV, PDF, or share via link.'}
            </p>
            <div className="row-wrap">
              {activeWarband && (
                <>
                  <button type="button" className="btn btn-primary" onClick={handleExportBdcKeep}>
                    <FileCode size={15} aria-hidden="true" /> JSON (BDCkeep)
                  </button>
                  <button type="button" className="btn" onClick={handleExportMarkdown}>
                    <FileText size={15} aria-hidden="true" /> Markdown (.md)
                  </button>
                  <button type="button" className="btn" onClick={handleCopyMarkdown}>
                    {mdCopied ? (
                      <>
                        <Check size={15} aria-hidden="true" />{' '}
                        {es ? '¡MD copiado!' : 'MD copied!'}
                      </>
                    ) : (
                      <>
                        <Copy size={15} aria-hidden="true" />{' '}
                        {es ? 'Copiar Markdown' : 'Copy Markdown'}
                      </>
                    )}
                  </button>
                  <button type="button" className="btn" onClick={handleExportCsv}>
                    <FileSpreadsheet size={15} aria-hidden="true" /> CSV
                  </button>
                  <button type="button" className="btn" onClick={handleExportPdf}>
                    <FileText size={15} aria-hidden="true" /> PDF
                  </button>
                  <button type="button" className="btn" onClick={handleOpenSharePanel}>
                    <Share2 size={15} aria-hidden="true" />{' '}
                    {es ? 'Compartir / Enlace' : 'Share / Link'}
                  </button>
                </>
              )}
              <button type="button" className="btn" onClick={handleLocalExport}>
                <HardDrive size={15} aria-hidden="true" />{' '}
                {es ? 'Backup JSON (Todas)' : 'JSON Backup (All)'}
              </button>
            </div>

            {showSharePanel && activeWarband && (
              <div className="card stack" style={{ marginTop: '0.75rem' }}>
                <div className="row-between">
                  <strong className="small">
                    <Link2 size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
                    {es ? 'Enlace Web (para importar en otro dispositivo)' : 'Web Link (import on another device)'}
                  </strong>
                  {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={async () => {
                        try {
                          await navigator.share({
                            title: activeWarband.name,
                            text: shareTextValue,
                            url: shareLinkValue || undefined,
                          });
                        } catch {
                          // User cancelled native share
                        }
                      }}
                    >
                      <Share2 size={14} aria-hidden="true" /> {es ? 'Enviar...' : 'Share...'}
                    </button>
                  )}
                </div>
                <div className="row-wrap" style={{ flexWrap: 'nowrap' }}>
                  <input
                    type="text"
                    readOnly
                    value={shareLinkValue || (es ? 'Generando enlace...' : 'Generating link...')}
                    onFocus={(e) => e.currentTarget.select()}
                    style={{ flex: 1, fontSize: '0.78rem' }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={!shareLinkValue}
                    onClick={async () => {
                      if (!shareLinkValue) return;
                      try {
                        await navigator.clipboard.writeText(shareLinkValue);
                        setShareLinkCopied(true);
                        setTimeout(() => setShareLinkCopied(false), 2000);
                      } catch {
                        // Fallback ignored
                      }
                    }}
                  >
                    {shareLinkCopied ? (
                      <>
                        <Check size={14} aria-hidden="true" /> {es ? '¡Copiado!' : 'Copied!'}
                      </>
                    ) : (
                      <>
                        <Copy size={14} aria-hidden="true" /> {es ? 'Copiar enlace' : 'Copy Link'}
                      </>
                    )}
                  </button>
                </div>
                <div className="row-between">
                  <span className="small muted">
                    {es ? 'Resumen en texto plano:' : 'Plain-text summary:'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(shareTextValue);
                        setShareCopied(true);
                        setTimeout(() => setShareCopied(false), 2000);
                      } catch {
                        // Fallback ignored
                      }
                    }}
                  >
                    {shareCopied ? (
                      <>
                        <Check size={14} aria-hidden="true" /> {es ? '¡Copiado!' : 'Copied!'}
                      </>
                    ) : (
                      <>
                        <Copy size={14} aria-hidden="true" /> {es ? 'Copiar texto' : 'Copy Text'}
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={shareTextValue}
                  onChange={(e) => setShareTextValue(e.target.value)}
                  style={{ fontFamily: 'monospace', fontSize: '0.78rem', lineHeight: 1.35 }}
                />
              </div>
            )}
          </section>
        )}

        {/* Import */}
        {!isExport && (
          <section className="card-elevated">
            <div className="row-wrap">
              <Upload size={18} aria-hidden="true" />
              <h3>{es ? 'Importar Banda o Copia' : 'Import Warband or Backup'}</h3>
            </div>
            <p className="small muted">
              {es
                ? 'Compatible con JSON (BDCkeep.com y copias locales), Markdown (.md) y CSV (.csv).'
                : 'Supports JSON (BDCkeep.com and local backups), Markdown (.md), and CSV (.csv).'}
            </p>
            <div className="row-wrap">
              <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
                <Upload size={15} aria-hidden="true" />{' '}
                {es ? 'Seleccionar archivo (.json, .md, .csv)' : 'Choose File (.json, .md, .csv)'}
                <input
                  type="file"
                  accept=".json,.md,.markdown,.csv,.txt,application/json,text/csv,text/markdown"
                  onChange={handleLocalImport}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
            <div className="stack" style={{ marginTop: '0.75rem' }}>
              <label className="small muted" htmlFor="paste-import-textarea">
                {es
                  ? 'O pega aquí el texto de la banda (Markdown, JSON/BDCkeep o CSV):'
                  : 'Or paste warband text here (Markdown, JSON/BDCkeep, or CSV):'}
              </label>
              <textarea
                id="paste-import-textarea"
                rows={6}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  es
                    ? '# Nombre de la banda\n...'
                    : '# Warband Name\n...'
                }
                style={{ fontFamily: 'monospace', fontSize: '0.78rem', lineHeight: 1.35 }}
              />
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!pasteText.trim()}
                  onClick={handlePasteImport}
                >
                  <Upload size={15} aria-hidden="true" />{' '}
                  {es ? 'Importar texto pegado' : 'Import Pasted Text'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Delete Warband */}
        {activeWarband && canDelete && onDeleteActiveWarband && (
          <section className="card-elevated card-danger">
            <div className="row-wrap">
              <Trash2 size={18} aria-hidden="true" />
              <h3>{es ? 'Eliminar Banda Actual' : 'Delete Current Warband'}</h3>
            </div>
            {!confirmDelete ? (
              <div className="row-between">
                <span className="small muted">
                  {es
                    ? `Elimina permanentemente "${activeWarband.name}" de este dispositivo.`
                    : `Permanently delete "${activeWarband.name}" from this device.`}
                </span>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={15} aria-hidden="true" /> {t('deleteWarband')}
                </button>
              </div>
            ) : (
              <div className="stack">
                <p className="small">
                  {es
                    ? `¿Seguro que quieres eliminar permanentemente "${activeWarband.name}" y su historial de campaña?`
                    : `Permanently delete "${activeWarband.name}" and its campaign history?`}
                </p>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setConfirmDelete(false)}
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      onDeleteActiveWarband(activeWarband.id);
                      onClose();
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" />{' '}
                    {es ? 'Eliminar permanentemente' : 'Delete Permanently'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </ModalDialog>
  );
};
