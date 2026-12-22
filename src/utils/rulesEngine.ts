import {
  BEAST_NAME_TABLES,
  FACTION_NAME_TABLES,
  FIGHTER_TEMPLATES,
  ORIGINS,
  ORIGIN_WARBAND_NAME_TABLES,
  STRONGHOLD_UPGRADES,
  WARBAND_NAME_TABLES,
} from '../data/factions';
import { RANK_THRESHOLDS } from '../data/campaignAndScenarios';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import {
  ARMOURS,
  FACTION_ARMOURY_LISTS,
  ITEMS,
  MELEE_WEAPONS,
  RANGED_WEAPONS,
} from '../data/wargear';
import type {
  FactionId,
  FighterStats,
  FighterTemplate,
  OwnedFighter,
  Skill,
  Warband,
  WeaponProfile,
} from '../types/game';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function rollD6(): number {
  return rollDie(6);
}

export function rollD3(): number {
  return Math.ceil(rollD6() / 2);
}

export function rollD66(): number {
  return rollD6() * 10 + rollD6();
}

export function rollDirection(): { clock: number; arrow: string; degrees: number } {
  const clock = rollDie(12);
  const arrows = ['⬆️', '↗️', '↗️', '➡️', '↘️', '↘️', '⬇️', '↙️', '↙️', '⬅️', '↖️', '↖️'];
  const idx = clock % 12;
  return { clock, arrow: arrows[idx], degrees: idx * 30 };
}

export function rollExpr(expr: string): { total: number; dice: number[]; detail: string } {
  const clean = expr.trim().toLowerCase().replace(/\s+/g, '');
  if (/^\d+$/.test(clean)) {
    const val = parseInt(clean, 10);
    return { total: val, dice: [], detail: `${val}` };
  }
  const match = clean.match(/^(\d*)d(3|6)(?:x(\d+))?(?:\+(\d+))?$/);
  if (!match) {
    // handle e.g. 60+d6 or 20+d6 or 3+d3
    const addMatch = clean.match(/^(\d+)\+(\d*)d(3|6)$/);
    if (addMatch) {
      const base = parseInt(addMatch[1], 10);
      const count = addMatch[2] ? parseInt(addMatch[2], 10) : 1;
      const sides = parseInt(addMatch[3], 10);
      const dice = Array.from({ length: count }, () => (sides === 3 ? rollD3() : rollD6()));
      const sum = dice.reduce((a, b) => a + b, 0);
      return {
        total: base + sum,
        dice,
        detail: `${base} + [${dice.join('+')}] = ${base + sum}`,
      };
    }
    return { total: 0, dice: [], detail: expr };
  }

  const count = match[1] ? parseInt(match[1], 10) : 1;
  const sides = parseInt(match[2], 10);
  const mult = match[3] ? parseInt(match[3], 10) : 1;
  const add = match[4] ? parseInt(match[4], 10) : 0;

  const dice = Array.from({ length: count }, () => (sides === 3 ? rollD3() : rollD6()));
  const sum = dice.reduce((a, b) => a + b, 0);
  const total = sum * mult + add;
  const parts = [`[${dice.join('+')}]`];
  if (mult > 1) parts.push(`×${mult}`);
  if (add > 0) parts.push(`+${add}`);
  return { total, dice, detail: `${parts.join('')} = ${total}` };
}

export function getTemplate(templateId: string): FighterTemplate | undefined {
  return FIGHTER_TEMPLATES.find((f) => f.id === templateId);
}

export function getOrigin(originId: string) {
  return ORIGINS.find((o) => o.id === originId);
}

export function getFighterRank(exp: number): number {
  for (const row of RANK_THRESHOLDS) {
    if (exp >= row.min && exp <= row.max) return row.rank;
  }
  return 20;
}

export function getStrongholdLevel(battlesFought: number): {
  level: 1 | 2 | 3;
  incomeExpr: string;
  maxUpgrades: number;
} {
  if (battlesFought >= 8) {
    return { level: 3, incomeExpr: '5d6x5', maxUpgrades: 2 };
  }
  if (battlesFought >= 3) {
    return { level: 2, incomeExpr: '4d6x5', maxUpgrades: 1 };
  }
  return { level: 1, incomeExpr: '3d6x5', maxUpgrades: 0 };
}

