import { FIGHTER_TEMPLATES, ORIGINS } from '../data/factions';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import type { FactionId, OwnedFighter, Warband } from '../types/game';
import {
  createNewWarband,
  createStarterFighter,
  generateFighterName,
  generateWarbandName,
  getAvailableWargearForFighter,
  getEffectiveFighterKeywords,
  getEffectiveFighterLimit,
  getFighterTotalCost,
  getTemplate,
  validateWarband,
} from './rulesEngine';

function pickRandom<T>(arr: T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

function assignStartingSkillsAndSpells(
  fighter: OwnedFighter,
  warband?: Warband
): OwnedFighter {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return fighter;

  let next = { ...fighter };
  const kws = getEffectiveFighterKeywords(next);
  const isLeaderOrChamp = kws.includes('Leader') || kws.includes('Champion');
  const takenInWarband = new Set(
    (warband?.fighters ?? [])
      .filter((other) => other.instanceId !== next.instanceId)
      .flatMap((other) => other.skillIds)
  );

  // Pick starting skills
  if (tpl.startingSkillPicks > 0 && next.skillIds.length < tpl.startingSkillPicks) {
    const eligible = SKILLS.filter((sk) => {
      if (takenInWarband.has(sk.id) || next.skillIds.includes(sk.id)) return false;
      if (sk.factionId !== 'veteran' && sk.factionId !== tpl.factionId) return false;
      if (sk.leadersAndChampionsOnly && !isLeaderOrChamp) return false;
      if (sk.requiredKeywords && !sk.requiredKeywords.every((rk) => kws.includes(rk))) {
        return false;
      }
      return true;
    });
    // Prefer faction skills first, then veteran skills if needed
    const factionFirst = eligible.filter((s) => s.factionId === tpl.factionId);
    const veteranPool = eligible.filter((s) => s.factionId === 'veteran');
    const pool = factionFirst.length >= tpl.startingSkillPicks - next.skillIds.length
      ? [...factionFirst]
      : [...factionFirst, ...veteranPool];
    while (next.skillIds.length < tpl.startingSkillPicks && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      const picked = pool.splice(idx, 1)[0];
      next = { ...next, skillIds: [...next.skillIds, picked.id] };
      takenInWarband.add(picked.id);
    }
  }

  // Pick signature spells
  if (tpl.signatureSpellPicks > 0 && next.signatureSpellIds.length < tpl.signatureSpellPicks) {
    const loreSpells = tpl.spellLoreIds.flatMap((lid) => SPELL_LORES[lid]?.spells ?? []);
    const pool = loreSpells.filter((sp) => !next.signatureSpellIds.includes(sp.id));
    while (next.signatureSpellIds.length < tpl.signatureSpellPicks && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      const picked = pool.splice(idx, 1)[0];
      next = { ...next, signatureSpellIds: [...next.signatureSpellIds, picked.id] };
    }
  }

  return next;
}

function equipFighterWithinBudget(
  fighter: OwnedFighter,
  wb: Warband,
  maxSpend: number,
  priority: 'high' | 'medium' | 'basic'
): { fighter: OwnedFighter; spent: number } {
  const tpl = getTemplate(fighter.templateId);
  if (!tpl || tpl.cannotEquipOtherWargear) {
    return { fighter, spent: 0 };
  }

  let next = { ...fighter };
  let spent = 0;
  const avail = getAvailableWargearForFighter(next, wb);

  // 1. Melee weapon if no included/equipped melee yet
  if (next.meleeIds.length === 0 && avail.melee.length > 0) {
    const affordableMelee = avail.melee.filter(
      (w) => w && w.cost !== null && w.cost <= maxSpend - spent
    );
    if (affordableMelee.length > 0) {
      const sorted = [...affordableMelee].sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0));
      const pickPool =
        priority === 'basic'
          ? sorted.slice(0, Math.min(3, sorted.length))
          : priority === 'medium'
          ? sorted.slice(0, Math.min(5, sorted.length))
          : sorted.slice(Math.max(0, sorted.length - 4));
      const chosen = pickRandom(pickPool) ?? sorted[0];
      next = { ...next, meleeIds: [chosen.id] };
      spent += chosen.cost ?? 0;
    }
  }

  // 2. Ranged weapon if bow <= 4 or high priority and has affordable ranged
  if (!next.rangedId && avail.ranged.length > 0 && (tpl.stats.bow !== null && tpl.stats.bow <= 4 || priority === 'high')) {
    const affordableRanged = avail.ranged.filter(
      (w) => w && w.cost !== null && w.cost <= maxSpend - spent
    );
    if (affordableRanged.length > 0) {
      const sorted = [...affordableRanged].sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0));
      const chosen = pickRandom(sorted.slice(0, Math.min(3, sorted.length))) ?? sorted[0];
      next = { ...next, rangedId: chosen.id };
      spent += chosen.cost ?? 0;
    }
  }

  // 3. Armour for high/medium priority if affordable
  if (!next.armourId && avail.armour.length > 0 && priority !== 'basic') {
    const equippedRanged = next.rangedId
      ? avail.ranged.find((r) => r.id === next.rangedId)
      : undefined;
    const hasTwoHandedRanged =
      equippedRanged?.traits.includes('Two-handed') &&
      equippedRanged.id !== 'brace_of_pistols';
    const affordableArmour = avail.armour.filter(
      (a) => a && a.cost <= maxSpend - spent && !(hasTwoHandedRanged && a.id === 'full_plate')
    );
    if (affordableArmour.length > 0) {
      const sorted = [...affordableArmour].sort((a, b) => a.cost - b.cost);
      const chosen = sorted[0];
      next = { ...next, armourId: chosen.id };
      spent += chosen.cost;
    }
  }

  return { fighter: next, spent };
}

