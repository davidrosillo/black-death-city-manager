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

// A4 Portrait in PDF points (595.28 x 841.89)
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 28;
const CONTENT_W = PAGE_W - MARGIN * 2;

const COL_PARCHMENT = rgb(0.955, 0.945, 0.925);
const COL_CARD_BG = rgb(0.985, 0.98, 0.968);
const COL_HEADER_BG = rgb(0.14, 0.13, 0.12);
const COL_SUBHEADER_BG = rgb(0.86, 0.85, 0.83);
const COL_INK = rgb(0.11, 0.1, 0.09);
const COL_MUTED = rgb(0.38, 0.36, 0.34);
const COL_BORDER = rgb(0.16, 0.15, 0.14);
const COL_ACCENT = rgb(0.54, 0.16, 0.14);
const COL_WHITE = rgb(0.99, 0.99, 0.99);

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

function drawBox(
  page: PDFPage,
  x: number,
  yTop: number,
  w: number,
  h: number,
  fill = COL_CARD_BG,
  border = COL_BORDER,
  borderWidth = 1
) {
  page.drawRectangle({
    x,
    y: PAGE_H - yTop - h,
    width: w,
    height: h,
    color: fill,
    borderColor: border,
    borderWidth,
  });
}

function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ');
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

function drawCircleTop(
  page: PDFPage,
  cx: number,
  cyTop: number,
  r: number,
  filled: boolean
) {
  page.drawCircle({
    x: cx,
    y: PAGE_H - cyTop,
    size: r,
    color: filled ? COL_ACCENT : COL_WHITE,
    borderColor: COL_BORDER,
    borderWidth: 1.1,
  });
}