export function generateFighterName(factionId: FactionId, templateId?: string): string {
  if (templateId && BEAST_NAME_TABLES[templateId]) {
    const beastList = BEAST_NAME_TABLES[templateId];
    return beastList[Math.floor(Math.random() * beastList.length)];
  }
  if (factionId === 'guild') {
    const t = FACTION_NAME_TABLES.guild;
    const first = t.firstNames[Math.floor(Math.random() * t.firstNames.length)];
    const last = t.surnames[Math.floor(Math.random() * t.surnames.length)];
    return `${first} ${last}`;
  }
  if (factionId === 'verminkin') {
    const list = FACTION_NAME_TABLES.verminkin;
    return list[Math.floor(Math.random() * list.length)];
  }
  if (factionId === 'death_covens') {
    const list = FACTION_NAME_TABLES.death_covens;
    return list[Math.floor(Math.random() * list.length)];
  }
  if (factionId === 'nachtwraiths') {
    const t = FACTION_NAME_TABLES.nachtwraiths;
    const first = t.firstNames[Math.floor(Math.random() * t.firstNames.length)];
    const ep = t.epithets[Math.floor(Math.random() * t.epithets.length)];
    return `${first} ${ep}`;
  }
  const t = FACTION_NAME_TABLES.cloister;
  const first = t.names[Math.floor(Math.random() * t.names.length)];
  const ep = t.epithets[Math.floor(Math.random() * t.epithets.length)];
  return `${first}, ${ep}`;
}

export function generateWarbandName(factionId: FactionId, originId?: string): string {
  const table =
    (originId && ORIGIN_WARBAND_NAME_TABLES[originId]) ||
    WARBAND_NAME_TABLES[factionId] ||
    WARBAND_NAME_TABLES.guild;
  const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
  const adj = pick(table.adjectives);
  const theme = pick(table.themes);
  const group = pick(table.groups);
  const pattern = Math.floor(Math.random() * 3);
  if (pattern === 0) return `The ${adj} ${theme} ${group}`;
  if (pattern === 1) return `${group} of the ${adj} ${theme}`;
  return `The ${adj} ${group}`;
}

export function getEffectiveFighterKeywords(fighter: OwnedFighter): string[] {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return [];
  const kws = [...tpl.keywords];
  if (fighter.assumingCommand) {
    const idx = kws.indexOf('Champion');
    if (idx !== -1) kws[idx] = 'Leader';
    else if (!kws.includes('Leader')) kws.unshift('Leader');
  }
  if (fighter.mutationId && tpl.mutations) {
    const mut = tpl.mutations.find((m) => m.id === fighter.mutationId);
    if (mut?.addKeyword && !kws.includes(mut.addKeyword)) {
      kws.push(mut.addKeyword);
    }
  }
  return kws;
}

