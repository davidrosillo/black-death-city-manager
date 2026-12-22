import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Dices,
  Download,
  Edit3,
  FileText,
  Link2,
  Plus,
  Share2,
  Skull,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { FACTIONS, FIGHTER_TEMPLATES, ORIGINS, STRONGHOLDS } from '../data/factions';
import { ARMOURS, ITEMS, MELEE_WEAPONS, RANGED_WEAPONS, WEAPON_TRAITS } from '../data/wargear';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import { STASH_ITEM_DETAILS } from '../data/campaignAndScenarios';
import { useI18n } from '../i18n';
import { generateWarbandRosterPdf } from '../utils/rosterPdfExport';
import { formatWarbandRosterText } from '../utils/rosterTextExport';
import { createShortWarbandLink } from '../utils/warbandShareLink';
import { generateAutomaticWarband } from '../utils/autoWarband';
import { DicePromptModal, type DicePromptRequest } from './DicePromptModal';
import { PhotoWarbandModal } from './PhotoWarbandModal';
import type { FactionId, FighterRole, OwnedFighter, Warband } from '../types/game';
import {
  calculateWarbandRating,
  createNewWarband,
  createStarterFighter,
  generateWarbandName,
  getEffectiveFighterKeywords,
  getEffectiveFighterLimit,
  getEffectiveStats,
  getFighterBaseCost,
  getFighterDisplayMeleeWeapons,
  getFighterDisplayRangedWeapon,
  getFighterRank,
  getFighterTotalCost,
  getStrongholdLevel,
  getTemplate,
  validateWarband,
} from '../utils/rulesEngine';
import { ModalDialog } from './ModalDialog';
import { FighterEditorModal } from './FighterEditorModal';
import type { InspectedRule } from './RuleInspectorModal';

interface RosterViewProps {
  warbands: Warband[];
  activeWarband: Warband;
  onSelectWarband: (id: string) => void;
  onCreateWarband: (wb: Warband) => void;
  onDeleteWarband: (id: string) => void;
  onUpdateWarband: (updater: (wb: Warband) => Warband) => void;
  onOpenExport: () => void;
  onOpenImport: () => void;
  onInspectRule: (rule: InspectedRule) => void;
}

const ROLE_ORDER: FighterRole[] = ['Leader', 'Champion', 'Henchman', 'Brute', 'Beast'];

