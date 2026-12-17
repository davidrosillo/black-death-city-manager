import React, { useEffect, useState } from 'react';
import { ArrowDownToLine, Camera, Dices, Plus, Shield, Sparkles, Swords, Trash2 } from 'lucide-react';
import { createSingleFighterPortrait } from '../utils/imageCrop';
import { ModalDialog } from './ModalDialog';
import { useI18n } from '../i18n';
import type { InspectedRule } from './RuleInspectorModal';
import { ARMOURS, ITEMS, MELEE_WEAPONS, RANGED_WEAPONS, WEAPON_TRAITS } from '../data/wargear';
import { SPELL_LORES } from '../data/spellsAndSkills';
import type { OwnedFighter, StashGearEntry, Warband } from '../types/game';
import {
  generateFighterName,
  getAvailableWargearForFighter,
  getEffectiveFighterKeywords,
  getEffectiveStats,
  getEligibleSkills,
  getFighterDisplayMeleeWeapons,
  getFighterDisplayRangedWeapon,
  getFighterRank,
  getFighterTotalCost,
  getTemplate,
  rollD6,
  uid,
} from '../utils/rulesEngine';

interface FighterEditorModalProps {
  open: boolean;
  fighter: OwnedFighter | null;
  warband: Warband;
  initialSection?: 'gear' | 'skills' | 'advances';
  onClose: () => void;
  onUpdateWarband: (updater: (wb: Warband) => Warband) => void;
  onInspectRule: (rule: InspectedRule) => void;
}

