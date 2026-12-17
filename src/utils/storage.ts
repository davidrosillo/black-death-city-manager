import type { Warband } from '../types/game';
import { createStarterFighter, uid } from './rulesEngine';

const STORAGE_KEY = 'bdc_v111_warbands_state_v1';

export interface AppStorageState {
  warbands: Warband[];
  activeWarbandId: string | null;
  deletedWarbands?: Record<string, string>; // id -> ISO deletedAt tombstone
}

export function createDemoWarband(): Warband {
  const leader = createStarterFighter('guild_captain');
  leader.customName = 'Albrecht von Krähen';
  leader.meleeIds = ['sword'];
  leader.rangedId = 'blackpowder_pistol';
  leader.armourId = 'cuirass';
  leader.itemIds = ['shield'];
  leader.skillIds = ['gm_rallying_cry', 'gm_explorers_instincts'];

  const champ = createStarterFighter('guild_wizard');
  champ.customName = 'Nikolaus Falkenstein';
  champ.meleeIds = ['arcane_staff'];
  champ.armourId = 'warded_robes';
  champ.itemIds = ['grimoire'];
  champ.signatureSpellIds = ['sm_arcane_missile'];

  const merc1 = createStarterFighter('guild_mercenary');
  merc1.customName = 'Dietrich Hartmann';
  merc1.meleeIds = ['halberd'];
  merc1.armourId = 'cuirass';

  const merc2 = createStarterFighter('guild_mercenary');
  merc2.customName = 'Elsbeth Crowhurst';
  merc2.meleeIds = ['dagger'];
  merc2.rangedId = 'crossbow';

  const merc3 = createStarterFighter('guild_mercenary');
  merc3.customName = 'Kaspar Sootwell';
  merc3.meleeIds = ['axe'];
  merc3.itemIds = ['shield'];

  const rec1 = createStarterFighter('guild_recruit');
  rec1.customName = 'Hans Kessel';
  rec1.meleeIds = ['sword'];
  rec1.itemIds = ['shield'];

  const rec2 = createStarterFighter('guild_recruit');
  rec2.customName = 'Liesel Amman';
  rec2.meleeIds = ['dagger'];
  rec2.rangedId = 'shortbow';

  const dog = createStarterFighter('hunting_dog');
  dog.customName = 'Grim Hound';

  const fighters = [leader, champ, merc1, merc2, merc3, rec1, rec2, dog];
  // Calculate spent: 140+46 + 120+35 + 50+54 + 50+30 + 50+26 + 30+28 + 30+26 + 30 = 765s -> 235s left
  return {
    id: uid('wb'),
    name: 'The Grey Lanterns (Demo)',
    factionId: 'guild',
    originId: 'swords_for_hire',
    strongholdId: 'guild_barracks',
    strongholdUpgradeIds: [],
    battlesFought: 0,
    silver: 235,
    jarsOfLeeches: 1,
    stash: [],
    holdings: [],
    fighters,
    activeBattle: null,
    campaignLog: [],
    tallies: {
      holyRelicsUndeadDemonKills: 0,
      scryScrollsTally: 0,
      vintageWineBottles: 0,
    },
    notes: 'Sample warband ready to play or edit.',
    updatedAt: new Date().toISOString(),
  };
}

export function loadAppState(): AppStorageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStorageState;
      if (parsed && Array.isArray(parsed.warbands) && parsed.warbands.length > 0) {
        parsed.warbands = parsed.warbands.map((wb) => ({
          ...wb,
          fighters: wb.fighters.map((f) => ({
            ...f,
            pendingAdvances: f.pendingAdvances ?? 0,
          })),
        }));
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const demo = createDemoWarband();
  return { warbands: [demo], activeWarbandId: demo.id };
}

export function saveAppState(state: AppStorageState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}
