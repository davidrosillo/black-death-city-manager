import React, { createContext, useContext, useEffect, useState } from 'react';
import { ES_NAMES } from './esData';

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
  languageHint: 'English matches the v1.21 PDF; Spanish matches bdc-wiki.palanka.org/es.',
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
  back: 'Back',
  confirm: 'Confirm',
  remove: 'Remove',
  add: 'Add',
  roll: 'Roll',
  apply: 'Apply',
  clear: 'Clear',
  none: 'None',

  // Roster
  activeWarband: 'Active Warband',
  newWarband: 'New Warband',
  cloudSync: 'Cloud Sync',
  exportJson: 'Export JSON',
  exportPdf: 'Export PDF',
  shareText: 'Share as Text',
  importJson: 'Import JSON',
  deleteWarband: 'Delete warband',
  silverStash: 'Silver (Stash)',
  warbandRating: 'Warband Rating',
  fightersCount: 'Fighters',
  battlesCount: 'Battles',
  stashBtn: 'Stash ({items} items · {leeches} Leeches)',
  warbandValid: 'Valid warband (Black Death City v1.21)',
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
  armourLabel: 'Armour',
  itemsLabel: 'Items',
  injuriesLabel: 'Injuries',
  keywordsLabel: 'Keywords',
  warbandDetails: 'Warband Details',
  warbandName: 'Warband Name',
  factionLabel: 'Faction',
  originLabel: 'Origin',
  strongholdLabel: 'Stronghold',
  strongholdUpgrades: 'Stronghold Upgrades',
  campaignNotes: 'Campaign Notes',
  campaignNotesPlaceholder: 'Record campaign events, rivals, bounties, and reminders...',
  stashTitle: 'Warband Stash',
  stashItems: 'Stored Items & Weapons',
  stashEmpty: 'Your stash is empty.',
  leechesLabel: 'Jars of Canal Leeches',
  tonicsLabel: 'Healing Tonics',
  equipFromStash: 'Equip',
  sellFor: 'Sell ({silver}p)',
  recruitFighterTitle: 'Recruit Fighter',
  costSilver: '{cost}p',
  createWarbandTitle: 'Create New Warband',
  createWarbandBtn: 'Create Warband',
  deleteWarbandConfirm: 'Delete "{name}"? This cannot be undone.',
  noWarbandSelected: 'No warband selected. Create a new warband to begin.',
  importSuccess: 'Warband(s) imported successfully.',
  importError: 'Failed to import JSON. Please check the file format.',
  specialRules: 'Special Rules',
  noFightersYet: 'No fighters recruited yet. Click Recruit to add fighters.',
  statMv: 'Mv',
  statBl: 'Bl',
  statBw: 'Bw',
  statAr: 'Ar',
  statIn: 'In',
  statWp: 'Wp',
  statLf: 'Lf',

  // Fighter Editor Modal
  editFighterTitle: 'Edit Fighter',
  fighterNameLabel: 'Fighter Name',
  roleLabel: 'Role',
  costLabel: 'Cost (p)',
  xpLabel: 'XP',
  rankShort: 'Rank',
  advancementsPending: 'Advancements Pending',
  rollAdvancement: 'Roll Advancement (2D6)',
  characteristicsTab: 'Stats & Info',
  wargearTab: 'Wargear',
  skillsSpellsTab: 'Skills & Spells',
  injuriesTab: 'Injuries',
  notesTab: 'Notes',
  availableWeapons: 'Available Weapons',
  equippedWeapons: 'Equipped Weapons',
  availableArmour: 'Available Armour',
  equippedArmour: 'Equipped Armour',
  availableItems: 'Available Items',
  equippedItems: 'Equipped Items',
  availableSkills: 'Available Skills',
  learnedSkills: 'Learned Skills',
  availableSpells: 'Available Spells',
  knownSpells: 'Known Spells',
  rollSkill: 'Roll Skill',
  rollSpell: 'Roll Spell',
  addInjury: 'Add Injury',
  fighterNotesPlaceholder: 'Personal notes, rivalries, kills...',
  moveToStash: 'To Stash',
  dropItem: 'Drop',
  buyFor: 'Buy ({cost}p)',
  freeAdd: 'Add (Free)',
  baseStats: 'Base Profile',
  currentStats: 'Current Profile',
  saveChanges: 'Save Changes',
  maxAdvancements: 'Max advancements reached or none pending.',
  statIncrease: '+1 {stat}',

  // Battle View
  battleSetupTitle: 'Battle Setup',
  selectScenario: 'Select Scenario',
  rollScenario: 'Roll Scenario (D6+2)',
  scenarioTwist: 'Scenario Twist',
  rollTwist: 'Roll Twist (D6)',
  noTwist: 'No Twist',
  battleGroupsTitle: 'Battle Groups & Reserves',
  battleGroupsHint: 'Assign your fighters into Battle Groups or Reserves as instructed by the scenario and twist.',
  battleGroupLabel: 'Battle Group {n}',
  reservesLabel: 'Reserves',
  unassignedLabel: 'Unassigned',
  addGroup: '+ Add Group',
  autoDistribute: 'Auto-Split',
  startBattleBtn: 'Start Battle',
  roundLabel: 'Round {n}',
  phasePriority: 'Priority',
  phaseStart: 'Start of Round',
  phaseActivation: 'Fighters Activate',
  phaseEnd: 'End of Round',
  nextPhase: 'Next Phase',
  nextRound: 'Next Round',
  rollPriority: 'Roll Priority',
  myPriority: 'My Roll',
  oppPriority: 'Opponent',
  iHavePriority: 'You have Priority',
  oppHasPriority: 'Opponent has Priority',
  fleeTestTitle: 'Flee Test',
  fleeThreshold: 'Down/Fled: {down} / {total} (Threshold: {threshold})',
  rollFleeTest: 'Roll Flee Test (d6)',
  fleePassed: 'Flee Test Passed! Warband stands its ground.',
  fleeFailed: 'Flee Test Failed! Warband flees the city.',
  surgeActivations: 'Surge',
  bonusActions: 'Bonus Actions',
  enemyDownBtn: '+1 Enemy Down',
  enemiesDownCount: 'Enemies Down: {count}',
  endBattleBtn: 'End Battle & Aftermath',
  battleResultVictory: 'Victory',
  battleResultDefeat: 'Defeat',
  battleResultDraw: 'Draw',
  statusReady: 'Ready',
  statusActivated: 'Activated',
  statusBloodied: 'Bloodied',
  statusDown: 'Taken Down',
  statusFled: 'Fled',
  statusHidden: 'Hidden',
  statusPoisoned: 'Poisoned',
  statusTreasure: 'Treasure',
  statusDelayed: 'Delayed',
  toggleActivated: 'Activated',
  toggleHidden: 'Hidden',
  togglePoisoned: 'Poisoned',
  toggleTreasure: 'Treasure',
  takeDownBtn: 'Take Down',
  recoverBtn: 'Recover',
  arriveFromReserves: 'Arrive',
  rollArrival: 'Roll Arrival',
  castSpell: 'Cast',
  drawPower: 'Draw Power',
  miscastTable: 'Miscast Table',
  misfireTable: 'Misfire Table',
  attackBtn: 'Attack',
  lifePoints: 'Life: {cur}/{max}',
  battleLogTitle: 'Battle Log',
  undoBtn: 'Undo',
  resetBattleBtn: 'Abort Battle',
  abortBattleConfirm: 'Abort this battle and return to setup without running Aftermath?',
  noActiveBattle: 'No battle in progress.',
  allFightersGroup: 'All Fighters',
  groupFilter: 'Group',

  // Campaign & Aftermath View
  aftermathTitle: 'Aftermath Sequence',
  campaignOverview: 'Campaign & Holdings',
  startAftermathBtn: 'Start Aftermath',
  resumeAftermath: 'Resume Aftermath (Step {step}/7)',
  abandonAftermath: 'Cancel Aftermath',
  abandonAftermathConfirm: 'Discard unsaved aftermath progress and reset to step 1?',
  step1Title: '1. Seize Holdings & Upgrade Stronghold',
  step2Title: '2. Determine Injuries & Black Rot',
  step3Title: '3. Earn Experience & Advances',
  step4Title: '4. Explore the City',
  step5Title: '5. Collect Income',
  step6Title: '6. Downtime & Recuperation',
  nextStep: 'Next Step',
  prevStep: 'Previous Step',
  finishAftermath: 'Finish Aftermath & Save',
  battleOutcomeLabel: 'Battle Outcome',
  winOutcome: 'Win',
  lossOutcome: 'Loss',
  drawOutcome: 'Draw',
  enemiesTakenDownLabel: 'Enemies Taken Down',
  treasuresSecuredLabel: 'Treasures Secured',
  rollAllInjuries: 'Roll Injuries for Taken Down Fighters',
  injuryRolled: 'Injury: {name}',
  noTakenDownFighters: 'No fighters were taken down in this battle.',
  awardXpBtn: 'Award Battle XP',
  xpAwardedMsg: 'Battle XP awarded to surviving fighters.',
  rollExploration: 'Roll Exploration (2D6)',
  explorationDiceLabel: 'Exploration Dice',
  collectHoldings: 'Collect Holdings Income',
  addHolding: 'Add Holding',
  noHoldingsYet: 'No holdings owned yet.',
  recuperateAllBtn: 'Recuperate Injuries',
  recuperateResult: 'Recuperation complete: {msg}',
  noRecoverableInjuries: 'No recoverable injuries (or already recuperated this aftermath).',
  useLeechBtn: 'Use Jar of Leeches (Heal Black Rot)',
  useTonicBtn: 'Use Healing Tonic',
  underdogBonusesTitle: 'Underdog Bonuses',
  curiositiesRelicsTitle: 'Curiosities & Relics',
  raritySearchTitle: 'Rare Item / Relic Search',

  // Reference View
  referenceTitle: 'Rules Reference (v1.21)',
  searchRulesPlaceholder: 'Search rules, traits, injuries, scenarios...',
  tabCore: 'Core & Battle',
  tabTraits: 'Weapon Traits',
  tabInjuries: 'Injuries & Adv.',
  tabExploration: 'Exploration',
  tabHoldings: 'Holdings',
  tabScenarios: 'Scenarios',
  tabCampaign: 'Campaign & Underdog',
  tabTables: 'Miscast & Misfire',

  // Dice Tray & Prompt
  diceTrayTitle: 'Dice Tray',
  rollD6: 'Roll D6',
  roll2D6: 'Roll 2D6',
  rollD3: 'Roll D3',
  rollD10: 'Roll D10',
  clearHistory: 'Clear History',
  dicePromptTitle: 'Dice Roll',
  rollNow: 'Roll Dice',
  manualEntry: 'Enter Result',
  targetNumber: 'Target',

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
  // Navigation & Header
  appTitle: 'Black Death City Manager',
  navRoster: 'Banda',
  navBattle: 'Batalla',
  navCampaign: 'Campaña',
  navRules: 'Reglas',
  inBattleBadge: 'En Batalla R{round}',
  openDiceTray: 'Abrir bandeja de dados',
  openSettings: 'Ajustes e idioma',

  // Settings
  settingsTitle: 'Ajustes de la App',
  languageLabel: 'Idioma',
  languageHint: 'El castellano sigue la terminología oficial de bdc-wiki.palanka.org/es/.',
  colorSchemeLegend: 'Esquema de color',
  themeSystem: 'Sistema (Actualmente {mode})',
  themeDark: 'Oscuro (Noche / Mesa)',
  themeLight: 'Claro (Pergamino envejecido)',
  themeModeDark: 'oscuro',
  themeModeLight: 'claro',
  autoSaveNote:
    'Guardado automático local: Tus bandas, batallas activas y progreso de campaña se guardan automáticamente en este navegador (localStorage). Usa Sincronización en la Nube o Exportar JSON para hacer copias de seguridad.',
  close: 'Cerrar',
  cancel: 'Cancelar',
  done: 'Listo',
  save: 'Guardar',
  back: 'Volver',
  confirm: 'Confirmar',
  remove: 'Eliminar',
  add: 'Añadir',
  roll: 'Tirar',
  apply: 'Aplicar',
  clear: 'Limpiar',
  none: 'Ninguno',

  // Roster
  activeWarband: 'Banda Activa',
  newWarband: 'Nueva Banda',
  cloudSync: 'Nube',
  exportJson: 'Exportar JSON',
  exportPdf: 'Exportar PDF',
  shareText: 'Compartir por Texto',
  importJson: 'Importar JSON',
  deleteWarband: 'Eliminar banda',
  silverStash: 'Plata (Alijo)',
  warbandRating: 'Valoración de Banda',
  fightersCount: 'Combatientes',
  battlesCount: 'Batallas',
  stashBtn: 'Alijo ({items} obj. · {leeches} Sanguijuelas)',
  warbandValid: 'Banda válida (Black Death City v1.21)',
  warbandErrors: 'Requisitos de banda no cumplidos:',
  warbandWarnings: 'Avisos de banda:',
  fightersHeading: 'Combatientes ({count})',
  recruit: 'Reclutar',
  edit: 'Editar',
  levelUpPending: '¡Subida de nivel! ({count} pendiente)',
  rankLabel: 'Rango {rank} ({xp} EXP)',
  weaponsLabel: 'Armas',
  skillsLabel: 'Habilidades',
  signatureLabel: 'Predilecto',
  spellsUnit: 'hechizo(s)',
  armourLabel: 'Armadura',
  itemsLabel: 'Objetos',
  injuriesLabel: 'Lesiones',
  keywordsLabel: 'Palabras clave',
  warbandDetails: 'Detalles de la Banda',
  warbandName: 'Nombre de la Banda',
  factionLabel: 'Facción',
  originLabel: 'Origen',
  strongholdLabel: 'Bastión',
  strongholdUpgrades: 'Mejoras de Bastión',
  campaignNotes: 'Notas de Campaña',
  campaignNotesPlaceholder: 'Anota eventos de campaña, rivales, recompensas y recordatorios...',
  stashTitle: 'Alijo de la Banda',
  stashItems: 'Objetos y Armas en el Alijo',
  stashEmpty: 'Tu alijo está vacío.',
  leechesLabel: 'Frascos de sanguijuelas de canal',
  tonicsLabel: 'Tónicos curativos',
  equipFromStash: 'Equipar',
  sellFor: 'Vender ({silver}p)',
  recruitFighterTitle: 'Reclutar Combatiente',
  costSilver: '{cost}p',
  createWarbandTitle: 'Crear Nueva Banda',
  createWarbandBtn: 'Crear Banda',
  deleteWarbandConfirm: '¿Eliminar «{name}»? Esta acción no se puede deshacer.',
  noWarbandSelected: 'Ninguna banda seleccionada. Crea una nueva banda para empezar.',
  importSuccess: 'Banda(s) importada(s) correctamente.',
  importError: 'Error al importar JSON. Comprueba el formato del archivo.',
  specialRules: 'Reglas especiales',
  noFightersYet: 'Aún no hay combatientes reclutados. Pulsa Reclutar para añadir combatientes.',
  statMv: 'Mov.',
  statBl: 'Filo',
  statBw: 'Arco',
  statAr: 'Arm.',
  statIn: 'Ini.',
  statWp: 'Vol.',
  statLf: 'Vid.',

  // Fighter Editor Modal
  editFighterTitle: 'Editar Combatiente',
  fighterNameLabel: 'Nombre del Combatiente',
  roleLabel: 'Rol',
  costLabel: 'Coste (p)',
  xpLabel: 'EXP',
  rankShort: 'Rango',
  advancementsPending: 'Avances pendientes',
  rollAdvancement: 'Tirar Avance (2D6)',
  characteristicsTab: 'Atributos e Info',
  wargearTab: 'Equipo',
  skillsSpellsTab: 'Habilidades y Hechizos',
  injuriesTab: 'Lesiones',
  notesTab: 'Notas',
  availableWeapons: 'Armas disponibles',
  equippedWeapons: 'Armas equipadas',
  availableArmour: 'Armaduras disponibles',
  equippedArmour: 'Armadura equipada',
  availableItems: 'Objetos disponibles',
  equippedItems: 'Objetos equipados',
  availableSkills: 'Habilidades disponibles',
  learnedSkills: 'Habilidades aprendidas',
  availableSpells: 'Hechizos disponibles',
  knownSpells: 'Hechizos conocidos',
  rollSkill: 'Tirar Habilidad',
  rollSpell: 'Tirar Hechizo',
  addInjury: 'Añadir Lesión',
  fighterNotesPlaceholder: 'Notas personales, rivalidades, bajas...',
  moveToStash: 'Al Alijo',
  dropItem: 'Soltar',
  buyFor: 'Comprar ({cost}p)',
  freeAdd: 'Añadir (Gratis)',
  baseStats: 'Perfil base',
  currentStats: 'Perfil actual',
  saveChanges: 'Guardar cambios',
  maxAdvancements: 'Máximo de avances alcanzado o ninguno pendiente.',
  statIncrease: '+1 {stat}',

  // Battle View
  battleSetupTitle: 'Preparación de Batalla',
  selectScenario: 'Elegir Escenario',
  rollScenario: 'Tirar Escenario (D6+2)',
  scenarioTwist: 'Giro del Escenario',
  rollTwist: 'Tirar Giro (D6)',
  noTwist: 'Sin Giro',
  battleGroupsTitle: 'Grupos de Batalla y Reservas',
  battleGroupsHint: 'Asigna tus guerreros a Grupos de Batalla o Reservas según indique el escenario y el giro.',
  battleGroupLabel: 'Grupo de Batalla {n}',
  reservesLabel: 'Reservas',
  unassignedLabel: 'Sin asignar',
  addGroup: '+ Añadir Grupo',
  autoDistribute: 'Reparto auto.',
  startBattleBtn: 'Iniciar Batalla',
  roundLabel: 'Ronda {n}',
  phasePriority: 'Prioridad',
  phaseStart: 'Inicio de Ronda',
  phaseActivation: 'Activación de Combatientes',
  phaseEnd: 'Fin de Ronda',
  nextPhase: 'Siguiente Fase',
  nextRound: 'Siguiente Ronda',
  rollPriority: 'Tirar Prioridad',
  myPriority: 'Tu tirada',
  oppPriority: 'Rival',
  iHavePriority: 'Tienes la Prioridad',
  oppHasPriority: 'El rival tiene la Prioridad',
  fleeTestTitle: 'Chequeo de Huida',
  fleeThreshold: 'Abatidos/Huidos: {down} / {total} (Umbral: {threshold})',
  rollFleeTest: 'Chequeo de Huida (d6)',
  fleePassed: '¡Chequeo de Huida superado! La banda resiste.',
  fleeFailed: '¡Chequeo de Huida fallido! La banda huye de la ciudad.',
  surgeActivations: 'Impulso',
  bonusActions: 'Acciones Adicionales',
  enemyDownBtn: '+1 Enemigo Abatido',
  enemiesDownCount: 'Enemigos abatidos: {count}',
  endBattleBtn: 'Fin de Batalla y Secuencia Posterior',
  battleResultVictory: 'Victoria',
  battleResultDefeat: 'Derrota',
  battleResultDraw: 'Empate',
  statusReady: 'Listo',
  statusActivated: 'Activado',
  statusBloodied: 'Malherido',
  statusDown: 'Abatido',
  statusFled: 'Huido',
  statusHidden: 'Oculto',
  statusPoisoned: 'Envenenado',
  statusTreasure: 'Tesoro',
  statusDelayed: 'Retrasado',
  toggleActivated: 'Activado',
  toggleHidden: 'Oculto',
  togglePoisoned: 'Envenenado',
  toggleTreasure: 'Tesoro',
  takeDownBtn: 'Abatir',
  recoverBtn: 'Recuperar',
  arriveFromReserves: 'Llegada',
  rollArrival: 'Tirar Llegada',
  castSpell: 'Lanzar',
  drawPower: 'Canalizar Poder',
  miscastTable: 'Tabla de Disfunción Mágica',
  misfireTable: 'Tabla de Encasquillamiento',
  attackBtn: 'Atacar',
  lifePoints: 'Vida: {cur}/{max}',
  battleLogTitle: 'Registro de Batalla',
  undoBtn: 'Deshacer',
  resetBattleBtn: 'Abortar Batalla',
  abortBattleConfirm: '¿Abortar esta batalla y volver a la preparación sin ejecutar la secuencia posterior?',
  noActiveBattle: 'No hay ninguna batalla en curso.',
  allFightersGroup: 'Todos los Guerreros',
  groupFilter: 'Grupo',

  // Campaign & Aftermath View
  aftermathTitle: 'Secuencia Posterior a la Batalla',
  campaignOverview: 'Campaña y Posesiones',
  startAftermathBtn: 'Iniciar Secuencia Posterior',
  resumeAftermath: 'Continuar Secuencia (Paso {step}/7)',
  abandonAftermath: 'Cancelar Secuencia',
  abandonAftermathConfirm: '¿Descartar el progreso de esta secuencia posterior y reiniciar al paso 1?',
  step1Title: '1. Reclamar posesiones y mejorar el bastión',
  step2Title: '2. Determinar lesiones',
  step3Title: '3. Ganar experiencia y avances',
  step4Title: '4. Explorar la Ciudad',
  step5Title: '5. Recaudar ingresos',
  step6Title: '6. Tiempo entre batallas',
  nextStep: 'Siguiente Paso',
  prevStep: 'Paso Anterior',
  finishAftermath: 'Finalizar y Guardar',
  battleOutcomeLabel: 'Resultado de la Batalla',
  winOutcome: 'Victoria',
  lossOutcome: 'Derrota',
  drawOutcome: 'Empate',
  enemiesTakenDownLabel: 'Enemigos Abatidos',
  treasuresSecuredLabel: 'Tesoros Asegurados',
  rollAllInjuries: 'Tirar Lesiones de Combatientes Abatidos',
  injuryRolled: 'Lesión: {name}',
  noTakenDownFighters: 'Ningún combatiente fue abatido en esta batalla.',
  awardXpBtn: 'Otorgar EXP de Batalla',
  xpAwardedMsg: 'EXP de batalla otorgada a los guerreros supervivientes.',
  rollExploration: 'Tirar Exploración (2D6)',
  explorationDiceLabel: 'Dados de Exploración',
  collectHoldings: 'Recaudar Ingresos de Posesiones',
  addHolding: 'Añadir Posesión',
  noHoldingsYet: 'Aún no tienes ninguna posesión.',
  recuperateAllBtn: 'Recuperar Lesiones',
  recuperateResult: 'Recuperación completada: {msg}',
  noRecoverableInjuries: 'No hay lesiones recuperables (o ya se recuperaron en esta secuencia).',
  useLeechBtn: 'Usar Frasco de Sanguijuelas (Curar Putrefacción)',
  useTonicBtn: 'Usar Tónico Curativo',
  underdogBonusesTitle: 'Bonificaciones por Desventaja',
  curiositiesRelicsTitle: 'Curiosidades y Reliquias',
  raritySearchTitle: 'Búsqueda de Objetos Raros / Reliquias',

  // Reference View
  referenceTitle: 'Referencia de Reglas (v1.21)',
  searchRulesPlaceholder: 'Buscar reglas, rasgos, heridas, escenarios...',
  tabCore: 'Reglas Básicas y Batalla',
  tabTraits: 'Rasgos de Armas',
  tabInjuries: 'Heridas y Avances',
  tabExploration: 'Exploración',
  tabHoldings: 'Posesiones',
  tabScenarios: 'Escenarios',
  tabCampaign: 'Campaña y Desventaja',
  tabTables: 'Disfunción y Encasq.',

  // Dice Tray & Prompt
  diceTrayTitle: 'Bandeja de Dados',
  rollD6: 'Tirar D6',
  roll2D6: 'Tirar 2D6',
  rollD3: 'Tirar D3',
  rollD10: 'Tirar D10',
  clearHistory: 'Limpiar Historial',
  dicePromptTitle: 'Tirada de Dados',
  rollNow: 'Tirar Dados',
  manualEntry: 'Introducir Resultado',
  targetNumber: 'Objetivo',

  // Cloud Sync
  cloudSyncTitle: 'Sincronización en la Nube (Google Drive y Dropbox)',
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