export function getEffectiveStats(fighter: OwnedFighter): FighterStats {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) {
    return { move: '5"', blade: 4, bow: 4, armour: 6, initiative: 3, willpower: 3, life: 4 };
  }

  let moveInches = tpl.stats.move.endsWith('"') && !tpl.stats.move.includes('d')
    ? parseInt(tpl.stats.move, 10)
    : null;
  let moveStr = tpl.stats.move;
  let blade = tpl.stats.blade;
  let bow = tpl.stats.bow;
  let armour = tpl.stats.armour;
  let initiative = tpl.stats.initiative;
  let willpower = tpl.stats.willpower;
  let life = tpl.stats.life;

  // Mutation overrides
  if (fighter.mutationId && tpl.mutations) {
    const mut = tpl.mutations.find((m) => m.id === fighter.mutationId);
    if (mut?.overrideMove) {
      moveStr = mut.overrideMove;
      moveInches = parseInt(mut.overrideMove, 10);
    }
    if (mut?.overrideLife) {
      life = mut.overrideLife;
    }
  }

  // Advances
  if (moveInches !== null) moveInches += fighter.advances.move;
  if (blade !== null) blade = Math.max(2, blade - fighter.advances.blade);
  if (bow !== null) bow = Math.max(2, bow - fighter.advances.bow);
  initiative += fighter.advances.initiative;
  willpower += fighter.advances.willpower;
  life += fighter.advances.life;

  // Armour replacement
  if (fighter.armourId && ARMOURS[fighter.armourId]) {
    const arm = ARMOURS[fighter.armourId];
    armour = arm.armourValue;
    if (arm.moveModifier && moveInches !== null) {
      moveInches = Math.max(1, moveInches + arm.moveModifier);
    }
  }

  // Skill permanent stat overrides (e.g. Impervious to Steel: Armour 4+)
  if (fighter.skillIds.includes('nw_impervious_to_steel')) {
    armour = armour === null ? 4 : Math.min(armour, 4);
  }

  // Item modifiers (Shield, Shield of Thorns, Iron Ward, Deepwood Boots)
  for (const itemId of fighter.itemIds) {
    const item = ITEMS[itemId];
    if (!item) continue;
    if (item.armourBonus) {
      armour = armour === null ? Math.max(2, 7 - item.armourBonus) : Math.max(2, armour - item.armourBonus);
    }
    if (item.id === 'rel_deepwood_boots' && moveInches !== null) {
      moveInches += 1;
    }
  }

  // Injuries
  for (const inj of fighter.injuries) {
    switch (inj.injuryId) {
      case 'gut_wound':
        life = Math.ceil(life / 2);
        break;
      case 'blinded_in_one_eye':
        if (bow !== null) bow = Math.min(6, bow + 1);
        break;
      case 'fractured_arm':
        if (blade !== null) blade = Math.min(6, blade + 1);
        break;
      case 'broken_leg':
        if (moveInches !== null) moveInches = Math.ceil(moveInches / 2);
        break;
      case 'head_injury':
        initiative = Math.ceil(initiative / 2);
        break;
      case 'frayed_nerves':
        willpower = Math.ceil(willpower / 2);
        break;
    }
  }

  if (moveInches !== null) {
    moveStr = `${moveInches}"`;
  } else if (fighter.advances.move > 0 || fighter.itemIds.includes('rel_deepwood_boots')) {
    const bonus = fighter.advances.move + (fighter.itemIds.includes('rel_deepwood_boots') ? 1 : 0);
    moveStr = `${tpl.stats.move.replace('"', '')}+${bonus}"`;
  }

  return { move: moveStr, blade, bow, armour, initiative, willpower, life };
}

export function getFighterGearCost(fighter: OwnedFighter, warband?: Warband): number {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return 0;
  const included = new Set(tpl.includedWargearIds ?? []);
  let total = 0;

  for (const mId of fighter.meleeIds) {
    if (included.has(mId)) continue;
    const w = MELEE_WEAPONS[mId];
    if (w && w.cost) total += w.cost;
  }
  if (fighter.rangedId && !included.has(fighter.rangedId)) {
    const w = RANGED_WEAPONS[fighter.rangedId];
    if (w && w.cost) total += w.cost;
  }
  if (fighter.armourId && !included.has(fighter.armourId)) {
    const a = ARMOURS[fighter.armourId];
    if (a) total += a.cost;
  }
  for (const itemId of fighter.itemIds) {
    if (included.has(itemId)) continue;
    const item = ITEMS[itemId];
    // Curiosities are explicitly excluded from Warband Rating & Silver Cost of Wargear!
    if (item && !item.isCuriosity && item.cost) {
      total += item.cost;
    }
  }
  for (const rwId of fighter.relicWeaponIds) {
    const w = MELEE_WEAPONS[rwId] ?? RANGED_WEAPONS[rwId];
    if (w && w.cost) total += w.cost;
  }
  void warband;
  return total;
}

export function getFighterBaseCost(fighter: OwnedFighter, warband?: Warband): number {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return 0;
  let base = fighter.costOverride !== undefined ? fighter.costOverride : tpl.cost;
  void warband;
  if (fighter.mutationId && tpl.mutations) {
    const mut = tpl.mutations.find((m) => m.id === fighter.mutationId);
    if (mut) base += mut.cost;
  }
  return base;
}

