import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Castle, Cloud, CloudOff, Dices, Download, RefreshCw, Settings, Shield, Swords } from 'lucide-react';
import { BattleView } from './components/BattleView';
import { CampaignView } from './components/CampaignView';
import { CloudSyncModal, type TransferMode } from './components/CloudSyncModal';
import { DiceTrayModal } from './components/DiceTrayModal';
import { ModalDialog } from './components/ModalDialog';
import { ReferenceView } from './components/ReferenceView';
import { RosterView } from './components/RosterView';
import { RuleInspectorModal, type InspectedRule } from './components/RuleInspectorModal';
import { useI18n, type Language } from './i18n';
import type { ActiveAftermathState, Warband } from './types/game';
import {
  getGoogleLastSyncAt,
  getGoogleToken,
  isGoogleAutoSyncEnabled,
  syncWarbandsWithGoogleDrive,
  type CloudSyncStatus,
} from './utils/cloudSync';
import { calculateWarbandRating } from './utils/rulesEngine';
import { loadAppState, saveAppState, type AppStorageState } from './utils/storage';
import { decodeWarbandFromParam, fetchWarbandFromShortId } from './utils/warbandShareLink';

type MainTab = 'roster' | 'battle' | 'campaign' | 'reference';
type ThemePreference = 'system' | 'light' | 'dark';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const { lang, setLang, t, loc } = useI18n();
  const [appState, setAppState] = useState<AppStorageState>(() => loadAppState());
  const [sharedWarband, setSharedWarband] = useState<Warband | null>(null);
  const [sharedLinkError, setSharedLinkError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>(() => {
    try {
      const saved = localStorage.getItem('bdc_active_tab_v1') as MainTab | null;
      if (saved === 'roster' || saved === 'battle' || saved === 'campaign' || saved === 'reference') {
        return saved;
      }
    } catch {}
    return 'roster';
  });
  const [showDiceTray, setShowDiceTray] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [transferMode, setTransferMode] = useState<TransferMode>(null);
  const [inspectedRule, setInspectedRule] = useState<InspectedRule | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches
  );

  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    try {
      const stored = localStorage.getItem('bdc-color-scheme');
      if (stored === 'light' || stored === 'dark') return stored;
    } catch {}
    return 'system';
  });

  const [systemIsDark, setSystemIsDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', themePref === 'system' ? 'light dark' : themePref);
    }
    try {
      if (themePref === 'system') localStorage.removeItem('bdc-color-scheme');
      else localStorage.setItem('bdc-color-scheme', themePref);
    } catch {}
  }, [themePref]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'bdc-color-scheme') {
        const v = e.newValue;
        setThemePref(v === 'light' || v === 'dark' ? v : 'system');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine
      ? 'offline'
      : isGoogleAutoSyncEnabled() || getGoogleToken()
      ? 'syncing'
      : 'disconnected'
  );
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(() => getGoogleLastSyncAt());
  const appStateRef = useRef(appState);
  appStateRef.current = appState;
  const skipNextPushRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);

  const runCloudSync = useCallback(async (pushOnly = false, forceCheck = false) => {
    if (!forceCheck && !isGoogleAutoSyncEnabled() && !getGoogleToken()) {
      setSyncStatus('disconnected');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return;
    }
    setSyncStatus('syncing');
    try {
      const result = await syncWarbandsWithGoogleDrive(
        appStateRef.current.warbands,
        appStateRef.current.deletedWarbands,
        { pushOnly }
      );
      if (!result) {
        setSyncStatus('disconnected');
        return;
      }
      setLastSyncAt(result.lastSyncAt);
      if (result.pulledChanges) {
        skipNextPushRef.current = true;
        setAppState((prev) => {
          const stillExists =
            prev.activeWarbandId && result.warbands.some((w) => w.id === prev.activeWarbandId);
          return {
            warbands: result.warbands,
            activeWarbandId: stillExists ? prev.activeWarbandId : result.warbands[0]?.id ?? null,
            deletedWarbands: result.deleted,
          };
        });
      }
      setSyncStatus('synced');
    } catch {
      setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
    }
  }, []);

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  // Initial pull/merge from Google Drive on app boot
  useEffect(() => {
    runCloudSync(false);
  }, [runCloudSync]);

  // Debounced auto-push whenever warbands or deletions change
  useEffect(() => {
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const connected = isGoogleAutoSyncEnabled() || Boolean(getGoogleToken());
    if (!connected) return;

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      runCloudSync(false);
    }, 2500);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [appState.warbands, appState.deletedWarbands, runCloudSync]);

  // Flush pending sync when coming back online or hiding the tab
  useEffect(() => {
    const onOnline = () => {
      if (isGoogleAutoSyncEnabled() || getGoogleToken()) {
        runCloudSync(false);
      } else {
        setSyncStatus('disconnected');
      }
    };
    const onOffline = () => setSyncStatus('offline');
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
        runCloudSync(true);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [runCloudSync]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const shortId = params.get('s');
    const wbParam = params.get('warband');
    if (shortId) {
      fetchWarbandFromShortId(shortId)
        .then((wb) => setSharedWarband(wb))
        .catch((err) =>
          setSharedLinkError(err instanceof Error ? err.message : 'Invalid shared link')
        );
      return;
    }
    if (!wbParam) return;
    decodeWarbandFromParam(wbParam)
      .then((wb) => {
        setSharedWarband(wb);
      })
      .catch((err) => {
        setSharedLinkError(err instanceof Error ? err.message : 'Invalid shared link');
      });
  }, []);

  const clearSharedUrlParam = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('s');
    url.searchParams.delete('warband');
    window.history.replaceState({}, '', url.toString());
  };

  useEffect(() => {
    try {
      localStorage.setItem('bdc_active_tab_v1', activeTab);
    } catch {}
  }, [activeTab]);

  const activeWarband = useMemo(() => {
    return (
      appState.warbands.find((w) => w.id === appState.activeWarbandId) ?? appState.warbands[0]
    );
  }, [appState]);

  const activeRating = useMemo(
    () => (activeWarband ? calculateWarbandRating(activeWarband) : 0),
    [activeWarband]
  );

  const updateActiveWarband = (updater: (wb: Warband) => Warband) => {
    if (!activeWarband) return;
    setAppState((prev) => {
      const next: AppStorageState = {
        ...prev,
        warbands: prev.warbands.map((w) =>
          w.id === activeWarband.id ? { ...updater(w), updatedAt: new Date().toISOString() } : w
        ),
      };
      saveAppState(next);
      return next;
    });
  };

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="top-brand">
          <div className="top-brand-title">
            <span>{t('appTitle')}</span>
            <span className="badge badge-accent">v1.21</span>
          </div>
          {activeWarband && (
            <div className="top-brand-sub">
              <span>{activeWarband.name}</span>
              <span style={{ whiteSpace: 'nowrap' }}>
                · <strong style={{ color: 'var(--gold)' }}>{activeWarband.silver}s</strong>
              </span>
              <span style={{ whiteSpace: 'nowrap' }}>· WR {activeRating}</span>
              {activeWarband.activeBattle && !activeWarband.activeAftermath && (
                <span className="badge badge-danger">
                  {t('inBattleBadge', { round: activeWarband.activeBattle.round })}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn-icon"
            onClick={() => setTransferMode('sync')}
            aria-label={t('cloudSync')}
            title={
              syncStatus === 'synced'
                ? lang === 'es'
                  ? 'Google Drive sincronizado'
                  : 'Google Drive synced'
                : syncStatus === 'syncing'
                ? lang === 'es'
                  ? 'Sincronizando...'
                  : 'Syncing...'
                : syncStatus === 'offline'
                ? lang === 'es'
                  ? 'Sin conexión (guardado local)'
                  : 'Offline (saved locally)'
                : syncStatus === 'error'
                ? lang === 'es'
                  ? 'Error de sincronización'
                  : 'Sync error'
                : lang === 'es'
                ? 'Conectar Google Drive (Auto-Sync)'
                : 'Connect Google Drive (Auto-Sync)'
            }
            style={{
              color:
                syncStatus === 'synced'
                  ? 'var(--plague, #22c55e)'
                  : syncStatus === 'error'
                  ? 'var(--danger, #ef4444)'
                  : syncStatus === 'offline'
                  ? 'var(--warning, #f59e0b)'
                  : undefined,
            }}
          >
            {syncStatus === 'offline' ? (
              <CloudOff size={20} aria-hidden="true" />
            ) : syncStatus === 'syncing' ? (
              <RefreshCw size={19} className="spin" aria-hidden="true" />
            ) : (
              <Cloud size={20} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setShowDiceTray(true)}
            aria-label={t('openDiceTray')}
            title={t('openDiceTray')}
          >
            <Dices size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setShowSettings(true)}
            aria-label={t('openSettings')}
            title={t('openSettings')}
          >
            <Settings size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="main-content">
        {activeWarband?.activeAftermath && activeTab !== 'campaign' && (
          <div
            className="card-elevated card-warning row-between"
            style={{ marginBottom: '0.75rem', padding: '0.6rem 0.85rem' }}
          >
            <span className="small">
              <strong>{t('aftermathTitle')}</strong> — {lang === 'es' ? `Paso ${activeWarband.activeAftermath.step} de 7` : `Step ${activeWarband.activeAftermath.step} of 7`}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setActiveTab('campaign')}
            >
              {t('resumeAftermath', { step: activeWarband.activeAftermath.step })}
            </button>
          </div>
        )}
        {activeTab === 'roster' && activeWarband && (
          <RosterView
            warbands={appState.warbands}
            activeWarband={activeWarband}
            onSelectWarband={(id) => setAppState((prev) => ({ ...prev, activeWarbandId: id }))}
            onCreateWarband={(wb) =>
              setAppState((prev) => ({
                warbands: [wb, ...prev.warbands],
                activeWarbandId: wb.id,
              }))
            }
            onDeleteWarband={(id) =>
              setAppState((prev) => {
                const remaining = prev.warbands.filter((w) => w.id !== id);
                return {
                  warbands: remaining,
                  activeWarbandId: remaining[0]?.id ?? null,
                  deletedWarbands: {
                    ...(prev.deletedWarbands || {}),
                    [id]: new Date().toISOString(),
                  },
                };
              })
            }
            onUpdateWarband={updateActiveWarband}
            onOpenExport={() => setTransferMode('export')}
            onOpenImport={() => setTransferMode('import')}
            onInspectRule={setInspectedRule}
          />
        )}

        {activeTab === 'battle' && activeWarband && (
          <BattleView
            warband={activeWarband}
            onUpdateWarband={updateActiveWarband}
            onFinishBattleToAftermath={(payload) => {
              const initialAftermath: ActiveAftermathState = {
                payload,
                step: 1,
                result: payload.result,
                takenDownIds: payload.takenDownFighterIds,
                killsMap: payload.enemiesTakenDownByFighter,
                treasures: payload.treasuresClaimed,
                prizeHoldingId: null,
                injuryResolvedIds: [],
                injurySnapshots: {},
                injuryLog: [],
                xpAwarded: false,
                xpLog: [],
                manualXpRolls: {},
                explorePartyIds: [],
                exploreLog: [],
                scoutingDone: false,
                incomeDone: false,
                incomeLog: [],
                downtimeLog: [],
                manualIncomeSilver: 0,
              };
              updateActiveWarband((wb) => ({
                ...wb,
                activeAftermath: wb.activeAftermath ?? initialAftermath,
              }));
              setActiveTab('campaign');
            }}
            onInspectRule={setInspectedRule}
          />
        )}

        {activeTab === 'campaign' && activeWarband && (
          <CampaignView
            warband={activeWarband}
            onUpdateWarband={updateActiveWarband}
            onGoToRoster={() => setActiveTab('roster')}
            onReturnToBattle={() => setActiveTab('battle')}
          />
        )}

        {activeTab === 'reference' && <ReferenceView />}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className="nav-tab-btn"
          aria-current={activeTab === 'roster' ? 'page' : undefined}
          onClick={() => setActiveTab('roster')}
        >
          <Shield size={20} aria-hidden="true" />
          <span>{t('navRoster')}</span>
        </button>
        <button
          type="button"
          className="nav-tab-btn"
          aria-current={activeTab === 'battle' ? 'page' : undefined}
          onClick={() => setActiveTab('battle')}
        >
          <Swords size={20} aria-hidden="true" />
          <span>{t('navBattle')}</span>
        </button>
        <button
          type="button"
          className="nav-tab-btn"
          aria-current={activeTab === 'campaign' ? 'page' : undefined}
          onClick={() => setActiveTab('campaign')}
        >
          <Castle size={20} aria-hidden="true" />
          <span>{t('navCampaign')}</span>
        </button>
        <button
          type="button"
          className="nav-tab-btn"
          aria-current={activeTab === 'reference' ? 'page' : undefined}
          onClick={() => setActiveTab('reference')}
        >
          <BookOpen size={20} aria-hidden="true" />
          <span>{t('navRules')}</span>
        </button>
      </nav>

      <DiceTrayModal open={showDiceTray} onClose={() => setShowDiceTray(false)} />

      <CloudSyncModal
        mode={transferMode}
        onClose={() => setTransferMode(null)}
        warbands={appState.warbands}
        deletedWarbands={appState.deletedWarbands}
        syncStatus={syncStatus}
        lastSyncAt={lastSyncAt}
        onTriggerSync={() => runCloudSync(false, true)}
        onSyncStatusChange={(st) => setSyncStatus(st)}
        onImportWarbands={(wbs, deleted) =>
          setAppState((prev) => ({
            warbands: wbs,
            activeWarbandId: wbs[0]?.id ?? null,
            deletedWarbands: deleted ?? prev.deletedWarbands,
          }))
        }
      />

      <RuleInspectorModal rule={inspectedRule} onClose={() => setInspectedRule(null)} />

      <ModalDialog
        open={showSettings}
        onClose={() => setShowSettings(false)}
        title={t('settingsTitle')}
        footer={
          <button type="button" className="btn" onClick={() => setShowSettings(false)}>
            {t('close')}
          </button>
        }
      >
        <div className="stack">
          <div className="field-group">
            <label className="field-label" htmlFor="lang-select">
              {t('languageLabel')}
            </label>
            <select
              id="lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value as Language)}
            >
              <option value="en">English (Official v1.21)</option>
              <option value="es">Español (Fanmade v1.21)</option>
            </select>
            <span className="small muted">{t('languageHint')}</span>
          </div>

          <fieldset className="card-elevated" style={{ border: '1px solid var(--border-subtle)' }}>
            <legend className="field-label">{t('colorSchemeLegend')}</legend>
            <label className="row-wrap" style={{ cursor: 'pointer' }}>
              <input
                type="radio"
                name="theme-pref"
                value="system"
                checked={themePref === 'system'}
                onChange={() => setThemePref('system')}
              />
              <span>
                {t('themeSystem', {
                  mode: systemIsDark ? t('themeModeDark') : t('themeModeLight'),
                })}
              </span>
            </label>
            <label className="row-wrap" style={{ cursor: 'pointer' }}>
              <input
                type="radio"
                name="theme-pref"
                value="dark"
                checked={themePref === 'dark'}
                onChange={() => setThemePref('dark')}
              />
              <span>{t('themeDark')}</span>
            </label>
            <label className="row-wrap" style={{ cursor: 'pointer' }}>
              <input
                type="radio"
                name="theme-pref"
                value="light"
                checked={themePref === 'light'}
                onChange={() => setThemePref('light')}
              />
              <span>{t('themeLight')}</span>
            </label>
          </fieldset>

          <div className="card-elevated">
            <div className="row-between">
              <strong>
                {lang === 'es' ? 'Instalar App (Modo Offline)' : 'Install App (Offline Mode)'}
              </strong>
              {isInstalled && (
                <span className="badge badge-plague">
                  {lang === 'es' ? 'Instalada ✓' : 'Installed ✓'}
                </span>
              )}
            </div>
            <p className="small muted">
              {lang === 'es'
                ? 'Instálala en Android o escritorio para usarla 100% sin conexión (solo la sincronización con Google Drive requiere internet).'
                : 'Install on Android/desktop to run 100% offline (only Google Drive sync requires internet).'}
            </p>
            {installPrompt ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  await installPrompt.prompt();
                  const choice = await installPrompt.userChoice;
                  if (choice.outcome === 'accepted') {
                    setIsInstalled(true);
                    setInstallPrompt(null);
                  }
                }}
              >
                <Download size={16} aria-hidden="true" />{' '}
                {lang === 'es' ? 'Instalar App en este dispositivo' : 'Install App on Device'}
              </button>
            ) : !isInstalled ? (
              <span className="small muted">
                {lang === 'es' ? (
                  <>
                    Si no aparece el aviso, abre el menú del navegador (⋮) y pulsa{' '}
                    <strong>Instalar aplicación</strong> / <strong>Añadir a pantalla de inicio</strong>.
                  </>
                ) : (
                  <>
                    If no install prompt appears, open your browser menu (⋮) and tap{' '}
                    <strong>Install app</strong> / <strong>Add to Home screen</strong>.
                  </>
                )}
              </span>
            ) : null}
          </div>

          <div className="card-elevated small muted">{t('autoSaveNote')}</div>
        </div>
      </ModalDialog>

      {/* Shared Warband Link Import Modal */}
      <ModalDialog
        open={Boolean(sharedWarband || sharedLinkError)}
        onClose={() => {
          setSharedWarband(null);
          setSharedLinkError(null);
          clearSharedUrlParam();
        }}
        title={lang === 'es' ? 'Banda Compartida por Enlace' : 'Shared Warband Link'}
        footer={
          sharedWarband ? (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSharedWarband(null);
                  clearSharedUrlParam();
                }}
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setAppState((prev) => ({
                    ...prev,
                    warbands: [...prev.warbands, sharedWarband],
                    activeWarbandId: sharedWarband.id,
                  }));
                  setSharedWarband(null);
                  setActiveTab('roster');
                  clearSharedUrlParam();
                }}
              >
                {lang === 'es' ? 'Importar a mis Bandas' : 'Import into My Warbands'}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSharedLinkError(null);
                clearSharedUrlParam();
              }}
            >
              {t('close')}
            </button>
          )
        }
      >
        {sharedWarband ? (
          <div className="stack">
            <p className="small muted">
              {lang === 'es'
                ? 'Has recibido una banda compartida mediante enlace web. ¿Quieres importarla a tu lista?'
                : 'You received a warband via a web link. Do you want to import it into your roster?'}
            </p>
            <div className="card-elevated stack">
              <strong>{sharedWarband.name}</strong>
              <div className="small muted">
                {loc(sharedWarband.factionId)} · {sharedWarband.fighters.length}{' '}
                {lang === 'es' ? 'guerreros' : 'fighters'} · {lang === 'es' ? 'VB' : 'WR'}{' '}
                {calculateWarbandRating(sharedWarband)} · {sharedWarband.silver}
                {lang === 'es' ? 'p' : 's'}
              </div>
            </div>
          </div>
        ) : (
          <p className="small" style={{ color: 'var(--danger)' }}>
            {lang === 'es'
              ? `No se pudo leer el enlace de banda compartida (${sharedLinkError}).`
              : `Could not read shared warband link (${sharedLinkError}).`}
          </p>
        )}
      </ModalDialog>
    </div>
  );
};
