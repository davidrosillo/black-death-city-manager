export type FactionId = 'guild' | 'verminkin' | 'death_covens' | 'cloister' | 'nachtwraiths';

export type FighterRole = 'Leader' | 'Champion' | 'Henchman' | 'Brute' | 'Beast';

export type WeaponTraitId =
  | 'Arcane'
  | 'Blast'
  | 'Bludgeon'
  | 'Brace'
  | 'Flame'
  | 'Guard'
  | 'Heavy'
  | 'Misfire'
  | 'Natural Weapon'
  | 'Off-hand'
  | 'One-use'
  | 'Poison'
  | 'Polearm'
  | 'Rare'
  | 'Reload'
  | 'Scare'
  | 'Sweep'
  | 'Two-handed'
  | 'Unwieldy'
  | 'Volley'
  | 'Wrap';

export interface WeaponProfile {
  id: string;
  name: string;
  category: 'melee' | 'ranged';
  range?: string;
  attacks: string;
  rend: string;
  damage: string;
  critDamage: string;
  traits: WeaponTraitId[];
  rareLimit?: number;
  cost: number | null;
  cannotBePurchased?: boolean;
  notes?: string;
}

export interface ArmourProfile {
  id: string;
  name: string;
  armourValue: number; // e.g., 5 means 5+
  cost: number;
  rules: string;
  moveModifier?: number;
  restrictsTwoHandedRanged?: boolean;
  wardAgainstSpells?: string;
}

export interface ItemProfile {
  id: string;
  name: string;
  cost: number | null;
  costFormula?: string;
  isHeldItem: boolean;
  rareLimit?: number;
  rules: string;
  armourBonus?: number;
  isConsumable?: boolean;
  isRelic?: boolean;
  isCuriosity?: boolean;
  isStashItem?: boolean;
  requiresWeaponId?: string;
  grantedWeapon?: Omit<WeaponProfile, 'id' | 'cost'>;
  extraMeleeAttack?: {
    name: string;
    rend: string;
    damage: string;
    critDamage: string;
    traits: WeaponTraitId[];
  };
  onlyKeywords?: string[];
}

export interface Spell {
  id: string;
  roll: number;
  loreId: string;
  name: string;
  keyword: string;
  castingValue: number;
  criticalCastValue: number;
  description: string;
  criticalDescription: string;
  attackStats?: { rend: string; damage: string };
}

export interface SpellLore {
  id: string;
  factionId: FactionId;
  name: string;
  spells: Spell[];
}

export interface Skill {
  id: string;
  name: string;
  tableId: string;
  tableName: string;
  factionId: FactionId | 'veteran';
  eligibilityText: string;
  leadersAndChampionsOnly?: boolean;
  requiredKeywords?: string[];
  description: string;
}

export interface FighterStats {
  move: string; // e.g. '5"' or '2d6"'
  blade: number | null; // e.g. 3 means 3+, null means '-'
  bow: number | null;
  armour: number | null; // base armour value before gear, e.g. 6 means 6+
  initiative: number;
  willpower: number;
  life: number;
}

export interface FighterMutation {
  id: string;
  name: string;
  cost: number;
  description: string;
  addKeyword?: string;
  overrideMove?: string;
  overrideLife?: number;
}

export interface FighterTemplate {
  id: string;
  factionId: FactionId;
  name: string;
  role: FighterRole;
  limit: number | null; // e.g. 1 for 0-1, 3 for 0-3, null for unlimited
  cost: number;
  keywords: string[];
  stats: FighterStats;
  wargearLists: string[]; // e.g. ['Main List', 'Champion List']
  cannotEquipOtherWargear?: boolean;
  includedWargearIds?: string[]; // free included gear (e.g. Noble's Rapier, Full-Plate, Demonic Rot Blade)
  naturalWeapons?: WeaponProfile[];
  startingExperience: string;
  startingSkillPicks: number;
  spellLoreIds: string[];
  signatureSpellPicks: number;
  preparesRandomSpellsPerLore: number;
  specialRules: { name: string; description: string }[];
  quote?: string;
  mutations?: FighterMutation[];
  transformsToForm?: {
    name: string;
    keywords: string[];
    stats: FighterStats;
    naturalWeapons: WeaponProfile[];
    specialRules: { name: string; description: string }[];
  };
}

