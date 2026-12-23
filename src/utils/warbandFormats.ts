import { FACTIONS, FIGHTER_TEMPLATES, ORIGINS, STRONGHOLDS } from '../data/factions';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import { ARMOURS, ITEMS, MELEE_WEAPONS, RANGED_WEAPONS } from '../data/wargear';
import type { FactionId, OwnedFighter, Warband } from '../types/game';
import {
  calculateWarbandRating,
  createNewWarband,
  createStarterFighter,
  getEffectiveStats,
  getFighterTotalCost,
  getTemplate,
  uid,
} from './rulesEngine';

function normKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function mapBdcKeepFaction(raw: string): FactionId {
  const k = normKey(raw);
  if (k === 'coven' || k === 'death_covens' || k === 'death_coven') return 'death_covens';
  if (k === 'guild' || k === 'guild_mercenaries') return 'guild';
  if (k === 'verminkin') return 'verminkin';
  if (k === 'cloister' || k === 'the_blighted_cloister' || k === 'blighted_cloister') return 'cloister';
  if (k === 'nachtwraiths' || k === 'nachtwraith') return 'nachtwraiths';
  return 'guild';
}

function findOrigin(raw: string, factionId: FactionId) {
  const k = normKey(raw);
  return (
    ORIGINS.find((o) => o.id === k || normKey(o.name) === k) ??
    ORIGINS.find((o) => o.factionId === factionId && (o.id.includes(k) || k.includes(o.id))) ??
    ORIGINS.find((o) => o.factionId === factionId)!
  );
}

function findTemplate(raw: string, factionId: FactionId) {
  const k = normKey(raw);
  return (
    FIGHTER_TEMPLATES.find((t) => t.id === k || normKey(t.name) === k) ??
    FIGHTER_TEMPLATES.find(
      (t) => t.factionId === factionId && (normKey(t.name).includes(k) || k.includes(normKey(t.name)))
    ) ??
    FIGHTER_TEMPLATES.find((t) => t.factionId === factionId)!
  );
}

function findSkillId(raw: string, factionId: FactionId): string | null {
  const k = normKey(raw);
  if (!k) return null;
  const hit =
    SKILLS.find((s) => s.id === k || normKey(s.name) === k) ??
    SKILLS.find(
      (s) => (s.factionId === factionId || s.factionId === 'veteran') && normKey(s.name).includes(k)
    );
  return hit?.id ?? null;
}

function findSpellId(raw: string): string | null {
  const k = normKey(raw);
  if (!k) return null;
  for (const lore of Object.values(SPELL_LORES)) {
    const sp = lore.spells.find((s) => s.id === k || normKey(s.name) === k);
    if (sp) return sp.id;
  }
  return null;
}

function assignEquipmentToken(fighter: OwnedFighter, raw: string): void {
  const k = normKey(raw);
  if (!k || k === '-' || k === 'none' || k === 'unarmed' || k === 'unarmed_strike') return;

  const melee =
    MELEE_WEAPONS[k] ?? Object.values(MELEE_WEAPONS).find((w) => normKey(w.name) === k);
  if (melee) {
    if (!fighter.meleeIds.includes(melee.id)) fighter.meleeIds.push(melee.id);
    return;
  }
  const ranged =
    RANGED_WEAPONS[k] ?? Object.values(RANGED_WEAPONS).find((w) => normKey(w.name) === k);
  if (ranged) {
    fighter.rangedId = ranged.id;
    return;
  }
  const armour = ARMOURS[k] ?? Object.values(ARMOURS).find((a) => normKey(a.name) === k);
  if (armour) {
    fighter.armourId = armour.id;
    return;
  }
  const item = ITEMS[k] ?? Object.values(ITEMS).find((it) => normKey(it.name) === k);
  if (item) {
    if (!fighter.itemIds.includes(item.id)) fighter.itemIds.push(item.id);
  }
}

// ================= EXPORTS =================

