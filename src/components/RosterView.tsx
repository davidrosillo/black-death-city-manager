import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Crown,
  Dices,
  Download,
  Edit3,
  Plus,
  Skull,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { FACTIONS, FIGHTER_TEMPLATES, ORIGINS, STRONGHOLDS } from '../data/factions';
import { ARMOURS, ITEMS, MELEE_WEAPONS, RANGED_WEAPONS, WEAPON_TRAITS } from '../data/wargear';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import { STASH_ITEM_DETAILS } from '../data/campaignAndScenarios';
import { useI18n } from '../i18n';
import { DicePromptModal, type DicePromptRequest } from './DicePromptModal';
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
  const { t } = useI18n();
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

    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver - cost,
      fighters: [...wb.fighters, starter],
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
          <span className="badge badge-accent">{factionInfo?.name}</span>
          <span className="badge">{originInfo?.name}</span>
          <span className="badge">
            {strongholdInfo?.name} (Lv. {shLevel.level})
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
              {activeWarband.silver}s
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
            <span className="badge">Leader {roleCounts.Leader}/1</span>
            <span className="badge">Champ {roleCounts.Champion}/0-3</span>
            <span className="badge">Hench {roleCounts.Henchman}/5+</span>
            <span className="badge">Brute {roleCounts.Brute}/0-2</span>
            <span className="badge">Beast {roleCounts.Beast}/0-3</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setShowStashModal(true)}>
            <Coins size={15} aria-hidden="true" />{' '}
            {t('stashBtn', {
              items: activeWarband.stash.length,
              leeches: activeWarband.jarsOfLeeches,
            })}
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
              <span className="field-label">{role}s</span>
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
                          {getEffectiveFighterKeywords(fighter).includes('Leader') && (
                            <Crown size={16} color="var(--gold)" aria-hidden="true" />
                          )}
                          <h3 style={{ fontSize: '1.02rem' }}>
                            {fighter.customName || tpl.name}
                          </h3>
                          <span className="small muted">({tpl.name})</span>
                        </div>
                        <div className="badge-row" style={{ marginTop: '0.25rem' }}>
                          <span className="badge badge-gold">{totalCost}s</span>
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
                              <Skull size={12} aria-hidden="true" /> Rot {fighter.blackRot}/4
                            </span>
                          )}
                          {fighter.injuries.map((inj) => (
                            <span
                              key={inj.instanceId}
                              className={`badge ${inj.permanent ? 'badge-danger' : 'badge-warning'}`}
                            >
                              {inj.name}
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
                        <span className="stat-label">Mv</span>
                        <span className="stat-val">{stats.move}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">Bl</span>
                        <span className="stat-val">{stats.blade ? `${stats.blade}+` : '-'}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">Bw</span>
                        <span className="stat-val">{stats.bow ? `${stats.bow}+` : '-'}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">Ar</span>
                        <span className="stat-val">{stats.armour ? `${stats.armour}+` : '-'}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">In</span>
                        <span className="stat-val">{stats.initiative}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">Wl</span>
                        <span className="stat-val">{stats.willpower}</span>
                      </div>
                      <div className="stat-cell">
                        <span className="stat-label">Lf</span>
                        <span className="stat-val">{stats.life}</span>
                      </div>
                    </div>

                    <div className="small">
                      <strong>{t('weaponsLabel')}:</strong> {melees.map((w) => w.name).join(', ')}
                      {ranged ? ` · ${ranged.name} (${ranged.range})` : ''}
                      {fighter.armourId && ARMOURS[fighter.armourId]
                        ? ` · ${ARMOURS[fighter.armourId].name}`
                        : ''}
                      {fighter.itemIds.length > 0
                        ? ` · ${fighter.itemIds.map((id) => ITEMS[id]?.name ?? id).join(', ')}`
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
                                title: tr,
                                subtitle: `Weapon Trait (${WEAPON_TRAITS[tr].reminder})`,
                                body: WEAPON_TRAITS[tr].fullRule,
                              })
                            }
                          >
                            {tr}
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
                                  title: sk.name,
                                  subtitle: `Skill — ${sk.tableName}`,
                                  body: sk.description,
                                  extra: `Eligibility: ${sk.eligibilityText}`,
                                })
                              }
                            >
                              ★ {sk.name}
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
                                  title: sp.name,
                                  subtitle: `${sp.keyword} — CV ${sp.castingValue}+ / Crit ${sp.criticalCastValue}+`,
                                  body: sp.description,
                                  extra: `Critical Cast: ${sp.criticalDescription}`,
                                })
                              }
                            >
                              ✦ {sp.name}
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
                                title: sr.name,
                                subtitle: `${tpl.name} Special Rule`,
                                body: sr.description,
                              })
                            }
                          >
                            {sr.name}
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
        title={`Recruit Fighter — ${activeWarband.silver}s available`}
        footer={
          <button type="button" className="btn" onClick={() => setShowAddFighter(false)}>
            Cancel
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
              Free recruitment (0s — from Stronghold, Exploration, or Event rule)
            </span>
          </label>
          {ROLE_ORDER.map((role) => {
            const list = factionTemplates.filter((t) => t.role === role);
            if (list.length === 0) return null;
            return (
              <div key={role} className="stack">
                <span className="field-label">{role}s</span>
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
                          <strong>{tpl.name}</strong>{' '}
                          <span className="badge badge-gold">{cost}s</span>{' '}
                          {effLim !== null && (
                            <span className="badge">
                              {currentCount}/0-{effLim}
                            </span>
                          )}
                          <div className="small muted">
                            Mv {tpl.stats.move} · Bl {tpl.stats.blade ?? '-'} · Bw{' '}
                            {tpl.stats.bow ?? '-'} · Ar {tpl.stats.armour ?? '-'} · In{' '}
                            {tpl.stats.initiative} · Wl {tpl.stats.willpower} · Lf {tpl.stats.life}{' '}
                            · XP {tpl.startingExperience}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={atLimit || !canAfford}
                          onClick={() => handleRecruitFighter(tpl.id)}
                        >
                          <Plus size={14} aria-hidden="true" /> Recruit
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
        title="Create New Warband (1,000s)"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setShowNewWarbandModal(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const wb = createNewWarband(newName, newFaction, newOrigin);
                onCreateWarband(wb);
                setShowNewWarbandModal(false);
              }}
            >
              Create Warband
            </button>
          </>
        }
      >
        <div className="stack">
          <div className="field-group">
            <label className="field-label" htmlFor="new-wb-name">
              Warband Name
            </label>
            <div className="row-wrap">
              <input
                id="new-wb-name"
                type="text"
                placeholder="e.g. The Silver Crows"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                style={{ flex: 1 }}
                autoFocus
              />
              <button
                type="button"
                className="btn"
                onClick={() => setNewName(generateWarbandName(newFaction, newOrigin))}
                title="Generate random warband name"
                aria-label="Generate random warband name"
              >
                <Dices size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="new-wb-faction">
              Faction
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
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="new-wb-origin">
              Origin (sets initial Leader & Stronghold)
            </label>
            <select
              id="new-wb-origin"
              value={newOrigin}
              onChange={(e) => setNewOrigin(e.target.value)}
            >
              {ORIGINS.filter((o) => o.factionId === newFaction).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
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
                    <strong>Required Leader:</strong> {req?.name} ({req?.cost}s)
                  </div>
                  <div>
                    <strong>Stronghold:</strong> {sh?.name}
                  </div>
                  {org.specialRuleText && (
                    <div>
                      <strong>Special Rule:</strong> {org.specialRuleText}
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
        title="Warband Stash"
        footer={
          <button type="button" className="btn" onClick={() => setShowStashModal(false)}>
            Close
          </button>
        }
      >
        <div className="stack">
          <div className="kpi-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="stash-silver">
                Silver in Stash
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
                Jars of Canal Leeches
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

      <DicePromptModal request={dicePrompt} onClose={() => setDicePrompt(null)} />
    </div>
  );
};