export interface Origin {
  id: string;
  factionId: FactionId;
  name: string;
  description: string;
  requiredLeaderId: string;
  strongholdId: string;
  specialRuleText?: string;
  overridesFighterLimits?: Record<string, number | null>;
}

export interface Stronghold {
  id: string;
  factionId: FactionId;
  name: string;
  description: string;
  specialRules: { name: string; description: string }[];
}

export interface StrongholdUpgrade {
  id: string;
  factionId: FactionId;
  name: string;
  description: string;
  ruleTitle: string;
  ruleDescription: string;
  grantsExtraFighterLimit?: Record<string, number>;
  skeletonCostReduction?: number;
}

export interface FactionArmouryLists {
  factionId: FactionId;
  lists: Record<
    string,
    {
      melee: string[];
      ranged: string[];
      armour: string[];
      items: string[];
    }
  >;
}

export interface FactionInfo {
  id: FactionId;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
}

export interface ScenarioTwist {
  roll: string;
  name: string;
  description: string;
}

export interface Scenario {
  id: string;
  number: string;
  rollHint: string;
  name: string;
  description: string;
  battleGroups: number;
  reinforcementsRound: string;
  victoryTitle: string;
  victoryRules: string[];
  bonusExperience: string;
  specialRules?: string[];
  twistDie: 'd6' | 'd3';
  twists: ScenarioTwist[];
}

export interface HoldingTemplate {
  id: string;
  roll: string;
  name: string;
  description: string;
  incomeFormula: string;
  isRansack: boolean;
  specialRule?: { name: string; description: string };
}

export interface InjuryTemplate {
  id: string;
  roll: string;
  name: string;
  isInjuryFlag: boolean; // rolls temporary vs permanent
  description: string;
  statMod?: Partial<{
    halveLife: boolean;
    bowPenalty: number;
    bladePenalty: number;
    halveMove: boolean;
    halveInitiative: boolean;
    halveWillpower: boolean;
    blackRot: number;
    killed: boolean;
    bonusExp: number;
  }>;
}

export interface OwnedInjury {
  instanceId: string;
  injuryId: string;
  name: string;
  permanent: boolean;
  receivedInBattleId?: string;
  description: string;
}

export interface StatAdvances {
  move: number;
  blade: number; // positive means improved (6+ -> 5+)
  bow: number;
  initiative: number;
  willpower: number;
  life: number;
}

export interface OwnedFighter {
  instanceId: string;
  templateId: string;
  customName: string;
  portrait?: string; // compressed Data URL cropped from miniature photo
  costOverride?: number; // e.g. 0 if recruited free from Stronghold/Explore, or discounted Skeleton
  assumingCommand?: boolean;
  mutationId?: string;
  meleeIds: string[]; // max 2 (including Held Items)
  rangedId: string | null;
  armourId: string | null;
  itemIds: string[]; // max 2 (non-held items)
  relicWeaponIds: string[]; // equipped relic weapons (if any)
  skillIds: string[];
  signatureSpellIds: string[];
  experience: number;
  pendingAdvances: number;
  advances: StatAdvances;
  injuries: OwnedInjury[];
  blackRot: number; // 0 to 4 (4 = killed)
  missesNextBattles: number;
  notes: string;
}

export interface StashGearEntry {
  instanceId: string;
  kind: 'melee' | 'ranged' | 'armour' | 'item' | 'relic' | 'curiosity';
  refId: string;
  customName?: string;
  customCost?: number;
  notes?: string;
  bulletsRemaining?: number;
}

export interface OwnedHolding {
  instanceId: string;
  holdingId: string;
  wardsRemaining?: number; // Wizard's Tower (starts at 3)
  workersHired?: boolean; // Silver Mine
  notes?: string;
}

export type RoundStep =
  | 'priority'
  | 'start_of_round'
  | 'activations'
  | 'end_of_round'
  | 'flee_test';

export interface FighterBattleState {
  fighterId: string;
  currentLife: number;
  activatedThisRound: boolean;
  surgeActivatedThisRound: boolean;
  hidden: boolean;
  poisoned: boolean;
  drawnPower: boolean;
  drainedMagic: boolean;
  holdingTreasure: boolean;
  escapedWithTreasure: boolean;
  takenDown: boolean;
  entwined: boolean;
  disorientated: boolean;
  weaponNeedsReload: boolean;
  weaponClogged: boolean;
  oneUseSpentIds: string[];
  preparedSpellIds: string[];
  engineeringPoints: number;
  witchfireTokens: number;
  transformed: boolean; // Lycanfell Beast
  enemiesTakenDown: number;
  battleGroup: number;
  inReserve?: boolean;
  delayed?: boolean;
}