export function exportWarbandAsBdcKeepJson(wb: Warband): string {
  const bdcFaction = wb.factionId === 'death_covens' ? 'coven' : wb.factionId;
  const toKebab = (s: string) => s.replace(/_/g, '-');
  const record = {
    format: 'deathcity-warband',
    version: 2,
    createdAt: wb.updatedAt || new Date().toISOString(),
    updatedAt: wb.updatedAt || new Date().toISOString(),
    status: 'complete',
    roster: {
      id: wb.id,
      name: wb.name,
      faction: bdcFaction,
      originId: toKebab(wb.originId),
      baseId: toKebab(wb.strongholdId),
      notes: wb.notes || '',
      fighters: wb.fighters.map((f) => ({
        id: f.instanceId,
        name: f.customName || getTemplate(f.templateId)?.name || 'Fighter',
        profileId: toKebab(f.templateId),
        equipmentIds: [
          ...f.meleeIds.map(toKebab),
          ...(f.rangedId ? [toKebab(f.rangedId)] : []),
          ...(f.armourId ? [toKebab(f.armourId)] : []),
          ...f.itemIds.map(toKebab),
        ],
        skillIds: f.skillIds.map(toKebab),
        spellIds: f.signatureSpellIds.map(toKebab),
        mutationIds: f.mutationId ? [toKebab(f.mutationId)] : [],
        startingExperienceRoll: null,
        startingExperienceInput: null,
        experience: f.experience,
      })),
    },
  };
  return JSON.stringify(record, null, 2);
}

export function exportWarbandAsMarkdown(wb: Warband, lang: 'en' | 'es'): string {
  const es = lang === 'es';
  const faction = FACTIONS.find((f) => f.id === wb.factionId);
  const origin = ORIGINS.find((o) => o.id === wb.originId);
  const stronghold = STRONGHOLDS[wb.strongholdId];
  const wr = calculateWarbandRating(wb);
  const lines: string[] = [
    `# ${wb.name}`,
    '',
    `- **${es ? 'Facción' : 'Faction'}:** ${faction?.name ?? wb.factionId}`,
    `- **${es ? 'Origen' : 'Origin'}:** ${origin?.name ?? wb.originId}`,
    `- **${es ? 'Fortaleza' : 'Stronghold'}:** ${stronghold?.name ?? wb.strongholdId}`,
    `- **${es ? 'Plata' : 'Silver'}:** ${wb.silver}`,
    `- **Warband Rating:** ${wr}`,
    `- **${es ? 'Batallas' : 'Battles'}:** ${wb.battlesFought}`,
    `- **${es ? 'Sanguijuelas' : 'Leeches'}:** ${wb.jarsOfLeeches}`,
    '',
    `| Name | Profile | Role | Cost | XP | Mv | Bl | Bw | Ar | In | Wl | Lf | Equipment | Skills | Spells |`,
    `| --- | --- | --- | ---: | ---: | --- | --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |`,
  ];

  for (const f of wb.fighters) {
    const tpl = getTemplate(f.templateId);
    const st = getEffectiveStats(f);
    const gear = [
      ...f.meleeIds.map((id) => MELEE_WEAPONS[id]?.name || id),
      ...(f.rangedId ? [RANGED_WEAPONS[f.rangedId]?.name || f.rangedId] : []),
      ...(f.armourId ? [ARMOURS[f.armourId]?.name || f.armourId] : []),
      ...f.itemIds.map((id) => ITEMS[id]?.name || id),
    ].join('; ');
    const skills = f.skillIds
      .map((id) => SKILLS.find((s) => s.id === id)?.name || id)
      .join('; ');
    const spells = f.signatureSpellIds
      .map((id) => findSpellName(id))
      .join('; ');
    lines.push(
      `| ${escMd(f.customName || tpl?.name || 'Fighter')} | ${escMd(tpl?.name || f.templateId)} | ${
        tpl?.role || 'Henchman'
      } | ${getFighterTotalCost(f, wb)} | ${f.experience} | ${st.move} | ${
        st.blade ? `${st.blade}+` : '-'
      } | ${st.bow ? `${st.bow}+` : '-'} | ${st.armour ? `${st.armour}+` : '-'} | ${
        st.initiative
      } | ${st.willpower} | ${st.life} | ${escMd(gear || '-')} | ${escMd(skills || '-')} | ${escMd(
        spells || '-'
      )} |`
    );
  }
  if (wb.notes?.trim()) {
    lines.push('', `## ${es ? 'Notas' : 'Notes'}`, '', wb.notes.trim());
  }
  return lines.join('\n');
}

