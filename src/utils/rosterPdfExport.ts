import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { HOLDINGS } from '../data/campaignAndScenarios';
import { FACTIONS, ORIGINS, STRONGHOLDS, STRONGHOLD_UPGRADES } from '../data/factions';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import { ARMOURS, ITEMS, MELEE_WEAPONS, RANGED_WEAPONS } from '../data/wargear';
import { localizeText, localizeTrait, type Language } from '../i18n';
import type { OwnedFighter, Warband } from '../types/game';
import {
  calculateWarbandRating,
  getEffectiveStats,
  getFighterDisplayMeleeWeapons,
  getFighterRank,
  getFighterTotalCost,
  getStrongholdLevel,
  getTemplate,
} from './rulesEngine';

const PAGE_H = 841.89;

const COL_WHITE = rgb(0.99, 0.99, 0.99);
const COL_SUBHEADER = rgb(0.865, 0.865, 0.865);
const COL_DARK = rgb(0.06, 0.06, 0.06);
const COL_INK = rgb(0.1, 0.09, 0.09);
const COL_MUTED = rgb(0.32, 0.3, 0.28);
const COL_ACCENT = rgb(0.55, 0.14, 0.12);

function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ');
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitizeWinAnsi(text).replace(/\r/g, '').trim();
  if (!clean) return [];
  const paragraphs = clean.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        current = next;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function coverRect(
  page: PDFPage,
  x: number,
  yTop: number,
  w: number,
  h: number,
  color = COL_WHITE
) {
  page.drawRectangle({
    x,
    y: PAGE_H - yTop - h,
    width: w,
    height: h,
    color,
  });
}

function drawTextTop(
  page: PDFPage,
  text: string,
  x: number,
  yTop: number,
  font: PDFFont,
  size: number,
  color = COL_INK
) {
  const safe = sanitizeWinAnsi(text);
  if (!safe) return;
  page.drawText(safe, {
    x,
    y: PAGE_H - yTop - size,
    font,
    size,
    color,
  });
}

function drawCenteredTextTop(
  page: PDFPage,
  text: string,
  x: number,
  yTop: number,
  w: number,
  font: PDFFont,
  size: number,
  color = COL_INK
) {
  const safe = sanitizeWinAnsi(text);
  if (!safe) return;
  const tw = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, {
    x: x + Math.max(0, (w - tw) / 2),
    y: PAGE_H - yTop - size,
    font,
    size,
    color,
  });
}

function drawDotTop(page: PDFPage, cx: number, cyTop: number, r: number, color = COL_ACCENT) {
  page.drawCircle({
    x: cx,
    y: PAGE_H - cyTop,
    size: r,
    color,
  });
}