export function generateAutomaticWarband(
  name: string,
  factionId: FactionId,
  originId: string
): Warband {
  const origin = ORIGINS.find((o) => o.id === originId) ?? ORIGINS.find((o) => o.factionId === factionId)!;
  const finalName = name.trim() || generateWarbandName(factionId, origin.id);
  const wb = createNewWarband(finalName, factionId, origin.id);

  // Assign skills/spells to initial Leader
  wb.fighters = wb.fighters.map((f) => assignStartingSkillsAndSpells(f, wb));

  const factionTemplates = FIGHTER_TEMPLATES.filter((t) => t.factionId === factionId);
  const henchmenTpls = factionTemplates
    .filter((t) => t.role === 'Henchman')
    .sort((a, b) => a.cost - b.cost);
  const champTpls = factionTemplates
    .filter((t) => t.role === 'Champion')
    .sort((a, b) => a.cost - b.cost);
  const bruteBeastTpls = factionTemplates
    .filter((t) => t.role === 'Brute' || t.role === 'Beast')
    .sort((a, b) => a.cost - b.cost);

  const canRecruit = (tplId: string): boolean => {
    if (wb.fighters.length >= 15) return false;
    const lim = getEffectiveFighterLimit(tplId, wb);
    const cur = wb.fighters.filter((f) => f.templateId === tplId).length;
    if (lim !== null && cur >= lim) return false;
    const tpl = getTemplate(tplId);
    if (!tpl) return false;
    const roleCount = wb.fighters.filter((f) => {
      const ft = getTemplate(f.templateId);
      if (ft?.role !== tpl.role) return false;
      if (tpl.role === 'Beast' && origin.id === 'the_hunt_descends' && ft.id === 'dire_wolf') {
        return false;
      }
      return true;
    }).length;
    if (tpl.role === 'Champion' && roleCount >= 3) return false;
    if (tpl.role === 'Brute' && roleCount >= 2) return false;
    if (
      tpl.role === 'Beast' &&
      !(origin.id === 'the_hunt_descends' && tpl.id === 'dire_wolf') &&
      roleCount >= 3
    ) {
      return false;
    }
    return true;
  };

  const tryRecruit = (tplId: string): boolean => {
    if (!canRecruit(tplId)) return false;
    const starter = assignStartingSkillsAndSpells(createStarterFighter(tplId, wb), wb);
    const usedNames = new Set(wb.fighters.map((f) => f.customName));
    for (let attempt = 0; attempt < 10 && usedNames.has(starter.customName); attempt++) {
      starter.customName = generateFighterName(factionId, tplId);
    }
    const cost = getFighterTotalCost(starter, wb);
    if (wb.silver < cost) return false;
    wb.fighters.push(starter);
    wb.silver -= cost;
    return true;
  };

  // Step 1: Guarantee 5 Henchmen first (minimum required), using affordable templates
  // Reserve at least 5 * cheapestHenchmanCost so we always reach 5 Henchmen
  const cheapestHenchCost = henchmenTpls[0]?.cost ?? 0;
  for (let i = 0; i < 5; i++) {
    const remainingSlots = 5 - i - 1;
    const maxForThis = wb.silver - remainingSlots * cheapestHenchCost;
    const affordable = henchmenTpls.filter((t) => canRecruit(t.id) && t.cost <= maxForThis);
    const pick =
      affordable.length > 0
        ? pickRandom(affordable.slice(0, Math.min(2, affordable.length))) ?? affordable[0]
        : henchmenTpls.find((t) => canRecruit(t.id) && t.cost <= wb.silver);
    if (pick) tryRecruit(pick.id);
  }

  // Step 2: Recruit 1-2 Champions if silver allows
  for (let c = 0; c < 2; c++) {
    const affordableChamps = champTpls.filter((t) => canRecruit(t.id) && t.cost <= wb.silver - 40);
    if (affordableChamps.length === 0) break;
    const pick = pickRandom(affordableChamps) ?? affordableChamps[0];
    tryRecruit(pick.id);
  }

  // Step 3: Optionally recruit 1 Brute/Beast or extra Henchmen while silver allows (up to 10-12 fighters)
  if (bruteBeastTpls.length > 0 && wb.silver >= 120) {
    const affordableBB = bruteBeastTpls.filter((t) => canRecruit(t.id) && t.cost <= wb.silver - 30);
    if (affordableBB.length > 0) {
      const pick = pickRandom(affordableBB);
      if (pick) tryRecruit(pick.id);
    }
  }

  // Add a couple more Henchmen if plenty of silver left
  let extraRounds = 0;
  while (wb.fighters.length < 11 && wb.silver >= cheapestHenchCost + 60 && extraRounds < 5) {
    extraRounds++;
    const affordable = henchmenTpls.filter((t) => canRecruit(t.id) && t.cost <= wb.silver - 50);
    if (affordable.length === 0) break;
    const pick = pickRandom(affordable) ?? affordable[0];
    if (!tryRecruit(pick.id)) break;
  }

  // Step 4: Equip Leader, Champions, then Henchmen with remaining silver
  for (let idx = 0; idx < wb.fighters.length; idx++) {
    const f = wb.fighters[idx];
    const tpl = getTemplate(f.templateId);
    if (!tpl) continue;
    const priority =
      tpl.role === 'Leader' ? 'high' : tpl.role === 'Champion' ? 'medium' : 'basic';
    const budgetCap =
      priority === 'high'
        ? Math.min(wb.silver, 75)
        : priority === 'medium'
        ? Math.min(wb.silver, 45)
        : Math.min(wb.silver, 22);
    if (budgetCap <= 0) continue;
    const res = equipFighterWithinBudget(f, wb, budgetCap, priority);
    wb.fighters[idx] = res.fighter;
    wb.silver -= res.spent;
  }

  // Final safety check: if any validation error (shouldn't happen), return clean warband
  const issues = validateWarband(wb);
  const errors = issues.filter((i) => i.severity === 'error');
  if (errors.length > 0 && wb.silver < 0) {
    wb.silver = 0;
  }

  return wb;
}