export function localizeText(text: string, lang: Language): string {
  if (lang === 'en' || !text) return text;
  if (ES_NAMES[text]) return ES_NAMES[text];
  // Handle "0-1 Name" or "0-3 Name"
  const prefixMatch = text.match(/^(\d+-\d+\s+)(.+)$/);
  if (prefixMatch && ES_NAMES[prefixMatch[2]]) {
    return `${prefixMatch[1]}${ES_NAMES[prefixMatch[2]]}`;
  }
  // Handle "Name [Action]"
  const actionMatch = text.match(/^(.+?)\s*\[Action\]$/);
  if (actionMatch) {
    const base = ES_NAMES[actionMatch[1]] || actionMatch[1];
    return `${base} [Acción]`;
  }
  // Handle "Name (Relic)"
  const relicMatch = text.match(/^(.+?)\s*\(Relic\)$/);
  if (relicMatch) {
    const base = ES_NAMES[relicMatch[1]] || relicMatch[1];
    return `${base} (Reliquia)`;
  }
  return text;
}

export function localizeTrait(trait: string, lang: Language): string {
  if (lang === 'en' || !trait) return trait;
  if (ES_NAMES[trait]) return ES_NAMES[trait];
  // Handle parameterized traits like "Blast (3")", "Brace (1)", "Rare (12+)", "Misfire (1-2)"
  const paramMatch = trait.match(/^([^(]+?)\s*(\(.+\))$/);
  if (paramMatch) {
    const base = paramMatch[1].trim();
    const mapped = ES_NAMES[base] || base;
    return `${mapped} ${paramMatch[2]}`;
  }
  return trait;
}

interface I18nContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  loc: (text: string) => string;
  locTrait: (trait: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => en[k],
  loc: (text) => text,
  locTrait: (trait) => trait,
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
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    } catch {}
  }, [lang]);

  const setLang = (l: Language) => setLangState(l);

  const t = (key: TranslationKey, params?: Record<string, string | number>) => {
    let str = dictionaries[lang][key] ?? en[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return str;
  };

  const loc = (text: string) => localizeText(text, lang);
  const locTrait = (trait: string) => localizeTrait(trait, lang);

  return (
    <I18nContext.Provider value={{ lang, setLang, t, loc, locTrait }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);