function escMd(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function findSpellName(id: string): string {
  for (const lore of Object.values(SPELL_LORES)) {
    const sp = lore.spells.find((s) => s.id === id);
    if (sp) return sp.name;
  }
  return id;
}

function csvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportWarbandAsCsv(wb: Warband): string {
  const faction = FACTIONS.find((f) => f.id === wb.factionId)?.name ?? wb.factionId;
  const origin = ORIGINS.find((o) => o.id === wb.originId)?.name ?? wb.originId;
  const header = [
    'Warband',
    'Faction',
    'Origin',
    'Silver',
    'Fighter',
    'Profile',
    'Role',
    'Cost',
    'XP',
    'Mv',
    'Bl',
    'Bw',
    'Ar',
    'In',
    'Wl',
    'Lf',
    'Equipment',
    'Skills',
    'Spells',
  ].join(',');

  const rows = wb.fighters.map((f) => {
    const tpl = getTemplate(f.templateId);
    const st = getEffectiveStats(f);
    const gear = [
      ...f.meleeIds.map((id) => MELEE_WEAPONS[id]?.name || id),
      ...(f.rangedId ? [RANGED_WEAPONS[f.rangedId]?.name || f.rangedId] : []),
      ...(f.armourId ? [ARMOURS[f.armourId]?.name || f.armourId] : []),
      ...f.itemIds.map((id) => ITEMS[id]?.name || id),
    ].join('; ');
    const skills = f.skillIds
      .map((id) => SKILLS.find((s) => s.id === id)?.name || id)
      .join('; ');
    const spells = f.signatureSpellIds.map((id) => findSpellName(id)).join('; ');
    return [
      wb.name,
      faction,
      origin,
      wb.silver,
      f.customName || tpl?.name || 'Fighter',
      tpl?.name || f.templateId,
      tpl?.role || 'Henchman',
      getFighterTotalCost(f, wb),
      f.experience,
      st.move,
      st.blade ? `${st.blade}+` : '-',
      st.bow ? `${st.bow}+` : '-',
      st.armour ? `${st.armour}+` : '-',
      st.initiative,
      st.willpower,
      st.life,
      gear,
      skills,
      spells,
    ]
      .map(csvCell)
      .join(',');
  });

  return [header, ...rows].join('\r\n');
}

// ================= IMPORTS (Native + BDCkeep JSON / CSV / Markdown) =================

interface BdcKeepRoster {
  id?: string;
  name?: string;
  faction?: string;
  originId?: string;
  baseId?: string;
  notes?: string;
  fighters?: Array<{
    id?: string;
    name?: string;
    profileId?: string;
    equipmentIds?: string[];
    skillIds?: string[];
    spellIds?: string[];
    mutationIds?: string[];
    experience?: number;
  }>;
}

function convertBdcKeepRoster(roster: BdcKeepRoster): Warband {
  const factionId = mapBdcKeepFaction(roster.faction || 'guild');
  const origin = findOrigin(roster.originId || '', factionId);
  const wb = createNewWarband(roster.name || 'Imported Warband', factionId, origin.id);
  wb.fighters = [];

  for (const rf of roster.fighters ?? []) {
    const tpl = findTemplate(rf.profileId || '', factionId);
    const f = createStarterFighter(tpl.id, wb, { rollStartingXp: false });
    if (rf.name?.trim()) f.customName = rf.name.trim();
    if (typeof rf.experience === 'number') f.experience = rf.experience;

    // Clear included gear only if BDCkeep list includes everything explicitly
    if (Array.isArray(rf.equipmentIds) && rf.equipmentIds.length > 0) {
      f.meleeIds = [];
      f.rangedId = null;
      f.armourId = null;
      f.itemIds = [];
      for (const eq of rf.equipmentIds) {
        assignEquipmentToken(f, eq);
      }
      // Restore included wargear if none matched
      if (
        f.meleeIds.length === 0 &&
        !f.rangedId &&
        !f.armourId &&
        f.itemIds.length === 0 &&
        tpl.includedWargearIds
      ) {
        for (const gId of tpl.includedWargearIds) assignEquipmentToken(f, gId);
      }
    }

    if (Array.isArray(rf.skillIds)) {
      f.skillIds = rf.skillIds
        .map((id) => findSkillId(id, factionId))
        .filter((x): x is string => Boolean(x));
    }
    if (Array.isArray(rf.spellIds)) {
      f.signatureSpellIds = rf.spellIds
        .map((id) => findSpellId(id))
        .filter((x): x is string => Boolean(x));
    }
    if (Array.isArray(rf.mutationIds) && rf.mutationIds[0] && tpl.mutations) {
      const mk = normKey(rf.mutationIds[0]);
      const mut = tpl.mutations.find((m) => m.id === mk || normKey(m.name) === mk);
      if (mut) f.mutationId = mut.id;
    }
    wb.fighters.push(f);
  }

  const totalCost = wb.fighters.reduce((s, f) => s + getFighterTotalCost(f, wb), 0);
  wb.silver = Math.max(0, 1000 - totalCost);
  wb.notes = roster.notes || '';
  wb.updatedAt = new Date().toISOString();
  return wb;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function parseCsvWarband(text: string): Warband {
  const rows = parseCsvRows(text);
  if (rows.length < 2) throw new Error('CSV file has no fighter rows.');
  const headers = rows[0].map((h) => normKey(h));
  const col = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const iWb = col(['warband', 'warband_name']);
  const iFac = col(['faction', 'faction_name']);
  const iOrig = col(['origin', 'origin_name', 'subfaction']);
  const iSilv = col(['silver', 'stash']);
  const iName = col(['fighter', 'name', 'fighter_name']);
  const iProf = col(['profile', 'template', 'type', 'unit']);
  const iXp = col(['xp', 'experience', 'exp']);
  const iGear = col(['equipment', 'wargear', 'gear']);
  const iSkills = col(['skills', 'skill']);
  const iSpells = col(['spells', 'spell']);

  const first = rows[1];
  const factionId = mapBdcKeepFaction((iFac >= 0 ? first[iFac] : '') || 'guild');
  const origin = findOrigin((iOrig >= 0 ? first[iOrig] : '') || '', factionId);
  const wbName = (iWb >= 0 ? first[iWb] : '') || 'Imported CSV Warband';
  const wb = createNewWarband(wbName, factionId, origin.id);
  wb.fighters = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const profRaw = (iProf >= 0 ? row[iProf] : '') || (iName >= 0 ? row[iName] : '');
    if (!profRaw) continue;
    const tpl = findTemplate(profRaw, factionId);
    const f = createStarterFighter(tpl.id, wb, { rollStartingXp: false });
    if (iName >= 0 && row[iName]) f.customName = row[iName];
    if (iXp >= 0 && row[iXp]) f.experience = Math.max(0, parseInt(row[iXp], 10) || 0);
    if (iGear >= 0 && row[iGear]) {
      f.meleeIds = [];
      f.rangedId = null;
      f.armourId = null;
      f.itemIds = [];
      for (const tok of row[iGear].split(/[;|,]/).map((s) => s.trim()).filter(Boolean)) {
        assignEquipmentToken(f, tok);
      }
    }
    if (iSkills >= 0 && row[iSkills]) {
      f.skillIds = row[iSkills]
        .split(/[;|,]/)
        .map((s) => findSkillId(s.trim(), factionId))
        .filter((x): x is string => Boolean(x));
    }
    if (iSpells >= 0 && row[iSpells]) {
      f.signatureSpellIds = row[iSpells]
        .split(/[;|,]/)
        .map((s) => findSpellId(s.trim()))
        .filter((x): x is string => Boolean(x));
    }
    wb.fighters.push(f);
  }

  if (wb.fighters.length === 0) throw new Error('No fighters could be parsed from CSV.');
  const parsedSilver = iSilv >= 0 ? parseInt(first[iSilv], 10) : NaN;
  const spent = wb.fighters.reduce((s, f) => s + getFighterTotalCost(f, wb), 0);
  wb.silver = Number.isFinite(parsedSilver) ? parsedSilver : Math.max(0, 1000 - spent);
  wb.updatedAt = new Date().toISOString();
  return wb;
}

function parseMarkdownWarband(text: string): Warband {
  const lines = text.split(/\r?\n/);
  let wbName = 'Imported Markdown Warband';
  let factionRaw = '';
  let originRaw = '';
  let silverVal: number | null = null;

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1 && wbName === 'Imported Markdown Warband') {
      wbName = h1[1].trim();
      continue;
    }
    const meta = line.match(/^[-*]\s+\*\*([^:*]+):?\*\*:?\s*(.+)$/);
    if (meta) {
      const k = normKey(meta[1]);
      const v = meta[2].trim();
      if (k === 'faction' || k === 'faccion') factionRaw = v;
      else if (k === 'origin' || k === 'origen' || k === 'subfaction') originRaw = v;
      else if (k === 'silver' || k === 'plata') {
        const n = parseInt(v, 10);
        if (Number.isFinite(n)) silverVal = n;
      }
    }
  }

  const factionId = mapBdcKeepFaction(factionRaw || 'guild');
  const origin = findOrigin(originRaw || '', factionId);
  const wb = createNewWarband(wbName, factionId, origin.id);
  wb.fighters = [];

  // Look for markdown table
  const tableLines = lines.filter((l) => l.trim().startsWith('|') && l.includes('|'));
  if (tableLines.length >= 3) {
    const headers = tableLines[0]
      .split('|')
      .map((s) => normKey(s.trim()))
      .filter(Boolean);
    const col = (names: string[]) => headers.findIndex((h) => names.includes(h));
    const iName = col(['name', 'fighter', 'nombre']);
    const iProf = col(['profile', 'template', 'type', 'perfil']);
    const iXp = col(['xp', 'experience', 'exp']);
    const iGear = col(['equipment', 'wargear', 'gear', 'equipo']);
    const iSkills = col(['skills', 'skill', 'habilidades']);
    const iSpells = col(['spells', 'spell', 'hechizos']);

    for (let r = 2; r < tableLines.length; r++) {
      const cells = tableLines[r]
        .split('|')
        .slice(1, -1)
        .map((s) => s.trim());
      if (cells.length === 0) continue;
      const profRaw = (iProf >= 0 ? cells[iProf] : '') || (iName >= 0 ? cells[iName] : '');
      if (!profRaw || /^-+$/.test(profRaw)) continue;
      const tpl = findTemplate(profRaw, factionId);
      const f = createStarterFighter(tpl.id, wb, { rollStartingXp: false });
      if (iName >= 0 && cells[iName]) f.customName = cells[iName];
      if (iXp >= 0 && cells[iXp]) f.experience = Math.max(0, parseInt(cells[iXp], 10) || 0);
      if (iGear >= 0 && cells[iGear] && cells[iGear] !== '-') {
        f.meleeIds = [];
        f.rangedId = null;
        f.armourId = null;
        f.itemIds = [];
        for (const tok of cells[iGear].split(/[;|,]/).map((s) => s.trim()).filter(Boolean)) {
          assignEquipmentToken(f, tok);
        }
      }
      if (iSkills >= 0 && cells[iSkills] && cells[iSkills] !== '-') {
        f.skillIds = cells[iSkills]
          .split(/[;|,]/)
          .map((s) => findSkillId(s.trim(), factionId))
          .filter((x): x is string => Boolean(x));
      }
      if (iSpells >= 0 && cells[iSpells] && cells[iSpells] !== '-') {
        f.signatureSpellIds = cells[iSpells]
          .split(/[;|,]/)
          .map((s) => findSpellId(s.trim()))
          .filter((x): x is string => Boolean(x));
      }
      wb.fighters.push(f);
    }
  }

  if (wb.fighters.length === 0) {
    throw new Error('Could not find a valid fighter table in Markdown file.');
  }
  const spent = wb.fighters.reduce((s, f) => s + getFighterTotalCost(f, wb), 0);
  wb.silver = silverVal !== null ? silverVal : Math.max(0, 1000 - spent);
  wb.updatedAt = new Date().toISOString();
  return wb;
}