export type BattleActionSnapshot = Omit<ActiveBattleState, 'actionHistory' | 'roundHistory'>;

export interface ActiveBattleState {
  id: string;
  startedAt: string;
  scenarioId: string;
  twistIndex: number | null;
  totalBattleGroups?: number;
  round: number;
  roundStep: RoundStep;
  priorityHolder: 'us' | 'opponent' | null;
  opponentName: string;
  opponentRating: number;
  underdog: 'us' | 'opponent' | 'tie';
  underdogBonusNotes: string[];
  myVictoryMarks: number;
  opponentVictoryMarks: number;
  firstBloodAwarded: boolean;
  scenarioBonusXpByFighter?: Record<string, number>;
  fighterStates: Record<string, FighterBattleState>;
  summonedFighters: {
    id: string;
    name: string;
    maxLife: number;
    currentLife: number;
    activatedThisRound: boolean;
    fuseLength?: number; // Bomb Rat
    notes: string;
  }[];
  battleLog: string[];
  roundHistory?: {
    round: number;
    roundStep: RoundStep;
    priorityHolder: 'us' | 'opponent' | null;
    fighterStates: Record<string, FighterBattleState>;
    summonedFighters: ActiveBattleState['summonedFighters'];
  }[];
  actionHistory?: BattleActionSnapshot[];
}

export interface FinishedBattlePayload {
  result: 'win' | 'loss' | 'draw';
  scenarioId: string;
  scenarioName: string;
  opponentName: string;
  opponentRating: number;
  myMarks: number;
  opponentMarks: number;
  takenDownFighterIds: string[];
  enemiesTakenDownByFighter: Record<string, number>;
  scenarioBonusXpByFighter: Record<string, number>;
  treasuresClaimed: number;
  underdogSilverBounty: boolean;
  wonExplorationReroll: boolean;
}

export interface ActiveAftermathState {
  payload: FinishedBattlePayload;
  step: number;
  result: 'win' | 'loss' | 'draw';
  takenDownIds: string[];
  killsMap: Record<string, number>;
  treasures: number;
  prizeHoldingId: string | null;
  injuryResolvedIds: string[];
  injurySnapshots: Record<string, OwnedFighter>;
  injuryLog: string[];
  newInjuryInstanceIds?: string[];
  recuperatedDone?: boolean;
  xpAwarded: boolean;
  xpPreSnapshot?: Record<string, { experience: number; pendingAdvances: number }>;
  xpLog: string[];
  manualXpRolls: Record<string, { surv: number; loss: number; fast: number }>;
  explorePartyIds: string[];
  exploreLog: string[];
  scoutingDone: boolean;
  incomeDone: boolean;
  incomePreSnapshot?: {
    silver: number;
    jarsOfLeeches: number;
    holdings: OwnedHolding[];
    stash: StashGearEntry[];
  };
  incomeLog: string[];
  downtimeLog: string[];
  manualIncomeSilver: number;
}

export interface BattleRecord {
  id: string;
  date: string;
  opponentName: string;
  opponentRating?: number;
  scenarioName: string;
  result: 'win' | 'loss' | 'draw';
  myMarks: number;
  opponentMarks: number;
  silverEarned: number;
  notes: string;
}

export interface Warband {
  id: string;
  name: string;
  factionId: FactionId;
  originId: string;
  strongholdId: string;
  strongholdUpgradeIds: string[];
  battlesFought: number;
  silver: number; // Stash silver
  jarsOfLeeches: number;
  stash: StashGearEntry[];
  holdings: OwnedHolding[];
  fighters: OwnedFighter[];
  activeBattle: ActiveBattleState | null;
  activeAftermath?: ActiveAftermathState | null;
  campaignLog: BattleRecord[];
  tallies: {
    holyRelicsUndeadDemonKills: number;
    scryScrollsTally: number;
    vintageWineBottles: number;
  };
  notes: string;
  updatedAt: string;
}
