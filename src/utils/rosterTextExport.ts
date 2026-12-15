import { HOLDINGS } from '../data/campaignAndScenarios';
import { FACTIONS, ORIGINS, STRONGHOLDS, STRONGHOLD_UPGRADES } from '../data/factions';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import { ARMOURS, ITEMS, MELEE_WEAPONS, RANGED_WEAPONS } from '../data/wargear';
import { localizeText, localizeTrait, type Language } from '../i18n';
import type { Warband } from '../types/game';
import {
  calculateWarbandRating,
  getEffectiveStats,
  getFighterDisplayMeleeWeapons,
  getFighterRank,
  getFighterTotalCost,
  getStrongholdLevel,
  getTemplate,
} from './rulesEngine';

export function formatWarbandRosterText(warband: Warband, lang: Language): string {
  const es = lang === 'es';
  const loc = (txt: string) => localizeText(txt, lang);
  const locTr = (tr: string) => localizeTrait(tr, lang);
  const s = es ? 'p' : 's';

  const faction = FACTIONS.find((f) => f.id === warband.factionId);
  const origin = ORIGINS.find((o) => o.id === warband.originId);
  const stronghold = STRONGHOLDS[warband.strongholdId];
  const shLevel = getStrongholdLevel(warband.battlesFought);
  const wr = calculateWarbandRating(warband);
  const allSpells = Object.values(SPELL_LORES).flatMap((l) => l.spells);

  const lines: string[] = [];

  lines.push(`=== ${warband.name} ===`);
  lines.push(
    `${es ? 'Facción' : 'Faction'}: ${faction ? loc(faction.name) : warband.factionId} | ${
      es ? 'Origen' : 'Origin'
    }: ${origin ? loc(origin.name) : warband.originId}`
  );
  lines.push(
    `${es ? 'Valoración de Banda' : 'Warband Rating'}: ${wr} | ${
      es ? 'Alijo' : 'Stash'
    }: ${warband.silver}${s} | ${es ? 'Sanguijuelas' : 'Leeches'}: ${
      warband.jarsOfLeeches
    } | ${es ? 'Batallas' : 'Battles'}: ${warband.battlesFought}`
  );

  // Stronghold & Upgrades
  const upgList = STRONGHOLD_UPGRADES.filter((u) => u.factionId === warband.factionId);
  const upgNames = warband.strongholdUpgradeIds
    .map((id) => upgList.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .map((u) => loc(u.name));
  lines.push(
    `${es ? 'Bastión' : 'Stronghold'}: ${
      stronghold ? loc(stronghold.name) : warband.strongholdId
    } (${es ? 'Niv.' : 'Lv.'} ${shLevel.level})${
      upgNames.length > 0 ? ` — ${es ? 'Mejoras' : 'Upgrades'}: ${upgNames.join(', ')}` : ''
    }`
  );

  // Holdings
  if (warband.holdings.length > 0) {
    const hNames = warband.holdings
      .map((h) => HOLDINGS.find((x) => x.id === h.holdingId))
      .filter((h): h is NonNullable<typeof h> => Boolean(h))
      .map((h) => loc(h.name));
    if (hNames.length > 0) {
      lines.push(`${es ? 'Posesiones' : 'Holdings'}: ${hNames.join(', ')}`);
    }
  }

  // Stash items
  if (warband.stash.length > 0) {
    const stashNames = warband.stash.map((entry) => {
      if (entry.customName) return entry.customName;
      const w =
        MELEE_WEAPONS[entry.refId] ||
        RANGED_WEAPONS[entry.refId] ||
        ARMOURS[entry.refId] ||
        ITEMS[entry.refId];
      return w ? loc(w.name) : entry.refId;
    });
    lines.push(`${es ? 'Objetos en Alijo' : 'Stash Items'}: ${stashNames.join(', ')}`);
  }

  lines.push('');
  lines.push(`--- ${es ? 'Combatientes' : 'Fighters'} (${warband.fighters.length}) ---`);

  for (const f of warband.fighters) {
    const tpl = getTemplate(f.templateId);
    if (!tpl) continue;
    const eff = getEffectiveStats(f);
    const cost = getFighterTotalCost(f, warband);
    const rank = getFighterRank(f.experience);

    const displayName =
      f.customName && f.customName !== loc(tpl.name)
        ? `${f.customName} (${loc(tpl.name)})`
        : loc(tpl.name);

    lines.push(
      `• ${displayName} [${loc(tpl.role)}] — ${cost}${s} | ${
        es ? 'Rango' : 'Rank'
      } ${rank} (${f.experience} ${es ? 'EXP' : 'XP'})`
    );

    const statLine = es
      ? `  Mov ${eff.move} | Filo ${eff.blade ? `${eff.blade}+` : '-'} | Arco ${
          eff.bow ? `${eff.bow}+` : '-'
        } | Arm ${eff.armour ? `${eff.armour}+` : '-'} | Ini ${eff.initiative} | Vol ${
          eff.willpower
        } | Vid ${eff.life}`
      : `  Mv ${eff.move} | Bl ${eff.blade ? `${eff.blade}+` : '-'} | Bw ${
          eff.bow ? `${eff.bow}+` : '-'
        } | Ar ${eff.armour ? `${eff.armour}+` : '-'} | In ${eff.initiative} | Wl ${
          eff.willpower
        } | Lf ${eff.life}`;
    lines.push(statLine);

    const meleeList = getFighterDisplayMeleeWeapons(f).map((w) => {
      const tr = w.traits.length > 0 ? ` [${w.traits.map(locTr).join(', ')}]` : '';
      return `${loc(w.name)} (${w.attacks}A, ${w.rend}, ${w.damage}/${w.critDamage}${tr})`;
    });
    const ranged = f.rangedId && RANGED_WEAPONS[f.rangedId] ? RANGED_WEAPONS[f.rangedId] : null;
    if (ranged) {
      const tr = ranged.traits.length > 0 ? ` [${ranged.traits.map(locTr).join(', ')}]` : '';
      meleeList.push(
        `${loc(ranged.name)} (${ranged.range}, ${ranged.attacks}A, ${ranged.rend}, ${
          ranged.damage
        }/${ranged.critDamage}${tr})`
      );
    }
    if (meleeList.length > 0) {
      lines.push(`  ${es ? 'Armas' : 'Weapons'}: ${meleeList.join(' · ')}`);
    }

    const gearParts: string[] = [];
    if (f.armourId && ARMOURS[f.armourId]) {
      gearParts.push(loc(ARMOURS[f.armourId].name));
    }
    if (f.itemIds.length > 0) {
      gearParts.push(f.itemIds.map((id) => loc(ITEMS[id]?.name ?? id)).join(', '));
    }
    if (gearParts.length > 0) {
      lines.push(`  ${es ? 'Equipo' : 'Gear'}: ${gearParts.join(', ')}`);
    }

    if (f.skillIds.length > 0) {
      const skNames = f.skillIds.map((id) => {
        const sk = SKILLS.find((x) => x.id === id);
        return sk ? loc(sk.name) : id;
      });
      lines.push(`  ${es ? 'Habilidades' : 'Skills'}: ${skNames.join(', ')}`);
    }

    if (f.signatureSpellIds.length > 0) {
      const spNames = f.signatureSpellIds.map((id) => {
        const sp = allSpells.find((x) => x.id === id);
        return sp ? loc(sp.name) : id;
      });
      lines.push(`  ${es ? 'Hechizos' : 'Spells'}: ${spNames.join(', ')}`);
    }

    const statusParts: string[] = [];
    if (f.blackRot > 0) {
      statusParts.push(`${es ? 'Putrefacción Negra' : 'Black Rot'} ${f.blackRot}/4`);
    }
    if (f.injuries.length > 0) {
      statusParts.push(
        f.injuries
          .map((inj) => `${loc(inj.name)}${inj.permanent ? (es ? ' (Perm.)' : ' (Perm)') : ''}`)
          .join(', ')
      );
    }
    if (statusParts.length > 0) {
      lines.push(`  ${es ? 'Estado' : 'Status'}: ${statusParts.join(' · ')}`);
    }
  }

  if (warband.notes?.trim()) {
    lines.push('');
    lines.push(`${es ? 'Notas' : 'Notes'}: ${warband.notes.trim()}`);
  }

  return lines.join('\n');
}