export function getFighterTotalCost(fighter: OwnedFighter, warband?: Warband): number {
  return getFighterBaseCost(fighter, warband) + getFighterGearCost(fighter, warband);
}

export function calculateWarbandRating(warband: Warband): number {
  return warband.fighters.reduce((sum, f) => {
    return sum + getFighterTotalCost(f, warband) + f.experience;
  }, 0);
}

export function getEffectiveFighterLimit(templateId: string, warband: Warband): number | null {
  const tpl = getTemplate(templateId);
  if (!tpl) return null;
  let limit = tpl.limit;

  const origin = getOrigin(warband.originId);
  if (origin?.overridesFighterLimits && templateId in origin.overridesFighterLimits) {
    limit = origin.overridesFighterLimits[templateId];
  }

  for (const upgId of warband.strongholdUpgradeIds) {
    const upg = STRONGHOLD_UPGRADES.find((u) => u.id === upgId);
    if (upg?.grantsExtraFighterLimit && templateId in upg.grantsExtraFighterLimit) {
      const granted = upg.grantsExtraFighterLimit[templateId];
      if (limit === null || granted > limit) {
        limit = granted;
      }
    }
  }
  return limit;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
}

export function validateWarband(warband: Warband): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const origin = getOrigin(warband.originId);

  const leaders = warband.fighters.filter((f) => {
    const kws = getEffectiveFighterKeywords(f);
    return kws.includes('Leader');
  });
  const champions = warband.fighters.filter((f) => {
    const kws = getEffectiveFighterKeywords(f);
    return kws.includes('Champion') && !kws.includes('Leader');
  });
  const henchmen = warband.fighters.filter((f) => getTemplate(f.templateId)?.role === 'Henchman');
  const brutes = warband.fighters.filter((f) => getTemplate(f.templateId)?.role === 'Brute');
  const beasts = warband.fighters.filter((f) => {
    const t = getTemplate(f.templateId);
    if (t?.role !== 'Beast') return false;
    if (origin?.id === 'the_hunt_descends' && t.id === 'dire_wolf') return false;
    return true;
  });

  if (leaders.length !== 1) {
    issues.push({
      severity: 'error',
      message: `Must have exactly 1 Leader (currently ${leaders.length}).`,
    });
  } else if (warband.battlesFought === 0 && origin) {
    if (leaders[0].templateId !== origin.requiredLeaderId && !leaders[0].assumingCommand) {
      const req = getTemplate(origin.requiredLeaderId);
      issues.push({
        severity: 'warning',
        message: `${origin.name} origin requires ${req?.name ?? origin.requiredLeaderId} as initial Leader.`,
      });
    }
  }

  if (champions.length > 3) {
    issues.push({ severity: 'error', message: `Max 3 Champions (currently ${champions.length}).` });
  }
  if (henchmen.length < 5) {
    issues.push({
      severity: 'error',
      message: `Minimum 5 Henchmen required (currently ${henchmen.length}).`,
    });
  }
  if (brutes.length > 2) {
    issues.push({ severity: 'error', message: `Max 2 Brutes (currently ${brutes.length}).` });
  }
  if (beasts.length > 3) {
    issues.push({ severity: 'error', message: `Max 3 Beasts (currently ${beasts.length}).` });
  }
  if (warband.fighters.length > 15) {
    issues.push({
      severity: 'error',
      message: `Max 15 fighters in warband (currently ${warband.fighters.length}).`,
    });
  }

  // Per-template limits & duplicate skills
  const templateCounts: Record<string, number> = {};
  const skillOwners: Record<string, string[]> = {};
  const rareCounts: Record<string, { name: string; count: number; limit: number }> = {};

  let armourerPlateHenchmen = 0;

  for (const f of warband.fighters) {
    const tpl = getTemplate(f.templateId);
    if (!tpl) continue;
    templateCounts[f.templateId] = (templateCounts[f.templateId] ?? 0) + 1;

    // Skills uniqueness
    for (const skId of f.skillIds) {
      skillOwners[skId] = skillOwners[skId] ?? [];
      skillOwners[skId].push(f.customName || tpl.name);
    }

    // Carrying limits per fighter
    const heldItems = f.itemIds.filter((id) => ITEMS[id]?.isHeldItem);
    const nonHeldItems = f.itemIds.filter((id) => !ITEMS[id]?.isHeldItem);
    const meleeCount = f.meleeIds.length + heldItems.length;
    if (meleeCount > 2) {
      issues.push({
        severity: 'error',
        message: `${f.customName || tpl.name}: excede el límite de 2 armas cuerpo a cuerpo / Held Items (${meleeCount}/2).`,
      });
    }
    if (nonHeldItems.length > 2) {
      issues.push({
        severity: 'error',
        message: `${f.customName || tpl.name}: excede el límite de 2 Items (${nonHeldItems.length}/2).`,
      });
    }

    const twoHandedMelee = f.meleeIds.filter((id) => MELEE_WEAPONS[id]?.traits.includes('Two-handed'));
    if (twoHandedMelee.length > 1) {
      issues.push({
        severity: 'error',
        message: `${f.customName || tpl.name}: solo puede llevar 1 arma cuerpo a cuerpo a dos manos.`,
      });
    }
    if (twoHandedMelee.length > 0 && heldItems.length > 0) {
      const hasNonPolearm = twoHandedMelee.some((id) => !MELEE_WEAPONS[id]?.traits.includes('Polearm'));
      if (hasNonPolearm) {
        issues.push({
          severity: 'error',
          message: `${f.customName || tpl.name}: no puede combinar arma a dos manos (no Polearm) con un Held Item.`,
        });
      }
    }

    if (f.armourId === 'full_plate' && f.rangedId) {
      const rw = RANGED_WEAPONS[f.rangedId];
      if (rw?.traits.includes('Two-handed') && rw.id !== 'brace_of_pistols') {
        issues.push({
          severity: 'error',
          message: `${f.customName || tpl.name}: Full-Plate impide equipar armas a distancia a dos manos (salvo Brace of Pistols).`,
        });
      }
    }

    if (f.armourId === 'full_plate' && tpl.role === 'Henchman' && !tpl.includedWargearIds?.includes('full_plate')) {
      armourerPlateHenchmen += 1;
    }

    if (f.itemIds.includes('bomb_bolt') && f.rangedId !== 'crossbow') {
      issues.push({
        severity: 'error',
        message: `${f.customName || tpl.name}: Bomb-bolt requiere estar equipado con Crossbow.`,
      });
    }

    // Rare counts
    const checkRare = (id: string, name: string, rareLimit?: number) => {
      if (!rareLimit) return;
      rareCounts[id] = rareCounts[id] ?? { name, count: 0, limit: rareLimit };
      rareCounts[id].count += 1;
    };
    for (const mId of f.meleeIds) {
      const mw = MELEE_WEAPONS[mId];
      if (mw && 'rareLimit' in mw) {
        checkRare(mw.id, mw.name, (mw as { rareLimit?: number }).rareLimit);
      }
    }
    if (f.rangedId && RANGED_WEAPONS[f.rangedId]) {
      const rw = RANGED_WEAPONS[f.rangedId];
      checkRare(rw.id, rw.name, rw.rareLimit);
    }
    if (f.armourId && ARMOURS[f.armourId]) {
      const ar = ARMOURS[f.armourId];
      if ('rareLimit' in ar) {
        checkRare(ar.id, ar.name, (ar as { rareLimit?: number }).rareLimit);
      }
    }
    for (const iId of f.itemIds) {
      const it = ITEMS[iId];
      if (it) checkRare(it.id, it.name, it.rareLimit);
    }
  }

  for (const [tplId, count] of Object.entries(templateCounts)) {
    const lim = getEffectiveFighterLimit(tplId, warband);
    if (lim !== null && count > lim) {
      const tpl = getTemplate(tplId);
      issues.push({
        severity: 'error',
        message: `Límite excedido para ${tpl?.name ?? tplId}: ${count} / 0-${lim}.`,
      });
    }
  }

  for (const [skId, owners] of Object.entries(skillOwners)) {
    if (owners.length > 1) {
      const sk = SKILLS.find((s) => s.id === skId);
      issues.push({
        severity: 'error',
        message: `Skill duplicada "${sk?.name ?? skId}" en: ${owners.join(', ')}.`,
      });
    }
  }

  for (const rc of Object.values(rareCounts)) {
    if (rc.count > rc.limit) {
      issues.push({
        severity: 'error',
        message: `Límite Rare excedido para ${rc.name}: ${rc.count} / 0-${rc.limit}.`,
      });
    }
  }

  if (armourerPlateHenchmen > 3) {
    issues.push({
      severity: 'error',
      message: `Armourer solo permite Full-Plate en hasta 3 Henchmen (${armourerPlateHenchmen}/3).`,
    });
  }

  const maxUpgrades = getStrongholdLevel(warband.battlesFought).maxUpgrades;
  if (warband.strongholdUpgradeIds.length > maxUpgrades) {
    issues.push({
      severity: 'error',
      message: `Límite de mejoras de fortaleza excedido (${warband.strongholdUpgradeIds.length}/${maxUpgrades}).`,
    });
  }

  if (warband.silver < 0) {
    issues.push({
      severity: 'error',
      message: `Plata insuficiente en el Stash (${warband.silver}s).`,
    });
  }

  return issues;
}