export const FighterEditorModal: React.FC<FighterEditorModalProps> = ({
  open,
  fighter,
  warband,
  initialSection = 'gear',
  onClose,
  onUpdateWarband,
  onInspectRule,
}) => {
  const { lang, t, loc } = useI18n();
  const [section, setSection] = useState<'gear' | 'skills' | 'advances'>(initialSection);
  const [lastAdvanceRoll, setLastAdvanceRoll] = useState<{ roll: number; title: string; desc: string } | null>(null);

  useEffect(() => {
    if (open) {
      setSection(initialSection);
      setLastAdvanceRoll(null);
    }
  }, [open, initialSection, fighter?.instanceId]);

  if (!fighter) return null;
  const tpl = getTemplate(fighter.templateId);
  if (!tpl) return null;

  const stats = getEffectiveStats(fighter);
  const kws = getEffectiveFighterKeywords(fighter);
  const avail = getAvailableWargearForFighter(fighter, warband);
  const eligibleSkills = getEligibleSkills(fighter, warband);
  const rank = getFighterRank(fighter.experience);
  const includedSet = new Set(tpl.includedWargearIds ?? []);
  const meleeWeapons = getFighterDisplayMeleeWeapons(fighter);
  const rangedWeapon = getFighterDisplayRangedWeapon(fighter);

  const heldItemsCount = fighter.itemIds.filter((id) => ITEMS[id]?.isHeldItem).length;
  const nonHeldItemsCount = fighter.itemIds.filter((id) => !ITEMS[id]?.isHeldItem).length;
  const meleeSlotsUsed = fighter.meleeIds.length + heldItemsCount;

  const isPreCampaign = warband.battlesFought === 0;

  const patchFighter = (fn: (f: OwnedFighter) => OwnedFighter) => {
    onUpdateWarband((wb) => ({
      ...wb,
      fighters: wb.fighters.map((x) => (x.instanceId === fighter.instanceId ? fn(x) : x)),
    }));
  };

  const applyStatAdvance = (stat: 'move' | 'blade' | 'bow' | 'initiative' | 'willpower' | 'life') => {
    patchFighter((f) => ({
      ...f,
      pendingAdvances: Math.max(0, (f.pendingAdvances ?? 0) - 1),
      advances: { ...f.advances, [stat]: f.advances[stat] + 1 },
    }));
  };

  const rollAdvancement = (manualRoll?: number) => {
    const r = manualRoll ?? rollD6();
    if (r === 1) {
      setLastAdvanceRoll({
        roll: 1,
        title: 'Wits',
        desc: 'Choose +1 Initiative OR +1 Willpower below.',
      });
    } else if (r === 2) {
      setLastAdvanceRoll({
        roll: 2,
        title: 'Speed',
        desc: '+1" Move applied automatically!',
      });
      applyStatAdvance('move');
    } else if (r <= 4) {
      setLastAdvanceRoll({
        roll: r,
        title: 'Constitution',
        desc: '+1 Life applied automatically!',
      });
      applyStatAdvance('life');
    } else if (r === 5) {
      setLastAdvanceRoll({
        roll: 5,
        title: 'Combat Prowess',
        desc: 'Choose +1 Blade OR +1 Bow (max 2+) below.',
      });
    } else {
      setLastAdvanceRoll({
        roll: 6,
        title: 'Fated',
        desc: 'Pick a new Skill, Signature Spell (Wizard/Priest), or any stat advance below.',
      });
    }
  };

  const buyAndEquipMelee = (wId: string) => {
    const w = MELEE_WEAPONS[wId];
    if (!w || w.cost === null || warband.silver < w.cost || meleeSlotsUsed >= 2) return;
    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver - (w.cost ?? 0),
      fighters: wb.fighters.map((f) =>
        f.instanceId === fighter.instanceId ? { ...f, meleeIds: [...f.meleeIds, wId] } : f
      ),
    }));
  };

  const buyAndEquipRanged = (wId: string) => {
    const w = RANGED_WEAPONS[wId];
    if (!w || w.cost === null || warband.silver < w.cost || fighter.rangedId) return;
    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver - (w.cost ?? 0),
      fighters: wb.fighters.map((f) =>
        f.instanceId === fighter.instanceId ? { ...f, rangedId: wId } : f
      ),
    }));
  };

  const buyAndEquipArmour = (aId: string) => {
    const a = ARMOURS[aId];
    if (!a || warband.silver < a.cost || fighter.armourId) return;
    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver - a.cost,
      fighters: wb.fighters.map((f) =>
        f.instanceId === fighter.instanceId ? { ...f, armourId: aId } : f
      ),
    }));
  };

  const buyAndEquipItem = (iId: string) => {
    const it = ITEMS[iId];
    if (!it || it.cost === null || warband.silver < it.cost) return;
    if (it.isHeldItem && meleeSlotsUsed >= 2) return;
    if (!it.isHeldItem && nonHeldItemsCount >= 2) return;
    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver - (it.cost ?? 0),
      fighters: wb.fighters.map((f) =>
        f.instanceId === fighter.instanceId ? { ...f, itemIds: [...f.itemIds, iId] } : f
      ),
    }));
  };

  const removeGear = (
    kind: 'melee' | 'ranged' | 'armour' | 'item' | 'relicWeapon',
    idxOrId: number | string,
    mode: 'stash' | 'sell'
  ) => {
    let refId = '';
    if (kind === 'melee' && typeof idxOrId === 'number') refId = fighter.meleeIds[idxOrId];
    if (kind === 'ranged') refId = fighter.rangedId ?? '';
    if (kind === 'armour') refId = fighter.armourId ?? '';
    if (kind === 'item' && typeof idxOrId === 'number') refId = fighter.itemIds[idxOrId];
    if (kind === 'relicWeapon' && typeof idxOrId === 'number')
      refId = fighter.relicWeaponIds[idxOrId];

    if (!refId || includedSet.has(refId)) return;

    let fullCost = 0;
    let stashKind: StashGearEntry['kind'] = 'item';
    if (kind === 'melee') {
      fullCost = MELEE_WEAPONS[refId]?.cost ?? 0;
      stashKind = MELEE_WEAPONS[refId]?.cannotBePurchased ? 'relic' : 'melee';
    } else if (kind === 'ranged') {
      fullCost = RANGED_WEAPONS[refId]?.cost ?? 0;
      stashKind = RANGED_WEAPONS[refId]?.cannotBePurchased ? 'relic' : 'ranged';
    } else if (kind === 'armour') {
      fullCost = ARMOURS[refId]?.cost ?? 0;
      stashKind = 'armour';
    } else if (kind === 'item') {
      const it = ITEMS[refId];
      fullCost = it?.cost ?? 0;
      stashKind = it?.isRelic ? 'relic' : it?.isCuriosity ? 'curiosity' : 'item';
    } else if (kind === 'relicWeapon') {
      const w = MELEE_WEAPONS[refId] ?? RANGED_WEAPONS[refId];
      fullCost = w?.cost ?? 0;
      stashKind = 'relic';
    }

    const refund =
      mode === 'sell'
        ? isPreCampaign || stashKind === 'relic' || stashKind === 'curiosity'
          ? fullCost
          : Math.ceil(fullCost / 2)
        : 0;

    onUpdateWarband((wb) => ({
      ...wb,
      silver: wb.silver + refund,
      stash:
        mode === 'stash'
          ? [...wb.stash, { instanceId: uid('st'), kind: stashKind, refId }]
          : wb.stash,
      fighters: wb.fighters.map((f) => {
        if (f.instanceId !== fighter.instanceId) return f;
        if (kind === 'melee' && typeof idxOrId === 'number') {
          return { ...f, meleeIds: f.meleeIds.filter((_, i) => i !== idxOrId) };
        }
        if (kind === 'ranged') return { ...f, rangedId: null };
        if (kind === 'armour') return { ...f, armourId: null };
        if (kind === 'item' && typeof idxOrId === 'number') {
          return { ...f, itemIds: f.itemIds.filter((_, i) => i !== idxOrId) };
        }
        if (kind === 'relicWeapon' && typeof idxOrId === 'number') {
          return { ...f, relicWeaponIds: f.relicWeaponIds.filter((_, i) => i !== idxOrId) };
        }
        return f;
      }),
    }));
  };

  const equipFromStash = (entry: StashGearEntry) => {
    onUpdateWarband((wb) => {
      const remainingStash = wb.stash.filter((s) => s.instanceId !== entry.instanceId);
      return {
        ...wb,
        stash: remainingStash,
        fighters: wb.fighters.map((f) => {
          if (f.instanceId !== fighter.instanceId) return f;
          if (entry.kind === 'melee') return { ...f, meleeIds: [...f.meleeIds, entry.refId] };
          if (entry.kind === 'ranged') return { ...f, rangedId: entry.refId };
          if (entry.kind === 'armour') return { ...f, armourId: entry.refId };
          if (entry.kind === 'relic' && (MELEE_WEAPONS[entry.refId] || RANGED_WEAPONS[entry.refId])) {
            return { ...f, relicWeaponIds: [...f.relicWeaponIds, entry.refId] };
          }
          return { ...f, itemIds: [...f.itemIds, entry.refId] };
        }),
      };
    });
  };

  const toggleSkill = (skId: string) => {
    patchFighter((f) => ({
      ...f,
      skillIds: f.skillIds.includes(skId)
        ? f.skillIds.filter((s) => s !== skId)
        : [...f.skillIds, skId],
    }));
  };

  const toggleSignatureSpell = (spId: string) => {
    patchFighter((f) => ({
      ...f,
      signatureSpellIds: f.signatureSpellIds.includes(spId)
        ? f.signatureSpellIds.filter((s) => s !== spId)
        : [...f.signatureSpellIds, spId],
    }));
  };

  const equippableStashEntries = warband.stash.filter((s) => {
    if (s.kind === 'melee') return meleeSlotsUsed < 2;
    if (s.kind === 'ranged') return !fighter.rangedId;
    if (s.kind === 'armour') return !fighter.armourId;
    if (s.kind === 'relic' && (MELEE_WEAPONS[s.refId] || RANGED_WEAPONS[s.refId])) return true;
    const it = ITEMS[s.refId];
    if (!it || it.isStashItem) return false;
    if (it.isHeldItem) return meleeSlotsUsed < 2;
    return nonHeldItemsCount < 2;
  });

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`${fighter.customName || loc(tpl.name)} (${loc(tpl.name)})`}
      footer={
        <div className="row-between" style={{ width: '100%' }}>
          <span className="badge badge-gold">
            {lang === 'es' ? 'Coste total:' : 'Total Cost:'} {getFighterTotalCost(fighter, warband)}{lang === 'es' ? 'p' : 's'} | {lang === 'es' ? 'Alijo:' : 'Stash:'} {warband.silver}{lang === 'es' ? 'p' : 's'}
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {t('done')}
          </button>
        </div>
      }
    >
      <div className="stack">
        {/* Portrait & Name */}
        <div className="row-wrap" style={{ alignItems: 'center' }}>
          {fighter.portrait && (
            <img
              src={fighter.portrait}
              alt={fighter.customName || loc(tpl.name)}
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '8px',
                objectFit: 'cover',
                border: '1px solid var(--border-subtle)',
              }}
            />
          )}
          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
            <Camera size={14} aria-hidden="true" />{' '}
            {fighter.portrait
              ? lang === 'es'
                ? 'Cambiar foto'
                : 'Change Photo'
              : lang === 'es'
              ? 'Foto de miniatura'
              : 'Add Mini Photo'}
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const dataUrl = await createSingleFighterPortrait(file, 200);
                  patchFighter((f) => ({ ...f, portrait: dataUrl }));
                } catch {}
              }}
            />
          </label>
          {fighter.portrait && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => patchFighter((f) => ({ ...f, portrait: undefined }))}
            >
              {t('remove')}
            </button>
          )}
        </div>

        {/* Name & Keywords */}
        <div className="field-group">
          <label className="field-label" htmlFor="ftr-name-input">
            {t('fighterNameLabel')}
          </label>
          <div className="row-wrap" style={{ flexWrap: 'nowrap' }}>
            <input
              id="ftr-name-input"
              type="text"
              value={fighter.customName}
              onChange={(e) => patchFighter((f) => ({ ...f, customName: e.target.value }))}
            />
            <button
              type="button"
              className="btn"
              onClick={() =>
                patchFighter((f) => ({
                  ...f,
                  customName: generateFighterName(tpl.factionId, tpl.id),
                }))
              }
              title="Generate d66 Name"
              aria-label="Generate random name"
            >
              <Dices size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="badge-row" style={{ marginTop: '0.2rem' }}>
            {kws.map((kw) => (
              <span key={kw} className="badge">
                {kw}
              </span>
            ))}
            <span className="badge badge-accent">
              Rank {rank} ({fighter.experience} XP)
            </span>
            {(fighter.pendingAdvances ?? 0) > 0 && (
              <span className="badge badge-gold">
                ★ {fighter.pendingAdvances} Pending Advance(s)
              </span>
            )}
          </div>
        </div>

        {/* 7 Values */}
        <div className="stat-grid-7" aria-label="Effective values">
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

        {/* Special Rules (Clickable) */}
        {tpl.specialRules.length > 0 && (
          <div className="row-wrap">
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

        {/* Misbegotten Bloodline Mutations */}
        {tpl.mutations && (
          <div className="card-elevated">
            <span className="field-label">Bloodline Mutation (Misbegotten)</span>
            <select
              aria-label="Bloodline mutation"
              value={fighter.mutationId ?? ''}
              onChange={(e) => {
                const newMutId = e.target.value || undefined;
                const oldMutCost =
                  tpl.mutations?.find((m) => m.id === fighter.mutationId)?.cost ?? 0;
                const newMutCost = tpl.mutations?.find((m) => m.id === newMutId)?.cost ?? 0;
                const diff = newMutCost - oldMutCost;
                onUpdateWarband((wb) => ({
                  ...wb,
                  silver: wb.silver - diff,
                  fighters: wb.fighters.map((f) =>
                    f.instanceId === fighter.instanceId ? { ...f, mutationId: newMutId } : f
                  ),
                }));
              }}
            >
              <option value="">No mutation (+0s)</option>
              {tpl.mutations.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (+{m.cost}s) — {m.description}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Section Tabs */}
        <div className="subtab-list" role="tablist" aria-label={lang === 'es' ? 'Secciones del guerrero' : 'Fighter sections'}>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={section === 'gear'}
            onClick={() => setSection('gear')}
          >
            {t('wargearTab')} ({meleeSlotsUsed}/2 {lang === 'es' ? 'CaC' : 'Melee'}, {fighter.rangedId ? 1 : 0}/1 {lang === 'es' ? 'Dist.' : 'Rng'},{' '}
            {nonHeldItemsCount}/2 {lang === 'es' ? 'Obj.' : 'It'})
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={section === 'skills'}
            onClick={() => setSection('skills')}
          >
            {t('skillsSpellsTab')}
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={section === 'advances'}
            onClick={() => setSection('advances')}
          >
            {lang === 'es'
              ? `EXP, Avances${(fighter.pendingAdvances ?? 0) > 0 ? ` (${fighter.pendingAdvances})` : ''} y Heridas`
              : `XP, Advances${(fighter.pendingAdvances ?? 0) > 0 ? ` (${fighter.pendingAdvances})` : ''} & Injuries`}
          </button>
        </div>

        {section === 'gear' && (
          <div className="stack">
            {/* Equipped Wargear */}
            <div className="card-elevated">
              <div className="row-between">
                <h3>{lang === 'es' ? 'Equipo equipado' : 'Equipped Wargear'}</h3>
                <span className="small muted">
                  {isPreCampaign
                    ? lang === 'es'
                      ? 'Precampaña: vender devuelve 100%'
                      : 'Pre-campaign: sell refunds 100%'
                    : lang === 'es'
                    ? 'Campaña: vender devuelve 50% (redondeado arriba)'
                    : 'Campaign: sell refunds 50% (rounded up)'}
                </span>
              </div>

              {fighter.meleeIds.length === 0 &&
                !fighter.rangedId &&
                !fighter.armourId &&
                fighter.itemIds.length === 0 &&
                fighter.relicWeaponIds.length === 0 && (
                  <p className="muted">No purchased gear (uses {meleeWeapons[0]?.name}).</p>
                )}

              {fighter.meleeIds.map((mId, idx) => {
                const w = MELEE_WEAPONS[mId];
                const locked = includedSet.has(mId);
                return (
                  <div key={`${mId}_${idx}`} className="row-between">
                    <div>
                      <strong>{w?.name ?? mId}</strong>{' '}
                      <span className="small muted">
                        (Melee · {w?.attacks} Atk · Rend {w?.rend} · {w?.damage}/{w?.critDamage})
                      </span>
                      {w && w.traits.length > 0 && (
                        <div className="row-wrap" style={{ marginTop: '0.2rem' }}>
                          {w.traits.map((tr) => (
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
                        </div>
                      )}
                    </div>
                    {!locked && (
                      <div className="row-wrap">
                        {!isPreCampaign && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => removeGear('melee', idx, 'stash')}
                          >
                            <ArrowDownToLine size={14} aria-hidden="true" /> Stash
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => removeGear('melee', idx, 'sell')}
                        >
                          <Trash2 size={14} aria-hidden="true" /> Sell
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {fighter.rangedId && rangedWeapon && (
                <div className="row-between">
                  <div>
                    <strong>{rangedWeapon.name}</strong>{' '}
                    <span className="small muted">
                      (Rng {rangedWeapon.range} · {rangedWeapon.attacks} Atk · Rend{' '}
                      {rangedWeapon.rend} · {rangedWeapon.damage}/{rangedWeapon.critDamage})
                    </span>
                    {rangedWeapon.traits.length > 0 && (
                      <div className="row-wrap" style={{ marginTop: '0.2rem' }}>
                        {rangedWeapon.traits.map((tr) => (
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
                      </div>
                    )}
                  </div>
                  <div className="row-wrap">
                    {!isPreCampaign && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => removeGear('ranged', 0, 'stash')}
                      >
                        <ArrowDownToLine size={14} aria-hidden="true" /> Stash
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => removeGear('ranged', 0, 'sell')}
                    >
                      <Trash2 size={14} aria-hidden="true" /> Sell
                    </button>
                  </div>
                </div>
              )}

              {fighter.armourId && ARMOURS[fighter.armourId] && (
                <div className="row-between">
                  <div>
                    <strong>{ARMOURS[fighter.armourId].name}</strong>{' '}
                    <span className="small muted">({ARMOURS[fighter.armourId].rules})</span>
                  </div>
                  {!includedSet.has(fighter.armourId) && (
                    <div className="row-wrap">
                      {!isPreCampaign && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => removeGear('armour', 0, 'stash')}
                        >
                          <ArrowDownToLine size={14} aria-hidden="true" /> Stash
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeGear('armour', 0, 'sell')}
                      >
                        <Trash2 size={14} aria-hidden="true" /> Sell
                      </button>
                    </div>
                  )}
                </div>
              )}

              {fighter.itemIds.map((iId, idx) => {
                const it = ITEMS[iId];
                return (
                  <div key={`${iId}_${idx}`} className="row-between">
                    <div>
                      <strong>{it?.name ?? iId}</strong>{' '}
                      {it?.isHeldItem && <span className="badge">Held Item</span>}
                      <div className="small muted">{it?.rules}</div>
                    </div>
                    <div className="row-wrap">
                      {!isPreCampaign && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => removeGear('item', idx, 'stash')}
                        >
                          <ArrowDownToLine size={14} aria-hidden="true" /> Stash
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeGear('item', idx, 'sell')}
                      >
                        <Trash2 size={14} aria-hidden="true" /> Sell
                      </button>
                    </div>
                  </div>
                );
              })}

              {fighter.relicWeaponIds.map((rwId, idx) => {
                const w = MELEE_WEAPONS[rwId] ?? RANGED_WEAPONS[rwId];
                return (
                  <div key={`${rwId}_${idx}`} className="row-between">
                    <div>
                      <strong>{w?.name ?? rwId}</strong>{' '}
                      <span className="badge badge-gold">Relic</span>
                    </div>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => removeGear('relicWeapon', idx, 'stash')}
                      >
                        <ArrowDownToLine size={14} aria-hidden="true" /> Stash
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeGear('relicWeapon', idx, 'sell')}
                      >
                        <Trash2 size={14} aria-hidden="true" /> Sell
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Equip from Stash */}
            {equippableStashEntries.length > 0 && !tpl.cannotEquipOtherWargear && (
              <div className="card">
                <h3>Equip from Stash (Free)</h3>
                {equippableStashEntries.map((entry) => {
                  const label =
                    MELEE_WEAPONS[entry.refId]?.name ??
                    RANGED_WEAPONS[entry.refId]?.name ??
                    ARMOURS[entry.refId]?.name ??
                    ITEMS[entry.refId]?.name ??
                    entry.customName ??
                    entry.refId;
                  return (
                    <div key={entry.instanceId} className="row-between">
                      <span>{label}</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => equipFromStash(entry)}
                      >
                        Equip
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Buy Armoury */}
            {tpl.cannotEquipOtherWargear ? (
              <p className="muted">
                This fighter cannot equip additional wargear ({tpl.naturalWeapons?.map((w) => w.name).join(', ')}).
              </p>
            ) : (
              <div className="stack">
                {avail.melee.length > 0 && (
                  <div className="card">
                    <h3>
                      <Swords size={16} aria-hidden="true" /> Melee Weapons ({meleeSlotsUsed}/2)
                    </h3>
                    {avail.melee.map((w) => (
                      <div key={w.id} className="row-between">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{w.name}</strong>{' '}
                          <span className="badge badge-gold">{w.cost}s</span>
                          <div className="small muted">
                            Atk {w.attacks} | Rend {w.rend} | Dmg {w.damage}/{w.critDamage}
                          </div>
                          {w.traits.length > 0 && (
                            <div className="row-wrap" style={{ marginTop: '0.2rem' }}>
                              {w.traits.map((tr) => (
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
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={
                            meleeSlotsUsed >= 2 || w.cost === null || warband.silver < w.cost
                          }
                          onClick={() => buyAndEquipMelee(w.id)}
                        >
                          <Plus size={14} aria-hidden="true" /> {w.cost}s
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {avail.ranged.length > 0 && (
                  <div className="card">
                    <h3>Ranged Weapons ({fighter.rangedId ? 1 : 0}/1)</h3>
                    {avail.ranged.map((w) => (
                      <div key={w.id} className="row-between">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{w.name}</strong>{' '}
                          <span className="badge badge-gold">{w.cost}s</span>
                          <div className="small muted">
                            Rng {w.range} | Atk {w.attacks} | Rend {w.rend} | Dmg {w.damage}/
                            {w.critDamage}
                          </div>
                          {w.traits.length > 0 && (
                            <div className="row-wrap" style={{ marginTop: '0.2rem' }}>
                              {w.traits.map((tr) => (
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
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={
                            Boolean(fighter.rangedId) ||
                            w.cost === null ||
                            warband.silver < w.cost
                          }
                          onClick={() => buyAndEquipRanged(w.id)}
                        >
                          <Plus size={14} aria-hidden="true" /> {w.cost}s
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {avail.armour.length > 0 && (
                  <div className="card">
                    <h3>
                      <Shield size={16} aria-hidden="true" /> Armour ({fighter.armourId ? 1 : 0}/1)
                    </h3>
                    {avail.armour.map((a) => (
                      <div key={a.id} className="row-between">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{a.name}</strong>{' '}
                          <span className="badge badge-gold">{a.cost}s</span>
                          <div className="small muted">{a.rules}</div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={Boolean(fighter.armourId) || warband.silver < a.cost}
                          onClick={() => buyAndEquipArmour(a.id)}
                        >
                          <Plus size={14} aria-hidden="true" /> {a.cost}s
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {avail.items.length > 0 && (
                  <div className="card">
                    <h3>Items ({nonHeldItemsCount}/2 Items, Held count in Melee)</h3>
                    {avail.items.map((it) => {
                      const slotFull = it.isHeldItem
                        ? meleeSlotsUsed >= 2
                        : nonHeldItemsCount >= 2;
                      return (
                        <div key={it.id} className="row-between">
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <strong>{it.name}</strong>{' '}
                            <span className="badge badge-gold">{it.cost}s</span>{' '}
                            {it.isHeldItem && <span className="badge">Held Item</span>}
                            <div className="small muted">{it.rules}</div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={slotFull || it.cost === null || warband.silver < it.cost}
                            onClick={() => buyAndEquipItem(it.id)}
                          >
                            <Plus size={14} aria-hidden="true" /> {it.cost}s
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {section === 'skills' && (
          <div className="stack">
            {tpl.spellLoreIds.length > 0 && (
              <div className="card">
                <div className="row-between">
                  <h3>
                    <Sparkles size={16} aria-hidden="true" /> Signature Spells (Starting:{' '}
                    {tpl.signatureSpellPicks})
                  </h3>
                  <span className="badge">{fighter.signatureSpellIds.length} picked</span>
                </div>
                {tpl.spellLoreIds.map((loreId) => {
                  const lore = SPELL_LORES[loreId];
                  if (!lore) return null;
                  return (
                    <div key={lore.id} className="stack">
                      <span className="field-label">{lore.name}</span>
                      {lore.spells.map((sp) => {
                        const checked = fighter.signatureSpellIds.includes(sp.id);
                        return (
                          <label
                            key={sp.id}
                            className="card-elevated"
                            style={{ cursor: 'pointer', flexDirection: 'row', alignItems: 'flex-start' }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSignatureSpell(sp.id)}
                            />
                            <div>
                              <strong>
                                {sp.roll}. {sp.name}
                              </strong>{' '}
                              <span className="badge">{sp.castingValue}+</span>{' '}
                              <span className="small muted">({sp.keyword})</span>
                              <div className="small muted">{sp.description}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="card">
              <div className="row-between">
                <h3>Skills (Starting: {tpl.startingSkillPicks})</h3>
                <span className="badge">{fighter.skillIds.length} picked</span>
              </div>
              <p className="small muted">
                No duplicate skills are allowed in the same warband. Only eligible skills are shown.
              </p>
              {eligibleSkills.map((sk) => {
                const checked = fighter.skillIds.includes(sk.id);
                return (
                  <label
                    key={sk.id}
                    className="card-elevated"
                    style={{ cursor: 'pointer', flexDirection: 'row', alignItems: 'flex-start' }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSkill(sk.id)}
                    />
                    <div>
                      <strong>{sk.name}</strong>{' '}
                      <span className="small muted">({sk.tableName})</span>
                      <div className="small muted">{sk.description}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {section === 'advances' && (
          <div className="stack">
            {(fighter.pendingAdvances ?? 0) > 0 && (
              <div className="card-elevated card-warning">
                <div className="row-between">
                  <h3>★ {lang === 'es' ? 'Tiradas de avance pendientes:' : 'Pending Advancement Rolls:'} {fighter.pendingAdvances}</h3>
                  <button type="button" className="btn btn-sm btn-gold" onClick={() => rollAdvancement()}>
                    <Dices size={14} aria-hidden="true" /> {lang === 'es' ? 'Tirar d6 en la App' : 'Roll d6 in App'}
                  </button>
                </div>
                <div className="field-group">
                  <span className="field-label">{lang === 'es' ? 'O introduce tu tirada de d6 físico:' : 'Or enter your physical d6 roll:'}</span>
                  <div className="row-wrap">
                    {[1, 2, 3, 4, 5, 6].map((die) => (
                      <button
                        key={die}
                        type="button"
                        className="btn btn-sm"
                        style={{ minWidth: '2.3rem', justifyContent: 'center' }}
                        onClick={() => rollAdvancement(die)}
                      >
                        {die}
                      </button>
                    ))}
                  </div>
                </div>
                {lastAdvanceRoll && (
                  <div className="card" style={{ padding: '0.55rem 0.7rem' }}>
                    <strong>
                      d6 = {lastAdvanceRoll.roll} ({lastAdvanceRoll.title}):
                    </strong>{' '}
                    <span className="small">{lastAdvanceRoll.desc}</span>
                  </div>
                )}
                <div className="row-wrap">
                  <button type="button" className="btn btn-sm" onClick={() => applyStatAdvance('initiative')}>
                    +1 {lang === 'es' ? 'Iniciativa' : 'Initiative'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => applyStatAdvance('willpower')}>
                    +1 {lang === 'es' ? 'Voluntad' : 'Willpower'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => applyStatAdvance('move')}>
                    +1" {lang === 'es' ? 'Mov.' : 'Move'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => applyStatAdvance('life')}>
                    +1 {lang === 'es' ? 'Vida' : 'Life'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => applyStatAdvance('blade')}>
                    +1 {lang === 'es' ? 'Filo' : 'Blade'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => applyStatAdvance('bow')}>
                    +1 {lang === 'es' ? 'Arco' : 'Bow'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      patchFighter((f) => ({
                        ...f,
                        pendingAdvances: Math.max(0, (f.pendingAdvances ?? 0) - 1),
                      }));
                      setSection('skills');
                    }}
                  >
                    {lang === 'es' ? 'Predestinado: Elegir Habilidad / Hechizo' : 'Fated: Pick Skill / Spell'}
                  </button>
                </div>
              </div>
            )}

            <div className="card">
              <h3>{lang === 'es' ? 'Experiencia y Putrefacción Negra' : 'Experience & Black Rot'}</h3>
              <div className="kpi-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="exp-input">
                    {lang === 'es' ? `Experiencia (Rango ${rank})` : `Experience (Rank ${rank})`}
                  </label>
                  <input
                    id="exp-input"
                    type="number"
                    min={0}
                    value={fighter.experience}
                    onChange={(e) =>
                      patchFighter((f) => ({
                        ...f,
                        experience: Math.max(0, parseInt(e.target.value || '0', 10)),
                      }))
                    }
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="rot-input">
                    Black Rot (0–3; 4 = Killed)
                  </label>
                  <input
                    id="rot-input"
                    type="number"
                    min={0}
                    max={4}
                    value={fighter.blackRot}
                    onChange={(e) =>
                      patchFighter((f) => ({
                        ...f,
                        blackRot: Math.max(0, Math.min(4, parseInt(e.target.value || '0', 10))),
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="card">
              <h3>Permanent Stat Advances</h3>
              <div className="kpi-grid">
                {(
                  [
                    ['move', 'Move (+1")'],
                    ['blade', 'Blade (+1)'],
                    ['bow', 'Bow (+1)'],
                    ['initiative', 'Initiative (+1)'],
                    ['willpower', 'Willpower (+1)'],
                    ['life', 'Life (+1)'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="row-between card-elevated">
                    <span className="small">
                      <strong>{label}</strong>: +{fighter.advances[key]}
                    </span>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          patchFighter((f) => ({
                            ...f,
                            advances: { ...f.advances, [key]: Math.max(0, f.advances[key] - 1) },
                          }))
                        }
                      >
                        -
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          patchFighter((f) => ({
                            ...f,
                            advances: { ...f.advances, [key]: f.advances[key] + 1 },
                          }))
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <h3>Injuries ({fighter.injuries.length})</h3>
              {fighter.injuries.length === 0 ? (
                <p className="muted">No active injuries.</p>
              ) : (
                fighter.injuries.map((inj) => (
                  <div key={inj.instanceId} className="row-between card-elevated">
                    <div>
                      <strong>{inj.name}</strong>{' '}
                      <span className={`badge ${inj.permanent ? 'badge-danger' : 'badge-warning'}`}>
                        {inj.permanent ? 'Permanent' : 'Temporary'}
                      </span>
                      <div className="small muted">{inj.description}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        patchFighter((f) => ({
                          ...f,
                          injuries: f.injuries.filter((x) => x.instanceId !== inj.instanceId),
                        }))
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