export async function generateWarbandRosterPdf(
  warband: Warband,
  lang: Language,
  templateBytes?: Uint8Array
): Promise<Uint8Array> {
  let rawTemplate = templateBytes;
  if (!rawTemplate) {
    const res = await fetch('/warband-roster-template.pdf');
    if (!res.ok) {
      throw new Error(`Failed to load PDF template (${res.status})`);
    }
    rawTemplate = new Uint8Array(await res.arrayBuffer());
  }

  const doc = await PDFDocument.load(rawTemplate);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontSerifBold = await doc.embedFont(StandardFonts.TimesRomanBold);

  const es = lang === 'es';
  const loc = (txt: string) => localizeText(txt, lang);
  const locTr = (tr: string) => localizeTrait(tr, lang);
  const silverUnit = es ? 'p' : 's';

  const faction = FACTIONS.find((f) => f.id === warband.factionId);
  const origin = ORIGINS.find((o) => o.id === warband.originId);
  const stronghold = STRONGHOLDS[warband.strongholdId];
  const shLevel = getStrongholdLevel(warband.battlesFought);
  const wr = calculateWarbandRating(warband);
  const allSpells = Object.values(SPELL_LORES).flatMap((l) => l.spells);

  // ===========================================================================
  // PAGE 1: OFFICIAL WARBAND SHEET OVERLAY
  // ===========================================================================
  const pages = doc.getPages();
  const p1 = pages[0];

  if (es) {
    // Translate official English labels on Page 1
    coverRect(p1, 48, 44, 224, 38, COL_WHITE);
    drawTextTop(p1, 'Nombre de la Banda:', 50, 52, fontSerifBold, 20, COL_INK);

    coverRect(p1, 52, 115, 80, 30, COL_WHITE);
    drawTextTop(p1, 'Facción:', 55, 121, fontSerifBold, 17, COL_INK);

    coverRect(p1, 320, 115, 76, 30, COL_WHITE);
    drawTextTop(p1, 'Origen:', 324, 121, fontSerifBold, 17, COL_INK);

    coverRect(p1, 52, 165, 68, 28, COL_WHITE);
    drawTextTop(p1, 'Alijo:', 55, 169, fontSerifBold, 17, COL_INK);

    coverRect(p1, 44, 245, 88, 21, COL_DARK);
    drawCenteredTextTop(p1, 'Frascos de Sanguijuelas', 44, 250, 88, fontBold, 7.2, COL_WHITE);

    coverRect(p1, 336, 170, 190, 32, COL_WHITE);
    drawCenteredTextTop(p1, 'Valoración de Banda', 336, 174, 190, fontSerifBold, 16, COL_INK);

    // Stronghold header & fields
    coverRect(p1, 95, 285, 130, 28, COL_WHITE);
    drawTextTop(p1, 'Bastión', 98, 289, fontSerifBold, 18, COL_INK);
    coverRect(p1, 102, 316, 40, 14, COL_WHITE);
    drawTextTop(p1, 'Nombre:', 104, 318, fontBold, 8.5, COL_INK);
    coverRect(p1, 102, 332, 30, 13, COL_WHITE);
    drawTextTop(p1, 'Tipo:', 104, 334, fontBold, 8, COL_INK);

    // Stronghold level table headers & rows
    coverRect(p1, 46, 361, 52, 14, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Nivel', 46, 364, 52, fontBold, 8, COL_INK);
    coverRect(p1, 104, 361, 120, 14, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Ingresos', 104, 364, 120, fontBold, 8, COL_INK);
    coverRect(p1, 228, 361, 96, 14, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Mejoras', 228, 364, 96, fontBold, 8, COL_INK);

    // Replace "1st / 2nd / 3rd" and "silver" with Spanish in Stronghold table
    const shRowY = [377, 392, 407];
    ['1.º', '2.º', '3.º'].forEach((lvlLbl, idx) => {
      coverRect(p1, 46, shRowY[idx], 52, 12, COL_WHITE);
      drawCenteredTextTop(p1, lvlLbl, 46, shRowY[idx] + 2, 52, fontRegular, 7.5, COL_INK);
      coverRect(p1, 104, shRowY[idx], 120, 12, COL_WHITE);
      drawCenteredTextTop(p1, `${idx + 3}d6x5 plata`, 104, shRowY[idx] + 2, 120, fontRegular, 7.5, COL_INK);
    });

    // Upgrades & Tracker headers
    coverRect(p1, 355, 286, 135, 12, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Mejoras', 355, 287, 135, fontBold, 8, COL_INK);
    coverRect(p1, 349, 300, 75, 14, COL_WHITE);
    drawTextTop(p1, '1.ª Mejora:', 350, 302, fontBold, 8, COL_INK);
    coverRect(p1, 349, 360, 75, 15, COL_WHITE);
    drawTextTop(p1, '2.ª Mejora:', 350, 362, fontBold, 8, COL_INK);

    coverRect(p1, 507, 286, 43, 12, COL_DARK);
    drawCenteredTextTop(p1, 'Reg.', 507, 287, 43, fontBold, 7.5, COL_WHITE);

    // Holdings title & headers
    coverRect(p1, 245, 435, 105, 30, COL_WHITE);
    drawCenteredTextTop(p1, 'Posesiones', 245, 440, 105, fontSerifBold, 18, COL_INK);

    coverRect(p1, 70, 479, 95, 15, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Nombre', 70, 482, 95, fontBold, 8.5, COL_INK);
    coverRect(p1, 240, 479, 60, 15, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Tipo', 240, 482, 60, fontBold, 8.5, COL_INK);
    coverRect(p1, 360, 479, 55, 15, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Ingresos', 360, 482, 55, fontBold, 8.5, COL_INK);
    coverRect(p1, 465, 479, 55, 15, COL_SUBHEADER);
    drawCenteredTextTop(p1, 'Notas', 465, 482, 55, fontBold, 8.5, COL_INK);

    // Notes title
    coverRect(p1, 54, 675, 92, 30, COL_WHITE);
    drawTextTop(p1, 'Notas...', 57, 680, fontSerifBold, 17, COL_INK);
  }

  // Fill Page 1 Data
  drawTextTop(p1, warband.name, es ? 245 : 276, 56, fontBold, 15, COL_ACCENT);
  drawTextTop(
    p1,
    faction ? loc(faction.name) : warband.factionId,
    es ? 124 : 138,
    125,
    fontBold,
    11,
    COL_INK
  );
  drawTextTop(
    p1,
    origin ? loc(origin.name) : warband.originId,
    es ? 388 : 400,
    125,
    fontBold,
    11,
    COL_INK
  );

  // Stash silver + items
  drawTextTop(p1, `${warband.silver}${silverUnit}`, 124, 172, fontBold, 13, COL_ACCENT);
  const stashNames = warband.stash.map((s) => {
    if (s.customName) return s.customName;
    const w =
      MELEE_WEAPONS[s.refId] || RANGED_WEAPONS[s.refId] || ARMOURS[s.refId] || ITEMS[s.refId];
    return w ? loc(w.name) : s.refId;
  });
  if (stashNames.length > 0) {
    wrapText(stashNames.join(', '), fontRegular, 8, 224)
      .slice(0, 4)
      .forEach((ln, idx) => {
        drawTextTop(p1, ln, 54, 197 + idx * 10.5, fontRegular, 8, COL_MUTED);
      });
  }

  // Jars of Canal Leeches
  drawCenteredTextTop(p1, String(warband.jarsOfLeeches), 135, 250, 148, fontBold, 11, COL_INK);

  // Warband Rating
  drawCenteredTextTop(p1, String(wr), 312, 212, 238, fontBold, 26, COL_ACCENT);
  drawCenteredTextTop(
    p1,
    es
      ? `${warband.fighters.length} combatientes · ${warband.battlesFought} batallas`
      : `${warband.fighters.length} fighters · ${warband.battlesFought} battles`,
    312,
    250,
    238,
    fontRegular,
    8.5,
    COL_MUTED
  );

  // Stronghold Name & Type
  drawTextTop(
    p1,
    stronghold ? loc(stronghold.name) : warband.strongholdId,
    es ? 145 : 144,
    318,
    fontBold,
    9.5,
    COL_INK
  );
  drawTextTop(
    p1,
    es
      ? `Nivel ${shLevel.level} (${shLevel.incomeExpr}${silverUnit})`
      : `Level ${shLevel.level} (${shLevel.incomeExpr}${silverUnit})`,
    es ? 132 : 134,
    334,
    fontRegular,
    8.5,
    COL_MUTED
  );

  // Stronghold Upgrades
  const upgList = STRONGHOLD_UPGRADES.filter((u) => u.factionId === warband.factionId);
  const upg1 = upgList.find((u) => u.id === warband.strongholdUpgradeIds[0]);
  const upg2 = upgList.find((u) => u.id === warband.strongholdUpgradeIds[1]);
  if (upg1) {
    drawTextTop(p1, loc(upg1.name), 350, 315, fontBold, 8.5, COL_ACCENT);
    wrapText(upg1.ruleDescription, fontRegular, 6.8, 128)
      .slice(0, 3)
      .forEach((ln, i) => drawTextTop(p1, ln, 350, 326 + i * 8.5, fontRegular, 6.8, COL_MUTED));
  }
  if (upg2) {
    drawTextTop(p1, loc(upg2.name), 350, 371, fontBold, 8.5, COL_ACCENT);
    wrapText(upg2.ruleDescription, fontRegular, 6.8, 128)
      .slice(0, 3)
      .forEach((ln, i) => drawTextTop(p1, ln, 350, 382 + i * 8.5, fontRegular, 6.8, COL_MUTED));
  }

  // Stronghold Tracker circles (8 circles)
  const trackerCount = Math.min(8, warband.battlesFought);
  for (let i = 0; i < trackerCount; i++) {
    drawDotTop(p1, 528.5, 309 + i * 13.5, 3.6, COL_ACCENT);
  }

  // Holdings rows (1-5)
  const holdingRowY = [511, 543, 574.5, 606, 638];
  for (let i = 0; i < 5; i++) {
    const owned = warband.holdings[i];
    const tpl = owned ? HOLDINGS.find((h) => h.id === owned.holdingId) : undefined;
    if (!tpl) continue;
    const ry = holdingRowY[i];
    drawTextTop(p1, loc(tpl.name), 62, ry + 1, fontBold, 8.2, COL_INK);
    drawTextTop(
      p1,
      tpl.isRansack ? (es ? 'Saqueo' : 'Ransack') : es ? 'Posesión' : 'Holding',
      202,
      ry + 1,
      fontRegular,
      8,
      COL_INK
    );
    const incomeDisplay = tpl.incomeFormula
      ? es
        ? tpl.incomeFormula.replace(/\bsilver\b/gi, 'plata')
        : tpl.incomeFormula
      : '-';
    drawTextTop(
      p1,
      incomeDisplay,
      355,
      ry + 1,
      fontRegular,
      8,
      COL_INK
    );
    const noteText =
      owned?.notes ||
      (tpl.specialRule
        ? `${loc(tpl.specialRule.name)}: ${tpl.specialRule.description}`
        : tpl.description);
    wrapText(noteText, fontRegular, 6.8, 118)
      .slice(0, 3)
      .forEach((ln, li) => {
        drawTextTop(p1, ln, 428, ry - 4 + li * 8.2, fontRegular, 6.8, COL_MUTED);
      });
  }

  // Notes
  if (warband.notes?.trim()) {
    wrapText(warband.notes.trim(), fontRegular, 8.5, 480)
      .slice(0, 8)
      .forEach((ln, idx) => {
        drawTextTop(p1, ln, 56, 712 + idx * 10.5, fontRegular, 8.5, COL_INK);
      });
  }

  // ===========================================================================
  // PAGES 2-4: OFFICIAL FIGHTER CARDS (5 per page)
  // ===========================================================================
  const drawFighterSlot = (page: PDFPage, f: OwnedFighter | null, slot: number) => {
    const dy = slot * 150;

    if (es) {
      // Translate English labels inside this fighter card
      coverRect(page, 46, 44 + dy, 38, 14, COL_WHITE);
      drawTextTop(page, 'Nombre:', 48, 46 + dy, fontBold, 8.5, COL_INK);
      coverRect(page, 46, 61 + dy, 28, 12, COL_WHITE);
      drawTextTop(page, 'Tipo:', 48, 62 + dy, fontBold, 8, COL_INK);

      coverRect(page, 278, 46 + dy, 30, 12, COL_WHITE);
      drawTextTop(page, 'Coste:', 280, 47 + dy, fontBold, 8, COL_INK);
      coverRect(page, 278, 87 + dy, 26, 12, COL_WHITE);
      drawTextTop(page, 'EXP:', 280, 88 + dy, fontBold, 8, COL_INK);

      coverRect(page, 338, 46 + dy, 165, 13, COL_WHITE);
      drawTextTop(page, 'Equipo, Hechizos, Habilidades, Lesiones:', 340, 47 + dy, fontBold, 7.5, COL_INK);

      // Stats dark bar
      coverRect(page, 52, 95 + dy, 220, 16, COL_DARK);
      const esStats = ['Mov', 'Filo', 'Arco', 'Arm', 'Ini', 'Vol', 'Vid'];
      const statCenters = [68, 105, 138, 171, 200, 230, 261];
      esStats.forEach((lbl, idx) => {
        drawCenteredTextTop(page, lbl, statCenters[idx] - 14, 98 + dy, 28, fontBold, 7.8, COL_WHITE);
      });

      // Weapon table header
      coverRect(page, 48, 129 + dy, 435, 14, COL_SUBHEADER);
      drawCenteredTextTop(page, 'Arma', 48, 132 + dy, 95, fontBold, 7.8, COL_INK);
      drawCenteredTextTop(page, 'Alc', 143, 132 + dy, 33, fontBold, 7.8, COL_INK);
      drawCenteredTextTop(page, 'Atq', 176, 132 + dy, 32, fontBold, 7.8, COL_INK);
      drawCenteredTextTop(page, 'Pen.', 208, 132 + dy, 34, fontBold, 7.8, COL_INK);
      drawCenteredTextTop(page, 'Daño', 242, 132 + dy, 36, fontBold, 7.8, COL_INK);
      drawCenteredTextTop(page, 'Crít', 278, 132 + dy, 34, fontBold, 7.8, COL_INK);
      drawCenteredTextTop(page, 'Rasgos del Arma', 312, 132 + dy, 170, fontBold, 7.8, COL_INK);

      // Black Rot dark label
      coverRect(page, 502, 126 + dy, 46, 18, COL_DARK);
      drawCenteredTextTop(page, 'Putref.', 502, 130 + dy, 46, fontBold, 7.2, COL_WHITE);
    }

    if (!f) return;
    const tpl = getTemplate(f.templateId);
    if (!tpl) return;

    // Name & Type
    drawTextTop(page, f.customName || loc(tpl.name), 88, 46 + dy, fontBold, 9.5, COL_ACCENT);
    drawTextTop(
      page,
      `${loc(tpl.name)} (${loc(tpl.role)})`,
      75,
      62 + dy,
      fontRegular,
      8,
      COL_MUTED
    );

    // Stats values
    const eff = getEffectiveStats(f);
    const statVals = [
      eff.move,
      eff.blade ? `${eff.blade}+` : '-',
      eff.bow ? `${eff.bow}+` : '-',
      eff.armour ? `${eff.armour}+` : '-',
      String(eff.initiative),
      String(eff.willpower),
      String(eff.life),
    ];
    const statCenters = [68, 105, 138, 171, 200, 230, 261];
    statVals.forEach((val, idx) => {
      drawCenteredTextTop(page, val, statCenters[idx] - 14, 113 + dy, 28, fontBold, 8.8, COL_INK);
    });

    // Cost & Exp
    drawCenteredTextTop(
      page,
      `${getFighterTotalCost(f, warband)}${silverUnit}`,
      280,
      63 + dy,
      48,
      fontBold,
      10,
      COL_ACCENT
    );
    const rank = getFighterRank(f.experience);
    drawCenteredTextTop(
      page,
      `${f.experience} (R${rank})`,
      280,
      103 + dy,
      48,
      fontBold,
      8.5,
      COL_INK
    );

    // Wargear, Spells, Skills, Injuries
    const parts: string[] = [];
    if (f.armourId && ARMOURS[f.armourId]) parts.push(loc(ARMOURS[f.armourId].name));
    if (f.itemIds.length > 0) {
      parts.push(f.itemIds.map((id) => loc(ITEMS[id]?.name ?? id)).join(', '));
    }
    if (f.skillIds.length > 0) {
      const skNames = f.skillIds.map((id) => {
        const sk = SKILLS.find((s) => s.id === id);
        return sk ? loc(sk.name) : id;
      });
      parts.push(`${es ? 'Hab.' : 'Skills'}: ${skNames.join(', ')}`);
    }
    if (f.signatureSpellIds.length > 0) {
      const spNames = f.signatureSpellIds.map((id) => {
        const sp = allSpells.find((s) => s.id === id);
        return sp ? loc(sp.name) : id;
      });
      parts.push(`${es ? 'Hech.' : 'Spells'}: ${spNames.join(', ')}`);
    }
    if (f.injuries.length > 0) {
      parts.push(
        `${es ? 'Lesiones' : 'Injuries'}: ${f.injuries
          .map((inj) => `${loc(inj.name)}${inj.permanent ? (es ? ' (Perm.)' : ' (Perm)') : ''}`)
          .join(', ')}`
      );
    }
    if (parts.length > 0) {
      wrapText(parts.join(' · '), fontRegular, 7.2, 204)
        .slice(0, 6)
        .forEach((ln, idx) => {
          drawTextTop(page, ln, 340, 61 + dy + idx * 9.5, fontRegular, 7.2, COL_INK);
        });
    }

    // Weapons (up to 3 rows)
    const weapons = [
      ...getFighterDisplayMeleeWeapons(f).map((w) => ({ ...w, range: '-' })),
      ...(f.rangedId && RANGED_WEAPONS[f.rangedId] ? [RANGED_WEAPONS[f.rangedId]] : []),
    ];
    for (let r = 0; r < Math.min(3, weapons.length); r++) {
      const wp = weapons[r];
      const ry = 148 + dy + r * 12.2;
      drawTextTop(page, loc(wp.name), 50, ry, fontBold, 7, COL_INK);
      drawCenteredTextTop(page, wp.range || '-', 143, ry, 33, fontRegular, 7, COL_INK);
      drawCenteredTextTop(page, wp.attacks, 176, ry, 32, fontRegular, 7, COL_INK);
      drawCenteredTextTop(page, wp.rend, 208, ry, 34, fontRegular, 7, COL_INK);
      drawCenteredTextTop(page, wp.damage, 242, ry, 36, fontRegular, 7, COL_INK);
      drawCenteredTextTop(page, wp.critDamage, 278, ry, 34, fontRegular, 7, COL_INK);
      const traitStr = wp.traits.map((tr) => locTr(tr)).join(', ');
      const tLine = wrapText(traitStr, fontRegular, 6.5, 170)[0] ?? '';
      drawTextTop(page, tLine, 315, ry, fontRegular, 6.5, COL_MUTED);
    }

    // Black Rot circles (official template has 3 circles on the right; if 4, draw 4th indicator)
    const rotCentersY = [148.5, 161, 173.5];
    for (let c = 0; c < Math.min(3, f.blackRot); c++) {
      drawDotTop(page, 525, rotCentersY[c] + dy, 3.6, COL_ACCENT);
    }
    if (f.blackRot >= 4) {
      drawTextTop(page, '4/4', 518, 179 + dy, fontBold, 6.5, COL_ACCENT);
    }
  };

  // Fill pages 2..4 (up to 15 fighters, matching the 3 fighter pages in the official PDF)
  for (let pIdx = 1; pIdx < pages.length; pIdx++) {
    const fp = pages[pIdx];
    for (let slot = 0; slot < 5; slot++) {
      const f = warband.fighters[(pIdx - 1) * 5 + slot] ?? null;
      drawFighterSlot(fp, f, slot);
    }
  }

  return doc.save();
}
