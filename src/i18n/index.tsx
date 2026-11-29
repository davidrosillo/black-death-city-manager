import React, { createContext, useContext, useEffect, useState } from 'react';

export type Language = 'en' | 'es';

const en = {
  // Navigation & Header
  appTitle: 'Black Death City Manager',
  navRoster: 'Warband',
  navBattle: 'Battle',
  navCampaign: 'Campaign',
  navRules: 'Rules',
  inBattleBadge: 'In Battle R{round}',
  openDiceTray: 'Open dice tray',
  openSettings: 'Settings & language',

  // Settings
  settingsTitle: 'App Settings',
  languageLabel: 'Language',
  languageHint: 'English is the primary language matching the v1.11 playtest rules.',
  colorSchemeLegend: 'Color scheme',
  themeSystem: 'System (Currently {mode})',
  themeDark: 'Dark (Night / Low-light table)',
  themeLight: 'Light (Aged parchment)',
  themeModeDark: 'dark',
  themeModeLight: 'light',
  autoSaveNote:
    'Local auto-save: Your warbands, active battles, and campaign progress are saved automatically in this browser (localStorage). Use Cloud Sync or JSON Export to back up or transfer between devices.',
  close: 'Close',
  cancel: 'Cancel',
  done: 'Done',
  save: 'Save',

  // Roster
  activeWarband: 'Active Warband',
  newWarband: 'New Warband',
  cloudSync: 'Cloud Sync',
  exportJson: 'Export JSON',
  importJson: 'Import JSON',
  deleteWarband: 'Delete warband',
  silverStash: 'Silver (Stash)',
  warbandRating: 'Warband Rating',
  fightersCount: 'Fighters',
  battlesCount: 'Battles',
  stashBtn: 'Stash ({items} items · {leeches} Leeches)',
  warbandValid: 'Valid warband (Black Death City v1.11)',
  warbandErrors: 'Warband requirements not met:',
  warbandWarnings: 'Warband warnings:',
  fightersHeading: 'Fighters ({count})',
  recruit: 'Recruit',
  edit: 'Edit',
  levelUpPending: 'Level Up! ({count} pending)',
  rankLabel: 'Rank {rank} ({xp} XP)',
  weaponsLabel: 'Weapons',
  skillsLabel: 'Skills',
  signatureLabel: 'Signature',
  spellsUnit: 'spell(s)',

  // Cloud Sync
  cloudSyncTitle: 'Cloud Sync (Google Drive & Dropbox)',
  googleDrive: 'Google Drive',
  dropbox: 'Dropbox',
  connected: 'Connected',
  notConnected: 'Not connected',
  signIn: 'Sign in',
  signOut: 'Sign out',
  exportToCloud: 'Export Warbands',
  importFromCloud: 'Import Warbands',
  clientIdLabel: 'Client ID / App Key',
} as const;

export type TranslationKey = keyof typeof en;

const es: Record<TranslationKey, string> = {
  appTitle: 'Black Death City Manager',
  navRoster: 'Banda',
  navBattle: 'Batalla',
  navCampaign: 'Campaña',
  navRules: 'Reglas',
  inBattleBadge: 'En Batalla R{round}',
  openDiceTray: 'Abrir bandeja de dados',
  openSettings: 'Ajustes e idioma',

  settingsTitle: 'Ajustes de la App',
  languageLabel: 'Idioma',
  languageHint: 'El inglés es el idioma principal acorde al PDF v1.11. Traducción al español en progreso.',
  colorSchemeLegend: 'Esquema de color',
  themeSystem: 'Sistema (Actualmente {mode})',
  themeDark: 'Oscuro (Noche / Mesa)',
  themeLight: 'Claro (Pergamino)',
  themeModeDark: 'oscuro',
  themeModeLight: 'claro',
  autoSaveNote:
    'Guardado automático local: Tus bandas y campañas se guardan automáticamente en este dispositivo (localStorage). Usa Sincronización en la Nube o Exportar JSON para copias de seguridad.',
  close: 'Cerrar',
  cancel: 'Cancelar',
  done: 'Listo',
  save: 'Guardar',

  activeWarband: 'Banda Activa',
  newWarband: 'Nueva Banda',
  cloudSync: 'Nube',
  exportJson: 'Exportar JSON',
  importJson: 'Importar JSON',
  deleteWarband: 'Eliminar banda',
  silverStash: 'Plata (Stash)',
  warbandRating: 'Warband Rating',
  fightersCount: 'Luchadores',
  battlesCount: 'Batallas',
  stashBtn: 'Stash ({items} obj · {leeches} Leeches)',
  warbandValid: 'Banda válida (Black Death City v1.11)',
  warbandErrors: 'Requisitos pendientes:',
  warbandWarnings: 'Avisos:',
  fightersHeading: 'Luchadores ({count})',
  recruit: 'Reclutar',
  edit: 'Editar',
  levelUpPending: '¡Subida de nivel! ({count} pendiente)',
  rankLabel: 'Rango {rank} ({xp} XP)',
  weaponsLabel: 'Armas',
  skillsLabel: 'Skills',
  signatureLabel: 'Signatura',
  spellsUnit: 'hechizo(s)',

  cloudSyncTitle: 'Sincronización (Google Drive y Dropbox)',
  googleDrive: 'Google Drive',
  dropbox: 'Dropbox',
  connected: 'Conectado',
  notConnected: 'Desconectado',
  signIn: 'Iniciar sesión',
  signOut: 'Cerrar sesión',
  exportToCloud: 'Exportar Bandas',
  importFromCloud: 'Importar Bandas',
  clientIdLabel: 'Client ID / App Key',
};

const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, es };

interface I18nContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => en[k],
});

const LANG_STORAGE_KEY = 'bdc-lang';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'es') return saved;
    } catch {}
    return 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {}
  }, [lang]);

  const setLang = (l: Language) => setLangState(l);

  const t = (key: TranslationKey, params?: Record<string, string | number>): string => {
    let str = dictionaries[lang][key] ?? en[key] ?? key;
    if (params) {
      for (const [pk, pv] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${pk}\\}`, 'g'), String(pv));
      }
    }
    return str;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
};

export function useI18n() {
  return useContext(I18nContext);
}