export function importWarbandsFromAnyText(
  text: string,
  filename = ''
): { warbands: Warband[]; deleted?: Record<string, string>; sourceLabel: string } {
  const trimmed = text.trim();
  const ext = filename.toLowerCase().split('.').pop() || '';

  if (trimmed.startsWith('{') || trimmed.startsWith('[') || ext === 'json') {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return { warbands: parsed as Warband[], sourceLabel: 'JSON' };
    }
    if (parsed && typeof parsed === 'object') {
      // Native v2 backup
      if (Array.isArray(parsed.warbands)) {
        return {
          warbands: parsed.warbands as Warband[],
          deleted: parsed.deleted,
          sourceLabel: 'JSON (Backup v2)',
        };
      }
      // Native single warband
      if (parsed.name && parsed.factionId && Array.isArray(parsed.fighters)) {
        return { warbands: [{ ...parsed, id: parsed.id || uid('wb') } as Warband], sourceLabel: 'JSON' };
      }
      // BDCkeep.com single warband (deathcity-warband)
      if (parsed.format === 'deathcity-warband' && parsed.roster) {
        return {
          warbands: [convertBdcKeepRoster(parsed.roster)],
          sourceLabel: 'BDCkeep JSON',
        };
      }
      // BDCkeep.com library (deathcity-warband-library)
      if (parsed.format === 'deathcity-warband-library' && Array.isArray(parsed.entries)) {
        const list = parsed.entries
          .map((e: { record?: { roster?: BdcKeepRoster } }) => e?.record?.roster)
          .filter(Boolean)
          .map((r: BdcKeepRoster) => convertBdcKeepRoster(r));
        if (list.length > 0) return { warbands: list, sourceLabel: 'BDCkeep Library' };
      }
      // BDCkeep.com archive (deathcity-warband-archive)
      if (parsed.format === 'deathcity-warband-archive' && Array.isArray(parsed.rosters)) {
        return {
          warbands: parsed.rosters.map((r: BdcKeepRoster) => convertBdcKeepRoster(r)),
          sourceLabel: 'BDCkeep Archive',
        };
      }
      // Raw BDCkeep roster object
      if (parsed.faction && Array.isArray(parsed.fighters)) {
        return {
          warbands: [convertBdcKeepRoster(parsed as BdcKeepRoster)],
          sourceLabel: 'BDCkeep Roster',
        };
      }
    }
    throw new Error('Unrecognized JSON warband format.');
  }

  if (ext === 'md' || ext === 'markdown' || trimmed.startsWith('#') || trimmed.includes('| ---')) {
    return { warbands: [parseMarkdownWarband(trimmed)], sourceLabel: 'Markdown' };
  }

  if (ext === 'csv' || (trimmed.includes(',') && trimmed.includes('\n'))) {
    return { warbands: [parseCsvWarband(trimmed)], sourceLabel: 'CSV' };
  }

  throw new Error('Unsupported file format. Use JSON, Markdown (.md), or CSV (.csv).');
}