export function getAvailableWargearForFighter(fighter: OwnedFighter, warband: Warband) {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl || tpl.cannotEquipOtherWargear) {
    return { melee: [], ranged: [], armour: [], items: [] };
  }
  const factionLists = FACTION_ARMOURY_LISTS[tpl.factionId]?.lists ?? {};
  const meleeSet = new Set<string>();
  const rangedSet = new Set<string>();
  const armourSet = new Set<string>();
  const itemSet = new Set<string>();

  for (const listName of tpl.wargearLists) {
    const l = factionLists[listName];
    if (!l) continue;
    l.melee.forEach((id) => meleeSet.add(id));
    l.ranged.forEach((id) => rangedSet.add(id));
    l.armour.forEach((id) => armourSet.add(id));
    l.items.forEach((id) => itemSet.add(id));
  }

  // Guild Armourer Stronghold Upgrade allows up to 3 Henchmen to wear Full-Plate
  if (
    warband.factionId === 'guild' &&
    tpl.role === 'Henchman' &&
    warband.strongholdUpgradeIds.includes('gm_armourer')
  ) {
    armourSet.add('full_plate');
  }

  return {
    melee: Array.from(meleeSet).map((id) => MELEE_WEAPONS[id]).filter(Boolean),
    ranged: Array.from(rangedSet).map((id) => RANGED_WEAPONS[id]).filter(Boolean),
    armour: Array.from(armourSet).map((id) => ARMOURS[id]).filter(Boolean),
    items: Array.from(itemSet).map((id) => ITEMS[id]).filter(Boolean),
  };
}