export async function generateWarbandRosterPdf(warband: Warband, lang: Language): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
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
  // PAGE 1: WARBAND SHEET
  // ===========================================================================
  const p1 = doc.addPage([PAGE_W, PAGE_H]);
  p1.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: COL_PARCHMENT });

  let y = MARGIN;

  // Warband Name box
  drawBox(p1, MARGIN, y, CONTENT_W, 46);
  drawTextTop(
    p1,
    es ? 'Nombre de la Banda:' : 'Warband Name:',
    MARGIN + 10,
    y + 7,
    fontSerifBold,
    13,
    COL_INK
  );
  drawTextTop(p1, warband.name, MARGIN + 150, y + 7, fontBold, 14, COL_ACCENT);
  drawTextTop(
    p1,
    'Black Death City v1.21',
    MARGIN + CONTENT_W - 115,
    y + 10,
    fontRegular,
    8.5,
    COL_MUTED
  );
  y += 54;

  // Faction & Origin
  const halfW = (CONTENT_W - 10) / 2;
  drawBox(p1, MARGIN, y, halfW, 34);
  drawTextTop(p1, es ? 'Facción:' : 'Faction:', MARGIN + 10, y + 6, fontSerifBold, 11);
  drawTextTop(p1, faction ? loc(faction.name) : warband.factionId, MARGIN + 65, y + 7, fontBold, 11);

  drawBox(p1, MARGIN + halfW + 10, y, halfW, 34);
  drawTextTop(p1, es ? 'Origen:' : 'Origin:', MARGIN + halfW + 20, y + 6, fontSerifBold, 11);
  drawTextTop(
    p1,
    origin ? loc(origin.name) : warband.originId,
    MARGIN + halfW + 72,
    y + 7,
    fontBold,
    11
  );
  y += 42;

  // Stash & Warband Rating
  drawBox(p1, MARGIN, y, halfW, 92);
  drawTextTop(p1, es ? 'Alijo:' : 'Stash:', MARGIN + 10, y + 6, fontSerifBold, 12);
  drawTextTop(
    p1,
    `${warband.silver}${silverUnit}`,
    MARGIN + 58,
    y + 7,
    fontBold,
    12,
    COL_ACCENT
  );

  const stashNames = warband.stash.map((s) => {
    if (s.customName) return s.customName;
    const w =
      MELEE_WEAPONS[s.refId] ||
      RANGED_WEAPONS[s.refId] ||
      ARMOURS[s.refId] ||
      ITEMS[s.refId];
    return w ? loc(w.name) : s.refId;
  });
  const stashLines = wrapText(
    stashNames.length > 0 ? stashNames.join(', ') : es ? '(Sin objetos en el alijo)' : '(No stored items)',
    fontRegular,
    8.5,
    halfW - 20
  );
  stashLines.slice(0, 3).forEach((ln, idx) => {
    drawTextTop(p1, ln, MARGIN + 10, y + 25 + idx * 11, fontRegular, 8.5, COL_MUTED);
  });

  // Jars of Canal Leeches bar at bottom of Stash box
  drawBox(p1, MARGIN, y + 70, 145, 22, COL_HEADER_BG);
  drawTextTop(
    p1,
    es ? 'Frascos de sanguijuelas' : 'Jars of Canal Leeches',
    MARGIN + 6,
    y + 76,
    fontBold,
    8.5,
    COL_WHITE
  );
  drawBox(p1, MARGIN + 145, y + 70, halfW - 145, 22, COL_CARD_BG);
  drawCenteredTextTop(
    p1,
    String(warband.jarsOfLeeches),
    MARGIN + 145,
    y + 75,
    halfW - 145,
    fontBold,
    11
  );

  // Warband Rating box
  drawBox(p1, MARGIN + halfW + 10, y, halfW, 92);
  drawCenteredTextTop(
    p1,
    es ? 'Valoración de Banda' : 'Warband Rating',
    MARGIN + halfW + 10,
    y + 8,
    halfW,
    fontSerifBold,
    13
  );
  drawCenteredTextTop(
    p1,
    String(wr),
    MARGIN + halfW + 10,
    y + 34,
    halfW,
    fontBold,
    26,
    COL_ACCENT
  );
  drawCenteredTextTop(
    p1,
    es
      ? `${warband.fighters.length} guerreros · ${warband.battlesFought} batallas`
      : `${warband.fighters.length} fighters · ${warband.battlesFought} battles`,
    MARGIN + halfW + 10,
    y + 70,
    halfW,
    fontRegular,
    9,
    COL_MUTED
  );
  y += 102;

  // Stronghold Section
  const shH = 128;
  const leftShW = 295;
  const trackerW = 46;
  const upgW = CONTENT_W - leftShW - trackerW;

  drawBox(p1, MARGIN, y, leftShW, shH);
  drawTextTop(p1, es ? 'Bastión' : 'Stronghold', MARGIN + 10, y + 6, fontSerifBold, 14);
  drawTextTop(
    p1,
    `${es ? 'Nombre:' : 'Name:'} ${stronghold ? loc(stronghold.name) : warband.strongholdId}`,
    MARGIN + 10,
    y + 26,
    fontBold,
    9.5
  );
  drawTextTop(
    p1,
    `${es ? 'Nivel:' : 'Level:'} ${shLevel.level} (${shLevel.incomeExpr}${silverUnit})`,
    MARGIN + 10,
    y + 40,
    fontRegular,
    8.5,
    COL_MUTED
  );

  // Stronghold level table
  const tblY = y + 58;
  const colL = 70;
  const colI = 135;
  const colU = leftShW - colL - colI;
  drawBox(p1, MARGIN, tblY, colL, 16, COL_SUBHEADER_BG);
  drawBox(p1, MARGIN + colL, tblY, colI, 16, COL_SUBHEADER_BG);
  drawBox(p1, MARGIN + colL + colI, tblY, colU, 16, COL_SUBHEADER_BG);
  drawCenteredTextTop(p1, es ? 'Nivel' : 'Level', MARGIN, tblY + 4, colL, fontBold, 8);
  drawCenteredTextTop(p1, es ? 'Ingresos' : 'Income', MARGIN + colL, tblY + 4, colI, fontBold, 8);
  drawCenteredTextTop(p1, es ? 'Mejoras' : 'Upgrades', MARGIN + colL + colI, tblY + 4, colU, fontBold, 8);

  const shRows = es
    ? [
        ['1.º', '3d6×5 plata', '0'],
        ['2.º', '4d6×5 plata', '1'],
        ['3.º', '5d6×5 plata', '2'],
      ]
    : [
        ['1st', '3d6×5 silver', '0'],
        ['2nd', '4d6×5 silver', '1'],
        ['3rd', '5d6×5 silver', '2'],
      ];
  shRows.forEach((r, idx) => {
    const ry = tblY + 16 + idx * 18;
    const isCur = shLevel.level === idx + 1;
    const bg = isCur ? rgb(0.95, 0.91, 0.85) : COL_CARD_BG;
    drawBox(p1, MARGIN, ry, colL, 18, bg);
    drawBox(p1, MARGIN + colL, ry, colI, 18, bg);
    drawBox(p1, MARGIN + colL + colI, ry, colU, 18, bg);
    drawCenteredTextTop(p1, r[0], MARGIN, ry + 5, colL, isCur ? fontBold : fontRegular, 8);
    drawCenteredTextTop(p1, r[1], MARGIN + colL, ry + 5, colI, isCur ? fontBold : fontRegular, 8);
    drawCenteredTextTop(p1, r[2], MARGIN + colL + colI, ry + 5, colU, isCur ? fontBold : fontRegular, 8);
  });

  // Upgrades column
  const upgX = MARGIN + leftShW;
  drawBox(p1, upgX, y, upgW, 16, COL_SUBHEADER_BG);
  drawCenteredTextTop(p1, es ? 'Mejoras' : 'Upgrades', upgX, y + 4, upgW, fontBold, 8.5);
  const upgList = STRONGHOLD_UPGRADES.filter((u) => u.factionId === warband.factionId);
  const upg1 = upgList.find((u) => u.id === warband.strongholdUpgradeIds[0]);
  const upg2 = upgList.find((u) => u.id === warband.strongholdUpgradeIds[1]);

  drawBox(p1, upgX, y + 16, upgW, 56, COL_CARD_BG);
  drawTextTop(p1, es ? '1.ª Mejora:' : '1st Upgrade:', upgX + 6, y + 20, fontBold, 8.5);
  if (upg1) {
    drawTextTop(p1, loc(upg1.name), upgX + 6, y + 32, fontBold, 8.5, COL_ACCENT);
    wrapText(upg1.ruleDescription, fontRegular, 7, upgW - 12)
      .slice(0, 2)
      .forEach((ln, i) => drawTextTop(p1, ln, upgX + 6, y + 43 + i * 9, fontRegular, 7, COL_MUTED));
  }

  drawBox(p1, upgX, y + 72, upgW, 56, COL_CARD_BG);
  drawTextTop(p1, es ? '2.ª Mejora:' : '2nd Upgrade:', upgX + 6, y + 76, fontBold, 8.5);
  if (upg2) {
    drawTextTop(p1, loc(upg2.name), upgX + 6, y + 88, fontBold, 8.5, COL_ACCENT);
    wrapText(upg2.ruleDescription, fontRegular, 7, upgW - 12)
      .slice(0, 2)
      .forEach((ln, i) => drawTextTop(p1, ln, upgX + 6, y + 99 + i * 9, fontRegular, 7, COL_MUTED));
  }

  // Tracker column (8 circles)
  const trX = upgX + upgW;
  drawBox(p1, trX, y, trackerW, 16, COL_HEADER_BG);
  drawCenteredTextTop(p1, es ? 'Reg.' : 'Tracker', trX, y + 4, trackerW, fontBold, 7.5, COL_WHITE);
  drawBox(p1, trX, y + 16, trackerW, shH - 16, COL_CARD_BG);
  for (let i = 0; i < 8; i++) {
    drawCircleTop(p1, trX + trackerW / 2, y + 26 + i * 13, 4.3, i < warband.battlesFought);
  }
  y += shH + 12;

  // Holdings Section (5 rows)
  drawBox(p1, MARGIN, y, CONTENT_W, 24, COL_CARD_BG);
  drawCenteredTextTop(p1, es ? 'Posesiones' : 'Holdings', MARGIN, y + 5, CONTENT_W, fontSerifBold, 14);
  y += 24;

  const hCols = [145, 95, 75, CONTENT_W - 315];
  const hHeaders = es
    ? ['Nombre de la Posesión', 'Tipo', 'Ingresos', 'Notas']
    : ['Holding Name', 'Type', 'Income', 'Notes'];
  let hx = MARGIN;
  hHeaders.forEach((hd, idx) => {
    drawBox(p1, hx, y, hCols[idx], 20, COL_SUBHEADER_BG);
    drawCenteredTextTop(p1, hd, hx, y + 6, hCols[idx], fontBold, 8.5);
    hx += hCols[idx];
  });
  y += 20;

  for (let i = 0; i < 5; i++) {
    const owned = warband.holdings[i];
    const tpl = owned ? HOLDINGS.find((h) => h.id === owned.holdingId) : undefined;
    const rowH = 30;
    let cx = MARGIN;
    hCols.forEach((cw) => {
      drawBox(p1, cx, y, cw, rowH, COL_CARD_BG);
      cx += cw;
    });
    drawTextTop(p1, `${i + 1}.`, MARGIN + 5, y + 10, fontBold, 8.5);
    if (tpl) {
      drawTextTop(p1, loc(tpl.name), MARGIN + 18, y + 10, fontBold, 8.5);
      drawTextTop(
        p1,
        tpl.isRansack ? (es ? 'Saqueo' : 'Ransack') : es ? 'Posesión' : 'Holding',
        MARGIN + hCols[0] + 6,
        y + 10,
        fontRegular,
        8
      );
      drawTextTop(
        p1,
        tpl.incomeFormula ? `${tpl.incomeFormula}${silverUnit}` : '-',
        MARGIN + hCols[0] + hCols[1] + 6,
        y + 10,
        fontRegular,
        8
      );
      const noteText =
        owned?.notes ||
        (tpl.specialRule ? `${loc(tpl.specialRule.name)}: ${tpl.specialRule.description}` : tpl.description);
      const noteLines = wrapText(noteText, fontRegular, 7, hCols[3] - 10);
      noteLines.slice(0, 2).forEach((ln, li) => {
        drawTextTop(p1, ln, MARGIN + hCols[0] + hCols[1] + hCols[2] + 5, y + 6 + li * 9, fontRegular, 7, COL_MUTED);
      });
    }
    y += rowH;
  }
  y += 12;

  // Notes... box (remaining height)
  const notesH = Math.max(85, PAGE_H - MARGIN - y);
  drawBox(p1, MARGIN, y, CONTENT_W, notesH);
  drawTextTop(p1, es ? 'Notas...' : 'Notes...', MARGIN + 10, y + 7, fontSerifBold, 13);
  const noteText = warband.notes?.trim() || '';
  if (noteText) {
    wrapText(noteText, fontRegular, 8.5, CONTENT_W - 20)
      .slice(0, Math.floor((notesH - 28) / 11))
      .forEach((ln, idx) => {
        drawTextTop(p1, ln, MARGIN + 10, y + 26 + idx * 11, fontRegular, 8.5, COL_INK);
      });
  }

  // ===========================================================================
  // FIGHTER PAGES (5 fighters per page, matching roster template)
  // ===========================================================================
  const drawFighterCard = (page: PDFPage, f: OwnedFighter | null, topY: number) => {
    const cardH = 148;
    drawBox(page, MARGIN, topY, CONTENT_W, cardH);

    const leftW = 212;
    const midW = 54;
    const rightW = CONTENT_W - leftW - midW;

    // Top-left: Name & Type
    drawBox(page, MARGIN, topY, leftW, 42, COL_CARD_BG);
    const tpl = f ? getTemplate(f.templateId) : undefined;
    drawTextTop(page, es ? 'Nombre:' : 'Name:', MARGIN + 6, topY + 5, fontBold, 8.5);
    if (f && tpl) {
      drawTextTop(
        page,
        f.customName || loc(tpl.name),
        MARGIN + (es ? 48 : 40),
        topY + 5,
        fontBold,
        9,
        COL_ACCENT
      );
    }
    drawTextTop(page, es ? 'Tipo:' : 'Type:', MARGIN + 6, topY + 20, fontBold, 8);
    if (f && tpl) {
      drawTextTop(
        page,
        `${loc(tpl.name)} (${loc(tpl.role)})`,
        MARGIN + (es ? 34 : 32),
        topY + 20,
        fontRegular,
        8,
        COL_MUTED
      );
    }

    // Stats bar
    const statsY = topY + 42;
    const statLabels = es
      ? ['Mov.', 'Filo', 'Arco', 'Arm.', 'Ini.', 'Vol.', 'Vid.']
      : ['Mv', 'Bl', 'Bw', 'Ar', 'In', 'Wl', 'Lf'];
    const sw = leftW / 7;
    const eff = f ? getEffectiveStats(f) : null;
    const statVals = eff
      ? [
          eff.move,
          eff.blade ? `${eff.blade}+` : '-',
          eff.bow ? `${eff.bow}+` : '-',
          eff.armour ? `${eff.armour}+` : '-',
          String(eff.initiative),
          String(eff.willpower),
          String(eff.life),
        ]
      : ['', '', '', '', '', '', ''];

    statLabels.forEach((lbl, idx) => {
      const sx = MARGIN + idx * sw;
      drawBox(page, sx, statsY, sw, 14, COL_HEADER_BG);
      drawCenteredTextTop(page, lbl, sx, statsY + 3, sw, fontBold, 7.5, COL_WHITE);
      drawBox(page, sx, statsY + 14, sw, 17, COL_CARD_BG);
      drawCenteredTextTop(page, statVals[idx], sx, statsY + 18, sw, fontBold, 8.5, COL_INK);
    });

    // Cost & Exp boxes
    const midX = MARGIN + leftW;
    drawBox(page, midX, topY, midW, 36.5, COL_CARD_BG);
    drawTextTop(page, es ? 'Coste:' : 'Cost:', midX + 4, topY + 4, fontBold, 7.5);
    if (f) {
      drawCenteredTextTop(
        page,
        `${getFighterTotalCost(f, warband)}${silverUnit}`,
        midX,
        topY + 17,
        midW,
        fontBold,
        9.5,
        COL_ACCENT
      );
    }

    drawBox(page, midX, topY + 36.5, midW, 36.5, COL_CARD_BG);
    drawTextTop(page, es ? 'EXP:' : 'Exp:', midX + 4, topY + 40.5, fontBold, 7.5);
    if (f) {
      const rank = getFighterRank(f.experience);
      drawCenteredTextTop(
        page,
        `${f.experience} (R${rank})`,
        midX,
        topY + 53.5,
        midW,
        fontBold,
        8.5,
        COL_INK
      );
    }

    // Wargear, Spells, Skills, Injuries box
    const rightX = midX + midW;
    drawBox(page, rightX, topY, rightW, 73, COL_CARD_BG);
    drawTextTop(
      page,
      es
        ? 'Equipo, Hechizos, Habilidades, Heridas, etc.:'
        : 'Wargear, Spells, Skills, Injuries, etc:',
      rightX + 6,
      topY + 4,
      fontBold,
      7.5
    );
    if (f && tpl) {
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
          `${es ? 'Heridas' : 'Injuries'}: ${f.injuries
            .map((inj) => `${loc(inj.name)}${inj.permanent ? (es ? ' (Perm.)' : ' (Perm)') : ''}`)
            .join(', ')}`
        );
      }
      const infoLines = wrapText(parts.join(' · '), fontRegular, 7.2, rightW - 12);
      infoLines.slice(0, 5).forEach((ln, idx) => {
        drawTextTop(page, ln, rightX + 6, topY + 16 + idx * 10.5, fontRegular, 7.2, COL_INK);
      });
    }

    // Weapon Table (bottom) + Black Rot tracker
    const wTop = topY + 73;
    const rotW = 54;
    const wtW = CONTENT_W - rotW;
    const wCols = [108, 32, 28, 28, 32, 34, wtW - 262];
    const wHeaders = es
      ? ['Arma', 'Alc.', 'Atq.', 'Perf.', 'Daño', 'Crít.', 'Rasgos del Arma']
      : ['Weapon', 'Rng', 'Atk', 'Rnd', 'Dmg', 'Crit', 'Weapon Traits'];

    let wx = MARGIN;
    wHeaders.forEach((hd, idx) => {
      drawBox(page, wx, wTop, wCols[idx], 15, COL_SUBHEADER_BG);
      drawCenteredTextTop(page, hd, wx, wTop + 4, wCols[idx], fontBold, 7.5);
      wx += wCols[idx];
    });

    const weapons = f
      ? [
          ...getFighterDisplayMeleeWeapons(f).map((w) => ({ ...w, range: '-' })),
          ...(f.rangedId && RANGED_WEAPONS[f.rangedId] ? [RANGED_WEAPONS[f.rangedId]] : []),
        ]
      : [];

    for (let r = 0; r < 3; r++) {
      const ry = wTop + 15 + r * 20;
      const wp = weapons[r];
      let cx = MARGIN;
      wCols.forEach((cw) => {
        drawBox(page, cx, ry, cw, 20, COL_CARD_BG);
        cx += cw;
      });
      if (wp) {
        drawTextTop(page, loc(wp.name), MARGIN + 4, ry + 6, fontBold, 7.3);
        drawCenteredTextTop(page, wp.range || '-', MARGIN + wCols[0], ry + 6, wCols[1], fontRegular, 7.3);
        drawCenteredTextTop(page, wp.attacks, MARGIN + wCols[0] + wCols[1], ry + 6, wCols[2], fontRegular, 7.3);
        drawCenteredTextTop(page, wp.rend, MARGIN + wCols[0] + wCols[1] + wCols[2], ry + 6, wCols[3], fontRegular, 7.3);
        drawCenteredTextTop(page, wp.damage, MARGIN + wCols[0] + wCols[1] + wCols[2] + wCols[3], ry + 6, wCols[4], fontRegular, 7.3);
        drawCenteredTextTop(page, wp.critDamage, MARGIN + wCols[0] + wCols[1] + wCols[2] + wCols[3] + wCols[4], ry + 6, wCols[5], fontRegular, 7.3);
        const traitStr = wp.traits.map((tr) => locTr(tr)).join(', ');
        const tLines = wrapText(traitStr, fontRegular, 6.8, wCols[6] - 8);
        tLines.slice(0, 2).forEach((ln, li) => {
          drawTextTop(page, ln, MARGIN + wCols[0] + wCols[1] + wCols[2] + wCols[3] + wCols[4] + wCols[5] + 4, ry + 3 + li * 8.5, fontRegular, 6.8, COL_MUTED);
        });
      }
    }

    // Black Rot box (4 circles per v1.21)
    const rotX = MARGIN + wtW;
    drawBox(page, rotX, wTop, rotW, 15, COL_HEADER_BG);
    drawCenteredTextTop(page, es ? 'Putref. N.' : 'Black Rot', rotX, wTop + 4, rotW, fontBold, 7.2, COL_WHITE);
    drawBox(page, rotX, wTop + 15, rotW, 60, COL_CARD_BG);
    const rotCount = f?.blackRot ?? 0;
    for (let c = 0; c < 4; c++) {
      drawCircleTop(page, rotX + rotW / 2, wTop + 25 + c * 13, 4.3, c < rotCount);
    }
  };

  const totalFighterPages = Math.max(1, Math.ceil(warband.fighters.length / 5));
  for (let p = 0; p < totalFighterPages; p++) {
    const fp = doc.addPage([PAGE_W, PAGE_H]);
    fp.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: COL_PARCHMENT });
    for (let slot = 0; slot < 5; slot++) {
      const f = warband.fighters[p * 5 + slot] ?? null;
      drawFighterCard(fp, f, MARGIN + slot * 158);
    }
  }

  return doc.save();
}