export const RosterView: React.FC<RosterViewProps> = ({
  warbands,
  activeWarband,
  onSelectWarband,
  onCreateWarband,
  onDeleteWarband,
  onUpdateWarband,
  onOpenExport,
  onOpenImport,
  onInspectRule,
}) => {
  const { lang, t, loc, locTrait } = useI18n();
  const [editingFighterId, setEditingFighterId] = useState<string | null>(null);
  const [editorInitialSection, setEditorInitialSection] = useState<'gear' | 'skills' | 'advances'>('gear');
  const [showAddFighter, setShowAddFighter] = useState(false);
  const [freeRecruitMode, setFreeRecruitMode] = useState(false);
  const [showNewWarbandModal, setShowNewWarbandModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [showStashModal, setShowStashModal] = useState(false);
  const [confirmDeleteFighter, setConfirmDeleteFighter] = useState<OwnedFighter | null>(null);
  const [confirmDeleteWarband, setConfirmDeleteWarband] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [shareTextValue, setShareTextValue] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [shareLinkValue, setShareLinkValue] = useState('');
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [dicePrompt, setDicePrompt] = useState<DicePromptRequest | null>(null);

  const [newName, setNewName] = useState('');
  const [newFaction, setNewFaction] = useState<FactionId>('guild');
  const [newOrigin, setNewOrigin] = useState('swords_for_hire');

  const factionInfo = FACTIONS.find((f) => f.id === activeWarband.factionId);
  const originInfo = ORIGINS.find((o) => o.id === activeWarband.originId);
  const strongholdInfo = STRONGHOLDS[activeWarband.strongholdId];
  const shLevel = getStrongholdLevel(activeWarband.battlesFought);

  const warbandRating = useMemo(() => calculateWarbandRating(activeWarband), [activeWarband]);
  const issues = useMemo(() => validateWarband(activeWarband), [activeWarband]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;

  const editingFighter =
    activeWarband.fighters.find((f) => f.instanceId === editingFighterId) ?? null;

  const factionTemplates = FIGHTER_TEMPLATES.filter((t) => t.factionId === activeWarband.factionId);

  const roleCounts = useMemo(() => {
    const counts: Record<FighterRole, number> = {
      Leader: 0,
      Champion: 0,
      Henchman: 0,
      Brute: 0,
      Beast: 0,
    };
    for (const f of activeWarband.fighters) {
      const tpl = getTemplate(f.templateId);
      const kws = getEffectiveFighterKeywords(f);
      if (kws.includes('Leader')) counts.Leader += 1;
      else if (tpl) {
        if (
          tpl.role === 'Beast' &&
          activeWarband.originId === 'the_hunt_descends' &&
          tpl.id === 'dire_wolf'
        ) {
          // Dire Wolves do not count toward Beasts limit for The Hunt Descends
        } else {
          counts[tpl.role] += 1;
        }
      }
    }
    return counts;
  }, [activeWarband]);

  const finalizeRecruit = (templateId: string, startingXpOverride?: number) => {
    const starter = createStarterFighter(templateId, activeWarband, {
      costOverride: freeRecruitMode ? 0 : undefined,
      rollStartingXp: startingXpOverride === undefined,
    });
    if (startingXpOverride !== undefined) {
      starter.experience = startingXpOverride;
    }
    const cost = freeRecruitMode ? 0 : getFighterTotalCost(starter, activeWarband);
    if (activeWarband.silver < cost) return;

    const recruitedTpl = getTemplate(templateId);
    const isNewLeader = recruitedTpl?.keywords.includes('Leader') ?? false;
    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver - cost,
      fighters: [
        ...(isNewLeader
          ? wb.fighters.map((f) => (f.assumingCommand ? { ...f, assumingCommand: false } : f))
          : wb.fighters),
        starter,
      ],
    }));
    setShowAddFighter(false);
    setEditorInitialSection('gear');
    setEditingFighterId(starter.instanceId);
  };

  const handleRecruitFighter = (templateId: string) => {
    const tpl = getTemplate(templateId);
    if (!tpl) return;
    const xpExpr = tpl.startingExperience.trim().toLowerCase();
    const match = xpExpr.match(/^(\d+)\+(\d*)d6$/);
    if (match) {
      const baseXp = parseInt(match[1], 10);
      const diceCount = match[2] ? parseInt(match[2], 10) : 1;
      setDicePrompt({
        title: `Starting Experience — ${tpl.name}`,
        subtitle: `Roll ${diceCount > 1 ? `${diceCount}d6` : 'd6'} and add to ${baseXp} base XP.`,
        mode: diceCount > 1 ? 'multi_d6' : 'd6',
        diceCount,
        exprLabel: tpl.startingExperience,
        describe: (vals) => {
          const sum = vals.reduce((a, b) => a + b, 0);
          const totalXp = baseXp + sum;
          return `${baseXp} + ${sum} = ${totalXp} XP (Rank ${getFighterRank(totalXp)})`;
        },
        onConfirm: (vals) => {
          const sum = vals.reduce((a, b) => a + b, 0);
          finalizeRecruit(templateId, baseXp + sum);
        },
      });
      return;
    }
    finalizeRecruit(templateId);
  };

  const handleRetireFighter = (fighter: OwnedFighter, moveGearToStash: boolean) => {
    const tpl = getTemplate(fighter.templateId);
    const included = new Set(tpl?.includedWargearIds ?? []);
    onUpdateWarband((wb) => {
      const extraStash = moveGearToStash
        ? [
            ...fighter.meleeIds
              .filter((id) => !included.has(id))
              .map((refId) => ({
                instanceId: `st_${Math.random().toString(36).slice(2, 8)}`,
                kind: 'melee' as const,
                refId,
              })),
            ...(fighter.rangedId && !included.has(fighter.rangedId)
              ? [
                  {
                    instanceId: `st_${Math.random().toString(36).slice(2, 8)}`,
                    kind: 'ranged' as const,
                    refId: fighter.rangedId,
                  },
                ]
              : []),
            ...(fighter.armourId && !included.has(fighter.armourId)
              ? [
                  {
                    instanceId: `st_${Math.random().toString(36).slice(2, 8)}`,
                    kind: 'armour' as const,
                    refId: fighter.armourId,
                  },
                ]
              : []),
            ...fighter.itemIds
              .filter((id) => !included.has(id))
              .map((refId) => ({
                instanceId: `st_${Math.random().toString(36).slice(2, 8)}`,
                kind: (ITEMS[refId]?.isRelic
                  ? 'relic'
                  : ITEMS[refId]?.isCuriosity
                  ? 'curiosity'
                  : 'item') as 'relic' | 'curiosity' | 'item',
                refId,
              })),
          ]
        : [];
      return {
        ...wb,
        stash: [...wb.stash, ...extraStash],
        fighters: wb.fighters.filter((f) => f.instanceId !== fighter.instanceId),
      };
    });
    setConfirmDeleteFighter(null);
  };

  const hasAuctionHouse = activeWarband.holdings.some((h) => h.holdingId === 'auction_house');
  const allSpells = Object.values(SPELL_LORES).flatMap((l) => l.spells);

  return (
    <div className="stack">
      {/* Warband Switcher & Actions */}
      <section className="card" aria-label="Warband selector">
        <div className="row-between">
          <div className="field-group" style={{ flex: 1, minInlineSize: '12rem' }}>
            <label className="field-label" htmlFor="wb-select">
              {t('activeWarband')}
            </label>
            <div className="row-wrap">
              <select
                id="wb-select"
                value={activeWarband.id}
                onChange={(e) => onSelectWarband(e.target.value)}
                style={{ flex: 1 }}
              >
                {warbands.map((wb) => (
                  <option key={wb.id} value={wb.id}>
                    {wb.name} ({FACTIONS.find((f) => f.id === wb.factionId)?.name})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setRenameValue(activeWarband.name);
                  setShowRenameModal(true);
                }}
                title="Rename warband"
                aria-label="Rename warband"
              >
                <Edit3 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="row-wrap" style={{ alignSelf: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setNewName('');
                setNewFaction('guild');
                setNewOrigin('swords_for_hire');
                setShowNewWarbandModal(true);
              }}
            >
              <Plus size={16} aria-hidden="true" /> {t('newWarband')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                setShareTextValue(formatWarbandRosterText(activeWarband, lang));
                setShareCopied(false);
                setShareLinkCopied(false);
                setShareLinkValue('');
                setShowShareModal(true);
                try {
                  const { url } = await createShortWarbandLink(activeWarband);
                  setShareLinkValue(url);
                } catch {
                  setShareLinkValue('');
                }
              }}
              title={t('shareText')}
              aria-label={t('shareText')}
            >
              <Share2 size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const bytes = await generateWarbandRosterPdf(activeWarband, lang);
                const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                const safeName = (activeWarband.name || 'warband')
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/gi, '-')
                  .replace(/^-|-$/g, '');
                a.href = url;
                a.download = `${safeName || 'warband'}-roster-${lang}.pdf`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              title={t('exportPdf')}
              aria-label={t('exportPdf')}
            >
              <FileText size={16} aria-hidden="true" /> PDF
            </button>
            <button
              type="button"
              className="btn"
              onClick={onOpenExport}
              title={t('exportJson')}
              aria-label={t('exportJson')}
            >
              <Download size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn"
              onClick={onOpenImport}
              title={t('importJson')}
              aria-label={t('importJson')}
            >
              <Upload size={16} aria-hidden="true" />
            </button>
            {warbands.length > 1 && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirmDeleteWarband(true)}
                aria-label={t('deleteWarband')}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="badge-row">
          <span className="badge badge-accent">{factionInfo ? loc(factionInfo.name) : ''}</span>
          <span className="badge">{originInfo ? loc(originInfo.name) : ''}</span>
          <span className="badge">
            {strongholdInfo ? loc(strongholdInfo.name) : ''} ({lang === 'es' ? 'Niv.' : 'Lv.'} {shLevel.level})
          </span>
        </div>

        <div className="kpi-grid">
          <div className="kpi-box">
            <div className="row-between">
              <div className="kpi-label">{t('silverStash')}</div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowStashModal(true)}
                aria-label="Edit silver in stash"
                title="Edit silver in stash"
                style={{ padding: '0.15rem' }}
              >
                <Edit3 size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="kpi-value" style={{ color: 'var(--gold)' }}>
              {activeWarband.silver}{lang === 'es' ? 'p' : 's'}
            </div>
          </div>
          <div className="kpi-box">
            <div className="kpi-label">{t('warbandRating')}</div>
            <div className="kpi-value">{warbandRating}</div>
          </div>
          <div className="kpi-box">
            <div className="kpi-label">{t('fightersCount')}</div>
            <div className="kpi-value">{activeWarband.fighters.length} / 15</div>
          </div>
          <div className="kpi-box">
            <div className="kpi-label">{t('battlesCount')}</div>
            <div className="kpi-value">{activeWarband.battlesFought}</div>
          </div>
        </div>

        <div className="row-between">
          <div className="badge-row">
            <span className="badge">{loc('Leader')} {roleCounts.Leader}/1</span>
            <span className="badge">{lang === 'es' ? 'Camp.' : 'Champ'} {roleCounts.Champion}/0-3</span>
            <span className="badge">{lang === 'es' ? 'Secuaz' : 'Hench'} {roleCounts.Henchman}/5+</span>
            <span className="badge">{loc('Brute')} {roleCounts.Brute}/0-2</span>
            <span className="badge">{loc('Beast')} {roleCounts.Beast}/0-3</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setShowStashModal(true)}>
            <Coins size={15} aria-hidden="true" />{' '}
            {lang === 'es'
              ? `Alijo (${activeWarband.stash.length} obj. · ${activeWarband.jarsOfLeeches} ${
                  activeWarband.jarsOfLeeches === 1 ? 'Frasco' : 'Frascos'
                })`
              : `Stash (${activeWarband.stash.length} items · ${activeWarband.jarsOfLeeches} ${
                  activeWarband.jarsOfLeeches === 1 ? 'Jar' : 'Jars'
                })`}
          </button>
        </div>

        {issues.length === 0 ? (
          <div className="badge-row">
            <span className="badge badge-plague">
              <CheckCircle2 size={14} aria-hidden="true" /> {t('warbandValid')}
            </span>
          </div>
        ) : (
          <div className="card-elevated card-warning">
            <div className="row-wrap">
              <AlertTriangle size={16} color="var(--warning)" aria-hidden="true" />
              <strong>{errorCount > 0 ? t('warbandErrors') : t('warbandWarnings')}</strong>
            </div>
            <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }} className="small">
              {issues.map((iss, idx) => (
                <li key={idx}>{iss.message}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Fighters List */}
      <div className="row-between">
        <h2>{t('fightersHeading', { count: activeWarband.fighters.length })}</h2>
        <button
          type="button"
          className="btn btn-primary"
          disabled={activeWarband.fighters.length >= 15}
          onClick={() => {
            setFreeRecruitMode(false);
            setShowAddFighter(true);
          }}
        >
          <UserPlus size={16} aria-hidden="true" /> {t('recruit')}
        </button>
      </div>

      <div className="stack">
        {ROLE_ORDER.map((role) => {
          const group = activeWarband.fighters.filter((f) => getTemplate(f.templateId)?.role === role);
          if (group.length === 0) return null;
          return (
            <div key={role} className="stack">
              <span className="field-label">
                {lang === 'es'
                  ? role === 'Leader'
                    ? 'Líderes'
                    : role === 'Champion'
                    ? 'Campeones'
                    : role === 'Henchman'
                    ? 'Secuaces'
                    : role === 'Brute'
                    ? 'Brutos'
                    : 'Bestias'
                  : role === 'Henchman'
                  ? 'Henchmen'
                  : `${role}s`}
              </span>
              {group.map((fighter) => {
                const tpl = getTemplate(fighter.templateId);
                if (!tpl) return null;
                const stats = getEffectiveStats(fighter);
                const rank = getFighterRank(fighter.experience);
                const totalCost = getFighterTotalCost(fighter, activeWarband);
                const melees = getFighterDisplayMeleeWeapons(fighter);
                const ranged = getFighterDisplayRangedWeapon(fighter);

                const weaponTraits = Array.from(
                  new Set([
                    ...melees.flatMap((w) => w.traits),
                    ...(ranged ? ranged.traits : []),
                  ])
                );

                return (
                  <article key={fighter.instanceId} className="card">
                    <div className="card-header">
                      <div>
                        <div className="row-wrap">
                          {fighter.portrait && (
                            <img
                              src={fighter.portrait}
                              alt={fighter.customName || loc(tpl.name)}
                              style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '8px',
                                objectFit: 'cover',
                                border: '1px solid var(--border-subtle)',
                              }}
                            />
                          )}
                          {getEffectiveFighterKeywords(fighter).includes('Leader') && (
                            <Crown size={16} color="var(--gold)" aria-hidden="true" />
                          )}
                          <h3 style={{ fontSize: '1.02rem' }}>
                            {fighter.customName || loc(tpl.name)}
                          </h3>
                          <span className="small muted">({loc(tpl.name)})</span>
                        </div>
                        <div className="badge-row" style={{ marginTop: '0.25rem' }}>
                          <span className="badge badge-gold">{totalCost}{lang === 'es' ? 'p' : 's'}</span>
                          <span className="badge">
                            {t('rankLabel', { rank, xp: fighter.experience })}
                          </span>
                          {(fighter.pendingAdvances ?? 0) > 0 && (
                            <button
                              type="button"
                              className="badge badge-gold"
                              style={{ cursor: 'pointer' }}
                              onClick={() => {
                                setEditorInitialSection('advances');
                                setEditingFighterId(fighter.instanceId);
                              }}
                            >
                              ★ {t('levelUpPending', { count: fighter.pendingAdvances })}
                            </button>
                          )}
                          {fighter.blackRot > 0 && (
                            <span className="badge badge-plague">
                              <Skull size={12} aria-hidden="true" /> {lang === 'es' ? 'Putref.' : 'Rot'} {fighter.blackRot}/4
                            </span>
                          )}
                          {fighter.injuries.map((inj) => (
                            <span
                              key={inj.instanceId}
                              className={`badge ${inj.permanent ? 'badge-danger' : 'badge-warning'}`}
                            >
                              {loc(inj.name)}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="row-wrap">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setEditorInitialSection('gear');
                            setEditingFighterId(fighter.instanceId);
                          }}
                        >
                          <Edit3 size={14} aria-hidden="true" /> {t('edit')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setConfirmDeleteFighter(fighter)}
                          aria-label={`Retire ${fighter.customName || tpl.name}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="stat-grid-7">
                      <div className="stat-cell">
                        <span className="stat-label">{t('statMv')}</span>
                        <span className="stat-val">{stats.move}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">{t('statBl')}</span>
                        <span className="stat-val">{stats.blade ? `${stats.blade}+` : '-'}</span>
                        {(() => {
                          const unwieldy = !fighter.skillIds.includes('vet_great_weapon_master')
                            ? melees.filter((w) => w.traits.includes('Unwieldy'))
                            : [];
                          if (unwieldy.length === 0 || stats.blade === null) return null;
                          const effNeed = stats.blade + 1;
                          return (
                            <button
                              type="button"
                              className="rule-chip-btn"
                              style={{ padding: '0.05rem 0.3rem', fontSize: '0.68rem', marginTop: '0.1rem' }}
                              title={loc('Unwieldy')}
                              onClick={() =>
                                onInspectRule({
                                  title: loc('Unwieldy'),
                                  subtitle:
                                    lang === 'es'
                                      ? `${unwieldy.map((w) => loc(w.name)).join(', ')} (${stats.blade}+ → ${effNeed}+)`
                                      : `${unwieldy.map((w) => w.name).join(', ')} (${stats.blade}+ → ${effNeed}+)`,
                                  body:
                                    lang === 'es'
                                      ? `Resta 1 a las tiradas de ataque realizadas con ${unwieldy.map((w) => loc(w.name)).join(', ')} (necesitas ${effNeed}+ en el dado en lugar de ${stats.blade}+). Se ignora con la habilidad Great Weapon Master.`
                                      : `Subtract 1 from attack rolls made with ${unwieldy.map((w) => w.name).join(', ')} (requiring ${effNeed}+ on the die instead of ${stats.blade}+). Ignored by Great Weapon Master.`,
                                })
                              }
                            >
                              {effNeed <= 6 ? `${effNeed}+*` : '-1*'}
                            </button>
                          );
                        })()}
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">{t('statBw')}</span>
                        <span className="stat-val">{stats.bow ? `${stats.bow}+` : '-'}</span>
                        {fighter.skillIds.includes('vet_steady_aim') &&
                          ranged !== null &&
                          stats.bow !== null && (
                            <button
                              type="button"
                              className="rule-chip-btn"
                              style={{ padding: '0.05rem 0.3rem', fontSize: '0.68rem', marginTop: '0.1rem' }}
                              title={loc('Steady Aim')}
                              onClick={() => {
                                const effBow = Math.max(2, stats.bow! - 1);
                                onInspectRule({
                                  title: loc('Steady Aim'),
                                  subtitle:
                                    lang === 'es'
                                      ? `Arco ${stats.bow}+ → ${effBow}+ sin mover`
                                      : `Bow ${stats.bow}+ → ${effBow}+ if stationary`,
                                  body:
                                    lang === 'es'
                                      ? `Suma 1 a las tiradas de ataque a distancia mientras no se haya movido en esa activación (pasando de ${stats.bow}+ a ${effBow}+ en el dado, máx. 2+).`
                                      : `Add 1 to attack rolls for ranged attacks while this fighter has not moved in the same activation (improving ${stats.bow}+ to ${effBow}+, max 2+).`,
                                });
                              }}
                            >
                              {Math.max(2, stats.bow - 1)}+*
                            </button>
                          )}
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">{t('statAr')}</span>
                        <span className="stat-val">{stats.armour ? `${stats.armour}+` : '-'}</span>
                        {fighter.skillIds.includes('gm_shield_expert') &&
                          fighter.itemIds.includes('shield') &&
                          stats.armour !== null && (
                            <button
                              type="button"
                              className="rule-chip-btn"
                              style={{ padding: '0.05rem 0.3rem', fontSize: '0.68rem', marginTop: '0.1rem' }}
                              title={loc('Shield Expert')}
                              onClick={() => {
                                const vsCharge = Math.max(2, stats.armour! - 1);
                                onInspectRule({
                                  title: loc('Shield Expert'),
                                  subtitle:
                                    lang === 'es'
                                      ? `Armadura ${stats.armour}+ → ${vsCharge}+ contra Carga`
                                      : `Armour ${stats.armour}+ → ${vsCharge}+ vs Charge`,
                                  body:
                                    lang === 'es'
                                      ? `Si está equipado con Escudo, mejora su Armadura en +1 adicional (máx. 2+, pasando a ${vsCharge}+) solo mientras defiende contra un atacante que haya realizado un movimiento de Carga en esa activación.`
                                      : `If equipped with a Shield, improves Armour by an additional 1 (max 2+, becoming ${vsCharge}+) only while defending against an attacker that made a Charge move this activation.`,
                                });
                              }}
                            >
                              {Math.max(2, stats.armour - 1)}+*
                            </button>
                          )}
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">{t('statIn')}</span>
                        <span className="stat-val">{stats.initiative}</span>
                        {melees.some((w) => w.traits.includes('Brace')) && (
                          <button
                            type="button"
                            className="rule-chip-btn"
                            style={{ padding: '0.05rem 0.3rem', fontSize: '0.68rem', marginTop: '0.1rem' }}
                            title={loc('Brace')}
                            onClick={() =>
                              onInspectRule({
                                title: loc('Brace'),
                                subtitle:
                                  lang === 'es'
                                    ? 'Iniciativa automática contra Carga'
                                    : 'Automatic Initiative vs Charge',
                                body:
                                  lang === 'es'
                                    ? 'Si este luchador usa un arma con Brace mientras defiende, tiene automáticamente la iniciativa si el atacante realizó un movimiento de Carga en esta activación.'
                                    : 'If a fighter uses this weapon while defending, they automatically have the initiative if the attacking fighter charged this activation.',
                              })
                            }
                          >
                            {lang === 'es' ? 'Carga*' : 'Charge*'}
                          </button>
                        )}
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">{t('statWp')}</span>
                        <span className="stat-val">{stats.willpower}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">{t('statLf')}</span>
                        <span className="stat-val">{stats.life}</span>
                      </div>
                    </div>

                    <div className="small">
                      <strong>{t('weaponsLabel')}:</strong> {melees.map((w) => loc(w.name)).join(', ')}
                      {ranged ? ` · ${loc(ranged.name)} (${ranged.range})` : ''}
                      {fighter.armourId && ARMOURS[fighter.armourId]
                        ? ` · ${loc(ARMOURS[fighter.armourId].name)}`
                        : ''}
                      {fighter.itemIds.length > 0
                        ? ` · ${fighter.itemIds.map((id) => loc(ITEMS[id]?.name ?? id)).join(', ')}`
                        : ''}
                    </div>

                    {/* Interactive Rule Chips for Traits, Skills, Spells & Special Rules */}
                    {(weaponTraits.length > 0 ||
                      fighter.skillIds.length > 0 ||
                      fighter.signatureSpellIds.length > 0 ||
                      tpl.specialRules.length > 0) && (
                      <div className="row-wrap">
                        {weaponTraits.map((tr) => (
                          <button
                            key={tr}
                            type="button"
                            className="rule-chip-btn"
                            onClick={() =>
                              onInspectRule({
                                title: locTrait(tr),
                                subtitle: `${lang === 'es' ? 'Rasgo de arma' : 'Weapon Trait'} (${WEAPON_TRAITS[tr].reminder})`,
                                body: WEAPON_TRAITS[tr].fullRule,
                              })
                            }
                          >
                            {locTrait(tr)}
                          </button>
                        ))}
                        {fighter.skillIds.map((skId) => {
                          const sk = SKILLS.find((s) => s.id === skId);
                          if (!sk) return null;
                          return (
                            <button
                              key={sk.id}
                              type="button"
                              className="rule-chip-btn"
                              onClick={() =>
                                onInspectRule({
                                  title: loc(sk.name),
                                  subtitle: `${lang === 'es' ? 'Habilidad' : 'Skill'} — ${loc(sk.tableName)}`,
                                  body: sk.description,
                                  extra: `${lang === 'es' ? 'Elegibilidad:' : 'Eligibility:'} ${sk.eligibilityText}`,
                                })
                              }
                            >
                              ★ {loc(sk.name)}
                            </button>
                          );
                        })}
                        {fighter.signatureSpellIds.map((spId) => {
                          const sp = allSpells.find((s) => s.id === spId);
                          if (!sp) return null;
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              className="rule-chip-btn"
                              onClick={() =>
                                onInspectRule({
                                  title: loc(sp.name),
                                  subtitle: `${loc(sp.keyword)} — ${lang === 'es' ? 'VD' : 'CV'} ${sp.castingValue}+ / ${lang === 'es' ? 'Crít.' : 'Crit'} ${sp.criticalCastValue}+`,
                                  body: sp.description,
                                  extra: `${lang === 'es' ? 'Lanzamiento crítico:' : 'Critical Cast:'} ${sp.criticalDescription}`,
                                })
                              }
                            >
                              ✦ {loc(sp.name)}
                            </button>
                          );
                        })}
                        {tpl.specialRules.map((sr) => (
                          <button
                            key={sr.name}
                            type="button"
                            className="rule-chip-btn"
                            onClick={() =>
                              onInspectRule({
                                title: loc(sr.name),
                                subtitle: `${loc(tpl.name)} — ${t('specialRules')}`,
                                body: sr.description,
                              })
                            }
                          >
                            {loc(sr.name)}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Edit Fighter Modal */}
      <FighterEditorModal
        open={Boolean(editingFighter)}
        fighter={editingFighter}
        warband={activeWarband}
        initialSection={editorInitialSection}
        onClose={() => setEditingFighterId(null)}
        onUpdateWarband={onUpdateWarband}
        onInspectRule={onInspectRule}
      />

      {/* Recruit Fighter Modal */}
      <ModalDialog
        open={showAddFighter}
        onClose={() => setShowAddFighter(false)}
        title={lang === 'es' ? `Reclutar Guerrero — ${activeWarband.silver}p disponibles` : `Recruit Fighter — ${activeWarband.silver}s available`}
        footer={
          <button type="button" className="btn" onClick={() => setShowAddFighter(false)}>
            {t('cancel')}
          </button>
        }
      >
        <div className="stack">
          <label className="row-wrap" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={freeRecruitMode}
              onChange={(e) => setFreeRecruitMode(e.target.checked)}
            />
            <span className="small">
              {lang === 'es'
                ? 'Reclutamiento gratuito (0p — por Bastión, Exploración o Evento)'
                : 'Free recruitment (0s — from Stronghold, Exploration, or Event rule)'}
            </span>
          </label>
          {ROLE_ORDER.map((role) => {
            const list = factionTemplates.filter((t) => t.role === role);
            if (list.length === 0) return null;
            return (
              <div key={role} className="stack">
                <span className="field-label">{loc(role)}</span>
                {list.map((tpl) => {
                  const currentCount = activeWarband.fighters.filter(
                    (f) => f.templateId === tpl.id
                  ).length;
                  const effLim = getEffectiveFighterLimit(tpl.id, activeWarband);
                  const atLimit = effLim !== null && currentCount >= effLim;
                  const tempStarter = createStarterFighter(tpl.id, activeWarband, {
                    costOverride: freeRecruitMode ? 0 : undefined,
                    rollStartingXp: false,
                  });
                  const cost = freeRecruitMode ? 0 : getFighterBaseCost(tempStarter, activeWarband);
                  const canAfford = activeWarband.silver >= cost;

                  return (
                    <div key={tpl.id} className="card-elevated">
                      <div className="row-between">
                        <div>
                          <strong>{loc(tpl.name)}</strong>{' '}
                          <span className="badge badge-gold">{cost}{lang === 'es' ? 'p' : 's'}</span>{' '}
                          {effLim !== null && (
                            <span className="badge">
                              {currentCount}/0-{effLim}
                            </span>
                          )}
                          <div className="small muted">
                            {t('statMv')} {tpl.stats.move} · {t('statBl')} {tpl.stats.blade ?? '-'} · {t('statBw')}{' '}
                            {tpl.stats.bow ?? '-'} · {t('statAr')} {tpl.stats.armour ?? '-'} · {t('statIn')}{' '}
                            {tpl.stats.initiative} · {t('statWp')} {tpl.stats.willpower} · {t('statLf')} {tpl.stats.life}{' '}
                            · {lang === 'es' ? 'EXP' : 'XP'} {tpl.startingExperience}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={atLimit || !canAfford}
                          onClick={() => handleRecruitFighter(tpl.id)}
                        >
                          <Plus size={14} aria-hidden="true" /> {t('recruit')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </ModalDialog>

      {/* New Warband Modal */}
      <ModalDialog
        open={showNewWarbandModal}
        onClose={() => setShowNewWarbandModal(false)}
        title={lang === 'es' ? 'Crear Nueva Banda (1.000p)' : 'Create New Warband (1,000s)'}
        footer={
          <div className="row-between" style={{ width: '100%' }}>
            <button type="button" className="btn" onClick={() => setShowNewWarbandModal(false)}>
              {t('cancel')}
            </button>
            <div className="row-wrap">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const wb = createNewWarband(newName, newFaction, newOrigin);
                  onCreateWarband(wb);
                  setShowNewWarbandModal(false);
                }}
              >
                {t('createWarbandBtn')}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setShowNewWarbandModal(false);
                  setShowPhotoModal(true);
                }}
              >
                <Camera size={15} aria-hidden="true" />{' '}
                {lang === 'es' ? 'Desde Foto' : 'From Photo'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const wb = generateAutomaticWarband(newName, newFaction, newOrigin);
                  onCreateWarband(wb);
                  setShowNewWarbandModal(false);
                }}
              >
                <Sparkles size={15} aria-hidden="true" />{' '}
                {lang === 'es' ? 'Crear Lista Automática' : 'Auto-Build Roster'}
              </button>
            </div>
          </div>
        }
      >
        <div className="stack">
          <div className="field-group">
            <label className="field-label" htmlFor="new-wb-name">
              {t('warbandName')}
            </label>
            <div className="row-wrap">
              <input
                id="new-wb-name"
                type="text"
                placeholder={lang === 'es' ? 'Ej. Los Cuervos de Plata' : 'e.g. The Silver Crows'}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                style={{ flex: 1 }}
                autoFocus
              />
              <button
                type="button"
                className="btn"
                onClick={() => setNewName(generateWarbandName(newFaction, newOrigin))}
                title={lang === 'es' ? 'Generar nombre aleatorio' : 'Generate random warband name'}
                aria-label={lang === 'es' ? 'Generar nombre aleatorio' : 'Generate random warband name'}
              >
                <Dices size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="new-wb-faction">
              {t('factionLabel')}
            </label>
            <select
              id="new-wb-faction"
              value={newFaction}
              onChange={(e) => {
                const fId = e.target.value as FactionId;
                setNewFaction(fId);
                const firstOrig = ORIGINS.find((o) => o.factionId === fId);
                if (firstOrig) setNewOrigin(firstOrig.id);
              }}
            >
              {FACTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {loc(f.name)}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="new-wb-origin">
              {lang === 'es' ? 'Origen (define Líder inicial y Bastión)' : 'Origin (sets initial Leader & Stronghold)'}
            </label>
            <select
              id="new-wb-origin"
              value={newOrigin}
              onChange={(e) => setNewOrigin(e.target.value)}
            >
              {ORIGINS.filter((o) => o.factionId === newFaction).map((o) => (
                <option key={o.id} value={o.id}>
                  {loc(o.name)}
                </option>
              ))}
            </select>
            {(() => {
              const org = ORIGINS.find((o) => o.id === newOrigin);
              if (!org) return null;
              const req = getTemplate(org.requiredLeaderId);
              const sh = STRONGHOLDS[org.strongholdId];
              return (
                <div className="card-elevated small">
                  <div>
                    <strong>{lang === 'es' ? 'Líder obligatorio:' : 'Required Leader:'}</strong> {req ? loc(req.name) : ''} ({req?.cost}{lang === 'es' ? 'p' : 's'})
                  </div>
                  <div>
                    <strong>{t('strongholdLabel')}:</strong> {sh ? loc(sh.name) : ''}
                  </div>
                  {org.specialRuleText && (
                    <div>
                      <strong>{lang === 'es' ? 'Regla especial:' : 'Special Rule:'}</strong> {org.specialRuleText}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </ModalDialog>

      {/* Stash Modal */}
      <ModalDialog
        open={showStashModal}
        onClose={() => setShowStashModal(false)}
        title={t('stashTitle')}
        footer={
          <button type="button" className="btn" onClick={() => setShowStashModal(false)}>
            {t('close')}
          </button>
        }
      >
        <div className="stack">
          <div className="kpi-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="stash-silver">
                {t('silverStash')}
              </label>
              <input
                id="stash-silver"
                type="number"
                min={0}
                value={activeWarband.silver}
                onChange={(e) =>
                  onUpdateWarband((wb) => ({
                    ...wb,
                    silver: Math.max(0, parseInt(e.target.value || '0', 10)),
                  }))
                }
              />
              <div className="row-wrap" style={{ marginTop: '0.25rem' }}>
                {[-10, -5, 5, 10].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onUpdateWarband((wb) => ({
                        ...wb,
                        silver: Math.max(0, wb.silver + delta),
                      }))
                    }
                  >
                    {delta > 0 ? `+${delta}s` : `${delta}s`}
                  </button>
                ))}
              </div>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="stash-leeches">
                {lang === 'es' ? 'Frascos de Sanguijuelas del Canal' : 'Jars of Canal Leeches'}
              </label>
              <input
                id="stash-leeches"
                type="number"
                min={0}
                value={activeWarband.jarsOfLeeches}
                onChange={(e) =>
                  onUpdateWarband((wb) => ({
                    ...wb,
                    jarsOfLeeches: Math.max(0, parseInt(e.target.value || '0', 10)),
                  }))
                }
              />
            </div>
          </div>

          <h3>Stash Items ({activeWarband.stash.length})</h3>
          {activeWarband.stash.length === 0 ? (
            <p className="muted">Your stash is empty.</p>
          ) : (
            activeWarband.stash.map((entry) => {
              const stashMeta = STASH_ITEM_DETAILS[entry.refId];
              const name =
                entry.customName ??
                stashMeta?.name ??
                MELEE_WEAPONS[entry.refId]?.name ??
                RANGED_WEAPONS[entry.refId]?.name ??
                ARMOURS[entry.refId]?.name ??
                ITEMS[entry.refId]?.name ??
                entry.refId;
              const basePrice =
                entry.customCost ??
                stashMeta?.fixedCost ??
                MELEE_WEAPONS[entry.refId]?.cost ??
                RANGED_WEAPONS[entry.refId]?.cost ??
                ARMOURS[entry.refId]?.cost ??
                ITEMS[entry.refId]?.cost ??
                0;
              const sellValue =
                entry.kind === 'curiosity' || entry.kind === 'relic' || stashMeta?.isRelic
                  ? basePrice
                  : Math.ceil(basePrice / 2);

              return (
                <div key={entry.instanceId} className="card-elevated">
                  <div className="row-between">
                    <div>
                      <strong>{name}</strong> <span className="badge">{entry.kind}</span>
                      {stashMeta && <div className="small muted">{stashMeta.rules}</div>}
                    </div>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-gold"
                        onClick={() => {
                          if (
                            hasAuctionHouse &&
                            (entry.kind === 'curiosity' || entry.kind === 'relic')
                          ) {
                            const count = entry.kind === 'relic' ? 2 : 1;
                            setDicePrompt({
                              title: `Auction House Bonus — ${name}`,
                              subtitle: `Roll ${count > 1 ? '2d6' : 'd6'} extra silver from Auction House.`,
                              mode: count > 1 ? 'multi_d6' : 'd6',
                              diceCount: count,
                              describe: (vals) => {
                                const bonus = vals.reduce((a, b) => a + b, 0);
                                return `+${sellValue}s base + ${bonus}s Auction = +${sellValue + bonus}s total`;
                              },
                              onConfirm: (vals) => {
                                const bonus = vals.reduce((a, b) => a + b, 0);
                                onUpdateWarband((wb) => ({
                                  ...wb,
                                  silver: wb.silver + sellValue + bonus,
                                  stash: wb.stash.filter((s) => s.instanceId !== entry.instanceId),
                                }));
                              },
                            });
                            return;
                          }
                          onUpdateWarband((wb) => ({
                            ...wb,
                            silver: wb.silver + sellValue,
                            stash: wb.stash.filter((s) => s.instanceId !== entry.instanceId),
                          }));
                        }}
                      >
                        Sell (+{sellValue}s{hasAuctionHouse ? '+Auc' : ''})
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          onUpdateWarband((wb) => ({
                            ...wb,
                            stash: wb.stash.filter((s) => s.instanceId !== entry.instanceId),
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ModalDialog>

      {/* Confirm Retire / Delete Fighter */}
      <ModalDialog
        open={Boolean(confirmDeleteFighter)}
        onClose={() => setConfirmDeleteFighter(null)}
        title="Retire or Remove Fighter"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setConfirmDeleteFighter(null)}
              autoFocus
            >
              Cancel
            </button>
            {confirmDeleteFighter && (
              <>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    const refund = getFighterTotalCost(confirmDeleteFighter, activeWarband);
                    onUpdateWarband((wb) => ({
                      ...wb,
                      silver: wb.silver + refund,
                      fighters: wb.fighters.filter(
                        (f) => f.instanceId !== confirmDeleteFighter.instanceId
                      ),
                    }));
                    setConfirmDeleteFighter(null);
                  }}
                >
                  Delete &amp; Refund (+{getFighterTotalCost(confirmDeleteFighter, activeWarband)}s)
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleRetireFighter(confirmDeleteFighter, true)}
                >
                  Retire (gear to Stash)
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleRetireFighter(confirmDeleteFighter, false)}
                >
                  Remove (lose gear)
                </button>
              </>
            )}
          </>
        }
      >
        <p>
          What would you like to do with <strong>{confirmDeleteFighter?.customName}</strong>?
          Retiring during Downtime moves purchased wargear to your Stash (excluding starting
          equipment).
        </p>
      </ModalDialog>

      {/* Confirm Delete Warband */}
      <ModalDialog
        open={confirmDeleteWarband}
        onClose={() => setConfirmDeleteWarband(false)}
        title="Delete Warband?"
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setConfirmDeleteWarband(false)}
              autoFocus
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                onDeleteWarband(activeWarband.id);
                setConfirmDeleteWarband(false);
              }}
            >
              Delete Permanently
            </button>
          </>
        }
      >
        <p>
          This will permanently delete <strong>{activeWarband.name}</strong> and its campaign
          history.
        </p>
      </ModalDialog>

      {/* Rename Warband Modal */}
      <ModalDialog
        open={showRenameModal}
        onClose={() => setShowRenameModal(false)}
        title="Rename Warband"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setShowRenameModal(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!renameValue.trim()}
              onClick={() => {
                const next = renameValue.trim();
                if (!next) return;
                onUpdateWarband((wb) => ({ ...wb, name: next }));
                setShowRenameModal(false);
              }}
            >
              Save Name
            </button>
          </>
        }
      >
        <div className="field-group">
          <label className="field-label" htmlFor="rename-wb-input">
            Warband Name
          </label>
          <div className="row-wrap">
            <input
              id="rename-wb-input"
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              style={{ flex: 1 }}
              autoFocus
            />
            <button
              type="button"
              className="btn"
              onClick={() =>
                setRenameValue(generateWarbandName(activeWarband.factionId, activeWarband.originId))
              }
              title="Generate random warband name"
              aria-label="Generate random warband name"
            >
              <Dices size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* Share Warband Modal (Web Link & Text) */}
      <ModalDialog
        open={showShareModal}
        onClose={() => setShowShareModal(false)}
        title={lang === 'es' ? 'Compartir Banda' : 'Share Warband'}
        footer={
          <div className="row-between" style={{ width: '100%' }}>
            <div className="row-wrap">
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      await navigator.share({
                        title: activeWarband.name,
                        text: shareTextValue,
                        url: shareLinkValue || undefined,
                      });
                    } catch {
                      // User cancelled native share
                    }
                  }}
                >
                  <Share2 size={15} aria-hidden="true" /> {lang === 'es' ? 'Enviar...' : 'Share...'}
                </button>
              )}
            </div>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareTextValue);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2000);
                  } catch {
                    // Fallback ignored
                  }
                }}
              >
                {shareCopied ? (
                  <>
                    <Check size={15} aria-hidden="true" /> {lang === 'es' ? '¡Copiado!' : 'Copied!'}
                  </>
                ) : (
                  <>
                    <Copy size={15} aria-hidden="true" /> {lang === 'es' ? 'Copiar texto' : 'Copy Text'}
                  </>
                )}
              </button>
              <button type="button" className="btn" onClick={() => setShowShareModal(false)}>
                {t('close')}
              </button>
            </div>
          </div>
        }
      >
        <div className="stack">
          <div className="card-elevated stack">
            <div className="row-between">
              <strong className="small">
                <Link2 size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
                {lang === 'es' ? 'Enlace Web (para importar en otro dispositivo)' : 'Web Link (import on another device)'}
              </strong>
            </div>
            <div className="row-wrap" style={{ flexWrap: 'nowrap' }}>
              <input
                type="text"
                readOnly
                value={shareLinkValue || (lang === 'es' ? 'Generando enlace...' : 'Generating link...')}
                onFocus={(e) => e.currentTarget.select()}
                style={{ flex: 1, fontSize: '0.78rem' }}
              />
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={!shareLinkValue}
                onClick={async () => {
                  if (!shareLinkValue) return;
                  try {
                    await navigator.clipboard.writeText(shareLinkValue);
                    setShareLinkCopied(true);
                    setTimeout(() => setShareLinkCopied(false), 2000);
                  } catch {
                    // Fallback ignored
                  }
                }}
              >
                {shareLinkCopied ? (
                  <>
                    <Check size={14} aria-hidden="true" /> {lang === 'es' ? '¡Copiado!' : 'Copied!'}
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" /> {lang === 'es' ? 'Copiar enlace' : 'Copy Link'}
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="small muted">
            {lang === 'es'
              ? 'O copia el resumen en texto plano para enviarlo por mensaje:'
              : 'Or copy the plain-text summary to send via message:'}
          </p>
          <textarea
            rows={11}
            value={shareTextValue}
            onChange={(e) => setShareTextValue(e.target.value)}
            style={{ fontFamily: 'monospace', fontSize: '0.8rem', lineHeight: 1.4 }}
          />
        </div>
      </ModalDialog>

      <PhotoWarbandModal
        open={showPhotoModal}
        initialFactionId={newFaction}
        initialOriginId={newOrigin}
        initialWarbandName={newName}
        onClose={() => setShowPhotoModal(false)}
        onCreateWarband={onCreateWarband}
      />

      <DicePromptModal request={dicePrompt} onClose={() => setDicePrompt(null)} />
    </div>
  );
};