export function getEligibleSkills(fighter: OwnedFighter, warband: Warband): Skill[] {
  const kws = getEffectiveFighterKeywords(fighter);
  const isLeaderOrChamp = kws.includes('Leader') || kws.includes('Champion');
  const takenAnywhere = new Set(
    warband.fighters.flatMap((other) => other.skillIds)
  );
  for (const ownId of fighter.skillIds) {
    takenAnywhere.add(ownId);
  }

  return SKILLS.filter((sk) => {
    if (takenAnywhere.has(sk.id)) return false;
    if (sk.factionId === 'veteran') return true;
    if (sk.factionId !== warband.factionId) return false;
    if (sk.leadersAndChampionsOnly && !isLeaderOrChamp) return false;
    if (sk.requiredKeywords && !sk.requiredKeywords.every((req) => kws.includes(req))) {
      return false;
    }
    return true;
  });
}

export function getFighterDisplayMeleeWeapons(fighter: OwnedFighter): WeaponProfile[] {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return [];
  const weapons: WeaponProfile[] = [];
  if (tpl.naturalWeapons) weapons.push(...tpl.naturalWeapons);
  for (const id of fighter.meleeIds) {
    const w = MELEE_WEAPONS[id];
    if (w) weapons.push(w);
  }
  for (const id of fighter.relicWeaponIds) {
    const w = MELEE_WEAPONS[id];
    if (w) weapons.push(w);
  }
  if (weapons.length === 0) {
    weapons.push(MELEE_WEAPONS.unarmed_strike);
  }
  // Polearm + Held Item grants Unwieldy
  const hasHeldItem = fighter.itemIds.some((id) => ITEMS[id]?.isHeldItem);
  return weapons.map((w) => {
    if (hasHeldItem && w.traits.includes('Polearm') && !w.traits.includes('Unwieldy')) {
      return { ...w, traits: [...w.traits, 'Unwieldy'] };
    }
    return w;
  });
}

export function getFighterDisplayRangedWeapon(fighter: OwnedFighter): WeaponProfile | null {
  if (fighter.rangedId && RANGED_WEAPONS[fighter.rangedId]) {
    return RANGED_WEAPONS[fighter.rangedId];
  }
  for (const id of fighter.relicWeaponIds) {
    if (RANGED_WEAPONS[id]) return RANGED_WEAPONS[id];
  }
  return null;
}

export function getFighterKnownSpells(fighter: OwnedFighter) {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return [];
  return tpl.spellLoreIds.flatMap((loreId) => SPELL_LORES[loreId]?.spells ?? []);
}

export function createStarterFighter(
  templateId: string,
  warband?: Warband,
  options?: { costOverride?: number; rollStartingXp?: boolean }
): OwnedFighter {
  const tpl = getTemplate(templateId)!;
  const rollXp = options?.rollStartingXp ?? true;
  const startingExp = rollXp ? rollExpr(tpl.startingExperience).total : 0;

  const meleeIds: string[] = [];
  let rangedId: string | null = null;
  let armourId: string | null = null;
  const itemIds: string[] = [];

  for (const gearId of tpl.includedWargearIds ?? []) {
    if (MELEE_WEAPONS[gearId]) meleeIds.push(gearId);
    else if (RANGED_WEAPONS[gearId]) rangedId = gearId;
    else if (ARMOURS[gearId]) armourId = gearId;
    else if (ITEMS[gearId]) itemIds.push(gearId);
  }

  return {
    instanceId: uid('ftr'),
    templateId,
    customName: generateFighterName(tpl.factionId, tpl.id),
    costOverride: options?.costOverride,
    meleeIds,
    rangedId,
    armourId,
    itemIds,
    relicWeaponIds: [],
    skillIds: [],
    signatureSpellIds: [],
    experience: startingExp,
    pendingAdvances: 0,
    advances: { move: 0, blade: 0, bow: 0, initiative: 0, willpower: 0, life: 0 },
    injuries: [],
    blackRot: 0,
    missesNextBattles: 0,
    notes: '',
  };
  void warband;
}

export function createNewWarband(name: string, factionId: FactionId, originId: string): Warband {
  const origin = getOrigin(originId) ?? ORIGINS.find((o) => o.factionId === factionId)!;
  const leader = createStarterFighter(origin.requiredLeaderId);
  const wb: Warband = {
    id: uid('wb'),
    name: name.trim() || 'Nueva Banda',
    factionId,
    originId: origin.id,
    strongholdId: origin.strongholdId,
    strongholdUpgradeIds: [],
    battlesFought: 0,
    silver: 1000,
    jarsOfLeeches: 0,
    stash: [],
    holdings: [],
    fighters: [leader],
    activeBattle: null,
    campaignLog: [],
    tallies: {
      holyRelicsUndeadDemonKills: 0,
      scryScrollsTally: 0,
      vintageWineBottles: origin.strongholdId === 'dilapidated_manor' ? rollExpr('2d6').total : 0,
    },
    notes: '',
    updatedAt: new Date().toISOString(),
  };
  wb.silver = 1000 - getFighterTotalCost(leader, wb);
  return wb;
}
