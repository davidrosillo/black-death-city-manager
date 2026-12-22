import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  ChevronRight,
  Crown,
  Dices,
  EyeOff,
  Flag,
  Flame,
  Heart,
  Minus,
  Package,
  Play,
  Plus,
  RotateCcw,
  Skull,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { MISCAST_TABLE, MISFIRE_TABLE, SCENARIOS, UNDERDOG_BONUS_TABLE } from '../data/campaignAndScenarios';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import { ITEMS, WEAPON_TRAITS } from '../data/wargear';
import type {
  ActiveBattleState,
  BattleActionSnapshot,
  FighterBattleState,
  FinishedBattlePayload,
  RoundStep,
  Warband,
} from '../types/game';
export type { FinishedBattlePayload };
import {
  calculateWarbandRating,
  getEffectiveFighterKeywords,
  getEffectiveStats,
  getFighterDisplayMeleeWeapons,
  getFighterDisplayRangedWeapon,
  getTemplate,
  rollD3,
  rollD6,
  uid,
} from '../utils/rulesEngine';
import { DicePromptModal, type DicePromptRequest } from './DicePromptModal';
import { ModalDialog } from './ModalDialog';
import type { InspectedRule } from './RuleInspectorModal';
import { useI18n } from '../i18n';

interface BattleViewProps {
  warband: Warband;
  onUpdateWarband: (updater: (wb: Warband) => Warband) => void;
  onFinishBattleToAftermath: (payload: FinishedBattlePayload) => void;
  onInspectRule: (rule: InspectedRule) => void;
}

const ROUND_STEPS: { id: RoundStep; label: string }[] = [
  { id: 'priority', label: '1. Priority' },
  { id: 'start_of_round', label: '2. Start' },
  { id: 'activations', label: '3. Activations' },
  { id: 'end_of_round', label: '4. End Round' },
  { id: 'flee_test', label: '5. Flee Test' },
];

export const BattleView: React.FC<BattleViewProps> = ({
  warband,
  onUpdateWarband,
  onFinishBattleToAftermath,
  onInspectRule,
}) => {
  const { lang, t, loc } = useI18n();
  const roundSteps = useMemo(
    () =>
      lang === 'es'
        ? [
            { id: 'priority' as RoundStep, label: '1. Prioridad' },
            { id: 'start_of_round' as RoundStep, label: '2. Inicio' },
            { id: 'activations' as RoundStep, label: '3. Activaciones' },
            { id: 'end_of_round' as RoundStep, label: '4. Fin Ronda' },
            { id: 'flee_test' as RoundStep, label: '5. Chequeo Huida' },
          ]
        : ROUND_STEPS,
    [lang]
  );
  const myRating = useMemo(() => calculateWarbandRating(warband), [warband]);
  const previousRivals = useMemo(() => {
    const map = new Map<string, number | undefined>();
    for (const rec of warband.campaignLog) {
      const clean = rec.opponentName.trim();
      if (clean && !map.has(clean)) {
        map.set(clean, rec.opponentRating);
      }
    }
    return Array.from(map.entries()).map(([name, rating]) => ({ name, rating }));
  }, [warband.campaignLog]);

  const setupKey = `bdc_battle_setup_v1_${warband.id}`;
  const filtersKey = `bdc_battle_filters_v2_${warband.id}`;

  const loadSavedSetup = () => {
    try {
      const raw = localStorage.getItem(setupKey);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  };

  const loadSavedFilters = () => {
    try {
      const raw = localStorage.getItem(filtersKey);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  };

  const initialSetup = useMemo(() => loadSavedSetup(), [warband.id]);
  const initialFilters = useMemo(() => loadSavedFilters(), [warband.id]);

  const [opponentName, setOpponentName] = useState<string>(() => initialSetup?.opponentName ?? 'Rival Warband');
  const [opponentRating, setOpponentRating] = useState<number>(() => initialSetup?.opponentRating ?? myRating);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(() => initialSetup?.selectedScenarioId ?? SCENARIOS[0].id);
  const [selectedTwistIdx, setSelectedTwistIdx] = useState<number>(() => initialSetup?.selectedTwistIdx ?? 0);
  const [underdogNotes, setUnderdogNotes] = useState<string[]>(() => initialSetup?.underdogNotes ?? []);
  const [customGroupCount, setCustomGroupCount] = useState<number | null>(() => initialSetup?.customGroupCount ?? null);
  const [groupAssignments, setGroupAssignments] = useState<Record<string, number>>(() => initialSetup?.groupAssignments ?? {});
  const [reserveGroups, setReserveGroups] = useState<number[]>(() => {
    if (Array.isArray(initialSetup?.reserveGroups)) return initialSetup.reserveGroups;
    const sc = SCENARIOS.find((s) => s.id === (initialSetup?.selectedScenarioId ?? SCENARIOS[0].id)) ?? SCENARIOS[0];
    const n = Math.max(1, initialSetup?.customGroupCount ?? sc.battleGroups);
    return n > 1 ? Array.from({ length: n - 1 }, (_, i) => i + 2) : [];
  });

  const [filterMode, setFilterMode] = useState<'deployed' | 'pending' | 'alive' | 'all'>(
    () => initialFilters?.filterMode ?? 'deployed'
  );
  const [showReservesOutsideStart, setShowReservesOutsideStart] = useState(false);

  useEffect(() => {
    if (warband.activeBattle) return;
    try {
      localStorage.setItem(
        setupKey,
        JSON.stringify({
          opponentName,
          opponentRating,
          selectedScenarioId,
          selectedTwistIdx,
          underdogNotes,
          customGroupCount,
          groupAssignments,
          reserveGroups,
        })
      );
    } catch {}
  }, [
    setupKey,
    warband.activeBattle,
    opponentName,
    opponentRating,
    selectedScenarioId,
    selectedTwistIdx,
    underdogNotes,
    customGroupCount,
    groupAssignments,
    reserveGroups,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(filtersKey, JSON.stringify({ filterMode }));
    } catch {}
  }, [filtersKey, filterMode]);
  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [showEndBattleModal, setShowEndBattleModal] = useState(false);
  const [endResult, setEndResult] = useState<'win' | 'loss' | 'draw'>('win');
  const [treasuresClaimed, setTreasuresClaimed] = useState(0);
  const [battleToast, setBattleToast] = useState<string | null>(null);
  const [killFeedbackId, setKillFeedbackId] = useState<string | null>(null);
  const killFeedbackTimerRef = useRef<number | null>(null);
  const [showSummonModal, setShowSummonModal] = useState(false);
  const [dicePrompt, setDicePrompt] = useState<DicePromptRequest | null>(null);

  const battle = warband.activeBattle;
  const setupScenario = SCENARIOS.find((s) => s.id === selectedScenarioId) ?? SCENARIOS[0];
  const setupGroupCount = Math.max(1, customGroupCount ?? setupScenario.battleGroups);
  const setupEligibleFighters = warband.fighters.filter((f) => f.missesNextBattles <= 0);
  const getAssignedGroup = (fighterId: string, idx: number) => {
    const raw = groupAssignments[fighterId] ?? (idx % setupGroupCount) + 1;
    return Math.min(setupGroupCount, Math.max(1, raw));
  };

  const ratingDiff = Math.abs(myRating - opponentRating);
  const underdogSide: 'us' | 'opponent' | 'tie' =
    myRating < opponentRating ? 'us' : opponentRating < myRating ? 'opponent' : 'tie';
  const underdogRollCount = ratingDiff >= 100 ? Math.min(5, Math.floor(ratingDiff / 100)) : 0;

  const rollRandomScenario = () => {
    const r = rollD6();
    const picked = r <= 5 ? SCENARIOS[r - 1] : rollD6() <= 3 ? SCENARIOS[5] : SCENARIOS[6];
    setSelectedScenarioId(picked.id);
    setSelectedTwistIdx(0);
    setCustomGroupCount(null);
    const n = picked.battleGroups ?? 1;
    setReserveGroups(n > 1 ? Array.from({ length: n - 1 }, (_, i) => i + 2) : []);
  };

  const rollRandomTwist = () => {
    const sc = setupScenario;
    const roll = sc.twistDie === 'd3' ? rollD3() : rollD6();
    setSelectedTwistIdx(Math.min(sc.twists.length - 1, roll - 1));
  };

  const rollUnderdogBonuses = () => {
    if (underdogRollCount === 0) return;
    setDicePrompt({
      title: `Underdog Bonus (${underdogRollCount}× d6)`,
      subtitle: 'Roll physical dice or in the app. Duplicate numbers are discarded.',
      mode: underdogRollCount > 1 ? 'multi_d6' : 'd6',
      diceCount: underdogRollCount,
      describe: (vals) =>
        vals
          .map((r, i) => {
            const dup = vals.indexOf(r) !== i;
            const entry = UNDERDOG_BONUS_TABLE.find((u) => u.roll === String(r));
            return dup ? `Die ${i + 1} (${r}): Duplicate` : `Die ${i + 1} (${r}): ${entry?.name}`;
          })
          .join(' · '),
      onConfirm: (vals) => {
        const seen = new Set<number>();
        const results: string[] = [];
        vals.forEach((r, i) => {
          if (seen.has(r)) {
            results.push(`Die ${i + 1}: ${r} (Duplicate — discarded)`);
          } else {
            seen.add(r);
            const entry = UNDERDOG_BONUS_TABLE.find((u) => u.roll === String(r));
            results.push(`Die ${i + 1} (${r}): ${entry?.name} — ${entry?.description}`);
          }
        });
        setUnderdogNotes(results);
      },
    });
  };

  const startBattle = () => {
    const eligibleFighters = setupEligibleFighters;
    const numGroups = setupGroupCount;
    const fighterStates: Record<string, FighterBattleState> = {};

    eligibleFighters.forEach((f, idx) => {
      const eff = getEffectiveStats(f);
      const assignedGroup = getAssignedGroup(f.instanceId, idx);
      const startsInReserve = reserveGroups.includes(assignedGroup);

      const preparedSpellIds: string[] = [];
      const engPoints = 0;

      fighterStates[f.instanceId] = {
        fighterId: f.instanceId,
        currentLife: eff.life,
        activatedThisRound: false,
        surgeActivatedThisRound: false,
        hidden: false,
        poisoned: false,
        drawnPower: false,
        drainedMagic: false,
        holdingTreasure: false,
        escapedWithTreasure: false,
        takenDown: false,
        entwined: false,
        disorientated: false,
        weaponNeedsReload: false,
        weaponClogged: false,
        oneUseSpentIds: [],
        preparedSpellIds,
        engineeringPoints: engPoints,
        witchfireTokens: 0,
        transformed: false,
        enemiesTakenDown: 0,
        battleGroup: assignedGroup,
        inReserve: startsInReserve,
      };
    });

    const newBattle: ActiveBattleState = {
      id: uid('bat'),
      startedAt: new Date().toISOString(),
      scenarioId: setupScenario.id,
      twistIndex: selectedTwistIdx,
      totalBattleGroups: numGroups,
      round: 1,
      roundStep: 'priority',
      priorityHolder: null,
      opponentName: opponentName.trim() || 'Rival Warband',
      opponentRating,
      underdog: underdogSide,
      underdogBonusNotes: underdogNotes,
      myVictoryMarks: 0,
      opponentVictoryMarks: 0,
      firstBloodAwarded: false,
      fighterStates,
      summonedFighters: [],
      battleLog: [`Battle started: ${setupScenario.name} (${setupScenario.twists[selectedTwistIdx]?.name ?? ''})`],
    };

    try {
      localStorage.removeItem(setupKey);
    } catch {}
    onUpdateWarband((wb) => ({ ...wb, activeBattle: newBattle }));
  };

  const patchBattle = (
    fn: (b: ActiveBattleState) => ActiveBattleState,
    recordHistory = true
  ) => {
    onUpdateWarband((wb) => {
      if (!wb.activeBattle) return wb;
      const prev = wb.activeBattle;
      const next = fn(prev);
      if (next === prev) return wb;
      if (!recordHistory) {
        return { ...wb, activeBattle: next };
      }
      const { actionHistory: _ah, roundHistory: _rh, ...snap } = prev;
      const nextHistory: BattleActionSnapshot[] = [...(prev.actionHistory ?? []).slice(-29), snap];
      return {
        ...wb,
        activeBattle: {
          ...next,
          actionHistory: nextHistory,
        },
      };
    });
  };

  const undoLastBattleAction = () => {
    patchBattle((b) => {
      const hist = b.actionHistory ?? [];
      if (hist.length === 0) return b;
      const prev = hist[hist.length - 1];
      return {
        ...prev,
        roundHistory: b.roundHistory,
        actionHistory: hist.slice(0, -1),
      };
    }, false);
    setBattleToast('Last battle action undone.');
  };

  const patchFighterBattle = (
    fighterId: string,
    fn: (fs: FighterBattleState) => FighterBattleState
  ) => {
    patchBattle((b) => {
      const current = b.fighterStates[fighterId];
      if (!current) return b;
      return {
        ...b,
        fighterStates: {
          ...b.fighterStates,
          [fighterId]: fn(current),
        },
      };
    });
  };

  if (!battle) {
    const unavailableCount = warband.fighters.filter((f) => f.missesNextBattles > 0).length;
    return (
      <div className="stack">
        <section className="card">
          <div className="row-between">
            <h2>{t('battleSetupTitle')}</h2>
            <span className="badge badge-accent">{lang === 'es' ? 'Nuestra VB:' : 'Our WR:'} {myRating}</span>
          </div>

          {unavailableCount > 0 && (
            <div className="badge badge-warning">
              {lang === 'es'
                ? `${unavailableCount} guerrero(s) deben perderse esta batalla por recuperación/letargo.`
                : `${unavailableCount} fighter(s) must miss this battle due to recovery/slumber.`}
            </div>
          )}

          {previousRivals.length > 0 && (
            <div className="field-group">
              <label className="field-label" htmlFor="prev-rival-select">
                {lang === 'es' ? 'Seleccionar rival de campaña (o introducir uno nuevo)' : 'Select Campaign Rival (or enter new below)'}
              </label>
              <select
                id="prev-rival-select"
                value={previousRivals.some((r) => r.name === opponentName) ? opponentName : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setOpponentName(val);
                }}
              >
                <option value="">{lang === 'es' ? '— Nueva banda rival —' : '— New Rival Warband —'}</option>
                {previousRivals.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                    {r.rating !== undefined ? ` (${lang === 'es' ? 'Última VB:' : 'Last WR:'} ${r.rating})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="kpi-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="opp-name">
                {lang === 'es' ? 'Rival' : 'Opponent'}
              </label>
              <input
                id="opp-name"
                type="text"
                value={opponentName}
                onChange={(e) => setOpponentName(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="opp-wr">
                {lang === 'es' ? 'Valoración de banda rival' : 'Opponent Warband Rating'}
              </label>
              <input
                id="opp-wr"
                type="number"
                min={0}
                value={opponentRating}
                onChange={(e) => setOpponentRating(Math.max(0, parseInt(e.target.value || '0', 10)))}
              />
            </div>
          </div>

          <div className="card-elevated">
            <div className="row-between">
              <strong>
                {lang === 'es' ? 'Desventaja (Underdog): ' : 'Underdog: '}
                {underdogSide === 'us'
                  ? lang === 'es'
                    ? 'Nuestra Banda'
                    : 'Our Warband'
                  : underdogSide === 'opponent'
                  ? lang === 'es'
                    ? 'Rival'
                    : 'Opponent'
                  : lang === 'es'
                  ? 'Empate (Desempate)'
                  : 'Tie (Roll-off)'}
              </strong>
              <span className="badge">
                {lang === 'es' ? `Diferencia WR: ${ratingDiff}` : `WR Difference: ${ratingDiff}`}
              </span>
            </div>
            {underdogRollCount > 0 ? (
              <div className="stack">
                <div className="row-between">
                  <span className="small muted">
                    {underdogSide === 'us'
                      ? lang === 'es'
                        ? 'Obtenemos'
                        : 'We get'
                      : lang === 'es'
                      ? 'El rival obtiene'
                      : 'Opponent gets'}{' '}
                    <strong>{underdogRollCount}</strong>{' '}
                    {lang === 'es' ? 'tirada(s) de Bonificación Underdog.' : 'Underdog Bonus roll(s).'}
                  </span>
                  {underdogSide === 'us' && (
                    <button type="button" className="btn btn-sm btn-gold" onClick={rollUnderdogBonuses}>
                      <Dices size={14} aria-hidden="true" />{' '}
                      {lang === 'es' ? 'Tirar Bonificaciones' : 'Roll Bonuses'}
                    </button>
                  )}
                </div>
                {underdogNotes.map((n, i) => (
                  <div key={i} className="small">
                    {n}
                  </div>
                ))}
              </div>
            ) : (
              <span className="small muted">
                {lang === 'es'
                  ? 'Diferencia < 100 WR: sin bonificaciones de Underdog.'
                  : 'Difference < 100 WR: no Underdog bonuses.'}
              </span>
            )}
          </div>

          <div className="field-group">
            <div className="row-between">
              <label className="field-label" htmlFor="scen-select">
                {lang === 'es' ? 'Escenario' : 'Scenario'}
              </label>
              <button type="button" className="btn btn-sm" onClick={rollRandomScenario}>
                <Dices size={14} aria-hidden="true" />{' '}
                {lang === 'es' ? 'Tirar Escenario (2d6)' : 'Roll Scenario (2d6)'}
              </button>
            </div>
            <select
              id="scen-select"
              value={selectedScenarioId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedScenarioId(nextId);
                setSelectedTwistIdx(0);
                setCustomGroupCount(null);
                const sc = SCENARIOS.find((s) => s.id === nextId);
                const n = sc?.battleGroups ?? 1;
                setReserveGroups(n > 1 ? Array.from({ length: n - 1 }, (_, i) => i + 2) : []);
              }}
            >
              {SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.number}. {loc(sc.name)} ({sc.rollHint})
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <div className="row-between">
              <label className="field-label" htmlFor="twist-select">
                {lang === 'es' ? 'Giro' : 'Twist'} ({setupScenario.twistDie})
              </label>
              <button type="button" className="btn btn-sm" onClick={rollRandomTwist}>
                <Dices size={14} aria-hidden="true" />{' '}
                {lang === 'es' ? 'Tirar Giro' : 'Roll Twist'} ({setupScenario.twistDie})
              </button>
            </div>
            <select
              id="twist-select"
              value={selectedTwistIdx}
              onChange={(e) => setSelectedTwistIdx(Number(e.target.value))}
            >
              {setupScenario.twists.map((tw, idx) => (
                <option key={tw.name} value={idx}>
                  {tw.roll} — {tw.name}
                </option>
              ))}
            </select>
            <div className="card-elevated small">
              <div>
                <strong>{setupScenario.victoryTitle}</strong> · {setupScenario.battleGroups} Battle
                Groups · Reinforcements: {setupScenario.reinforcementsRound}
              </div>
              <div className="muted">
                <strong>Twist:</strong> {setupScenario.twists[selectedTwistIdx]?.description}
              </div>
            </div>
          </div>

            {/* Battle Groups & Reserves Setup */}
          <div className="card-elevated">
            <div className="row-between">
              <div>
                <strong>{t('battleGroupsTitle')}</strong>
                <div className="small muted">
                  {lang === 'es' ? 'Refuerzos:' : 'Reinforcements:'} {setupScenario.reinforcementsRound}{' '}
                  {lang === 'es' ? '(ajusta grupos si el Giro los modifica)' : '(adjust groups if Twist modifies them)'}
                </div>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const next: Record<string, number> = {};
                    setupEligibleFighters.forEach((f, idx) => {
                      next[f.instanceId] = (idx % setupGroupCount) + 1;
                    });
                    setGroupAssignments(next);
                  }}
                >
                  {t('autoDistribute')}
                </button>
                <div className="life-stepper">
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Decrease battle groups"
                    onClick={() => setCustomGroupCount(Math.max(1, setupGroupCount - 1))}
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <span className="life-val">{setupGroupCount}G</span>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Increase battle groups"
                    onClick={() => setCustomGroupCount(Math.min(6, setupGroupCount + 1))}
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {(() => {
              const counts = Array.from({ length: setupGroupCount }, (_, i) => i + 1).map(
                (g) => setupEligibleFighters.filter((f, idx) => getAssignedGroup(f.instanceId, idx) === g).length
              );
              const balanced = counts.length <= 1 || Math.max(...counts) - Math.min(...counts) <= 1;
              return (
                <div className="badge-row" style={{ marginTop: '0.4rem' }}>
                  <span className={`badge ${balanced ? 'badge-plague' : 'badge-warning'}`}>
                    {balanced
                      ? lang === 'es'
                        ? `Grupos equilibrados (${counts.join(' / ')})`
                        : `Balanced groups (${counts.join(' / ')})`
                      : lang === 'es'
                      ? `⚠️ Desigual (${counts.join(' / ')}) — deben ser lo más iguales posible`
                      : `⚠️ Unequal (${counts.join(' / ')}) — must be as equal as possible`}
                  </span>
                </div>
              );
            })()}

            <div className="stack" style={{ marginTop: '0.5rem', gap: '0.35rem' }}>
              <div className="small">
                <strong>
                  {lang === 'es'
                    ? 'Despliegue inicial (elige qué grupos empiezan en mesa y cuáles en reserva):'
                    : 'Initial Deployment (choose which groups start on the field vs in reserve):'}
                </strong>
              </div>
              <div className="row-wrap">
                {Array.from({ length: setupGroupCount }, (_, i) => i + 1).map((g) => {
                  const count = setupEligibleFighters.filter(
                    (f, idx) => getAssignedGroup(f.instanceId, idx) === g
                  ).length;
                  const isRes = reserveGroups.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      className={`toggle-chip ${isRes ? 'badge-warning' : 'badge-plague'}`}
                      aria-pressed={!isRes}
                      onClick={() =>
                        setReserveGroups((prev) =>
                          isRes ? prev.filter((x) => x !== g) : [...prev, g]
                        )
                      }
                    >
                      {lang === 'es' ? `Grupo ${g}` : `Group ${g}`} ({count}):{' '}
                      {isRes
                        ? lang === 'es'
                          ? '⏳ En Reserva'
                          : '⏳ In Reserve'
                        : lang === 'es'
                        ? '✓ Desplegado en mesa'
                        : '✓ Deployed on Field'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="stack" style={{ marginTop: '0.5rem', gap: '0.35rem' }}>
              {setupEligibleFighters.map((f, idx) => {
                const assigned = getAssignedGroup(f.instanceId, idx);
                return (
                  <div key={f.instanceId} className="row-between small">
                    <span>{f.customName}</span>
                    <div className="row-wrap" style={{ gap: '0.25rem' }}>
                      {Array.from({ length: setupGroupCount }, (_, i) => i + 1).map((g) => (
                        <button
                          key={g}
                          type="button"
                          className={`btn btn-sm ${assigned === g ? 'btn-primary' : ''}`}
                          style={{ padding: '0.2rem 0.5rem', minWidth: '2.1rem' }}
                          onClick={() =>
                            setGroupAssignments((prev) => ({ ...prev, [f.instanceId]: g }))
                          }
                        >
                          G{g}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button type="button" className="btn btn-primary" onClick={startBattle}>
            <Play size={18} aria-hidden="true" /> {t('startBattleBtn')}
          </button>
        </section>

        <DicePromptModal request={dicePrompt} onClose={() => setDicePrompt(null)} />
      </div>
    );
  }

  const activeScenario = SCENARIOS.find((s) => s.id === battle.scenarioId) ?? SCENARIOS[0];
  const activeTwist =
    battle.twistIndex !== null ? activeScenario.twists[battle.twistIndex] : undefined;

  const battleFighters = warband.fighters.filter((f) => Boolean(battle.fighterStates[f.instanceId]));
  const bloodiedOrDownCount = battleFighters.filter((f) => {
    const fs = battle.fighterStates[f.instanceId];
    return fs.takenDown || fs.currentLife === 1;
  }).length;
  const needsFleeTest = bloodiedOrDownCount >= 5;
  const hasBannerOnField = battleFighters.some((f) => {
    const fs = battle.fighterStates[f.instanceId];
    if (fs.takenDown || fs.escapedWithTreasure) return false;
    return (
      f.itemIds.includes('guild_banner') ||
      f.itemIds.includes('clan_banner') ||
      f.itemIds.includes('ancient_banner') ||
      f.itemIds.includes('cloister_icon')
    );
  });

  const advanceRound = () => {
    patchBattle((b) => {
      const snapshot = {
        round: b.round,
        roundStep: b.roundStep,
        priorityHolder: b.priorityHolder,
        fighterStates: b.fighterStates,
        summonedFighters: b.summonedFighters,
      };
      const nextStates: Record<string, FighterBattleState> = {};
      for (const [id, fs] of Object.entries(b.fighterStates)) {
        nextStates[id] = {
          ...fs,
          activatedThisRound: false,
          surgeActivatedThisRound: false,
          disorientated: false,
        };
      }
      return {
        ...b,
        round: b.round + 1,
        roundStep: 'priority',
        priorityHolder: null,
        fighterStates: nextStates,
        summonedFighters: b.summonedFighters.map((s) => ({ ...s, activatedThisRound: false })),
        roundHistory: [...(b.roundHistory ?? []).slice(-19), snapshot],
      };
    });
  };

  const undoRound = () => {
    patchBattle((b) => {
      const hist = b.roundHistory ?? [];
      if (hist.length === 0) return b;
      const prev = hist[hist.length - 1];
      return {
        ...b,
        round: prev.round,
        roundStep: prev.roundStep,
        priorityHolder: prev.priorityHolder,
        fighterStates: prev.fighterStates,
        summonedFighters: prev.summonedFighters,
        roundHistory: hist.slice(0, -1),
      };
    });
  };

  const deployedFighters = battleFighters.filter((f) => !battle.fighterStates[f.instanceId]?.inReserve);
  const filteredFighters = battleFighters.filter((f) => {
    const fs = battle.fighterStates[f.instanceId];
    if (filterMode === 'deployed') return !fs.inReserve;
    if (filterMode === 'pending')
      return !fs.activatedThisRound && !fs.takenDown && !fs.escapedWithTreasure && !fs.inReserve;
    if (filterMode === 'alive') return !fs.inReserve && !fs.takenDown && !fs.escapedWithTreasure;
    return true;
  });

  const reserveFighters = battleFighters.filter((f) => battle.fighterStates[f.instanceId]?.inReserve);
  const reserveGroupNumbers = Array.from(
    new Set(reserveFighters.map((f) => battle.fighterStates[f.instanceId].battleGroup))
  ).sort((a, b) => a - b);

  const changeLife = (fId: string, delta: number, maxLife: number) => {
    patchFighterBattle(fId, (fs) => {
      const nextLife = Math.max(0, Math.min(maxLife, fs.currentLife + delta));
      const isDown = nextLife === 0;
      const clearPoison = fs.poisoned && (nextLife === 1 || delta > 0);
      return {
        ...fs,
        currentLife: nextLife,
        takenDown: isDown,
        poisoned: clearPoison ? false : fs.poisoned,
      };
    });
  };

  const castSpellQuick = (
    casterName: string,
    willpower: number,
    drawnPower: boolean,
    spellName: string,
    cv: number,
    critCv: number,
    fighterId: string
  ) => {
    const diceCount = drawnPower ? 2 : 1;
    setDicePrompt({
      title: `Cast ${spellName} — ${casterName}`,
      subtitle: `Roll ${diceCount}d6 + Willpower (${willpower}). CV ${cv}+ / Crit ${critCv}+.`,
      mode: diceCount > 1 ? 'multi_d6' : 'd6',
      diceCount,
      describe: (dice) => {
        const isMiscast =
          (diceCount === 1 && dice[0] === 1) || (diceCount >= 2 && dice[0] === dice[1]);
        const total = dice.reduce((a, b) => a + b, 0) + willpower;
        if (isMiscast) return `MISCAST! [${dice.join('+')}] — proceed to 2d6 Miscast Table`;
        if (total >= critCv) return `CRITICAL CAST! [${dice.join('+')}]+Wl(${willpower}) = ${total}`;
        if (total >= cv) return `Cast! [${dice.join('+')}]+Wl(${willpower}) = ${total}`;
        return `Failed [${dice.join('+')}]+Wl(${willpower}) = ${total} (needed ${cv}+)`;
      },
      onConfirm: (dice) => {
        const isMiscast =
          (diceCount === 1 && dice[0] === 1) || (diceCount >= 2 && dice[0] === dice[1]);
        const total = dice.reduce((a, b) => a + b, 0) + willpower;

        if (drawnPower) {
          patchFighterBattle(fighterId, (fs) => ({ ...fs, drawnPower: false }));
        }

        if (isMiscast) {
          setDicePrompt({
            title: `Miscast Table — ${casterName} (${spellName})`,
            subtitle: 'Roll 2d6 on the Miscast Table.',
            mode: 'multi_d6',
            diceCount: 2,
            describe: ([m1, m2]) => {
              const mSum = m1 + m2;
              const entry =
                mSum === 2
                  ? MISCAST_TABLE[0]
                  : mSum <= 5
                  ? MISCAST_TABLE[1]
                  : mSum <= 7
                  ? MISCAST_TABLE[2]
                  : MISCAST_TABLE[3];
              return `2d6 = ${mSum} → ${entry.name}: ${entry.description}`;
            },
            onConfirm: ([m1, m2]) => {
              const mSum = m1 + m2;
              const entry =
                mSum === 2
                  ? MISCAST_TABLE[0]
                  : mSum <= 5
                  ? MISCAST_TABLE[1]
                  : mSum <= 7
                  ? MISCAST_TABLE[2]
                  : MISCAST_TABLE[3];
              setBattleToast(
                `${casterName} (${spellName}): MISCAST! [${dice.join('+')}] -> 2d6=${mSum} ${entry.name}: ${entry.description}`
              );
            },
          });
        } else if (total >= critCv) {
          setBattleToast(
            `${casterName} (${spellName}): CRITICAL CAST! [${dice.join('+')}]+Wl(${willpower}) = ${total} (CV ${cv}+ / Crit ${critCv}+)`
          );
        } else if (total >= cv) {
          setBattleToast(
            `${casterName} (${spellName}): Cast! [${dice.join('+')}]+Wl(${willpower}) = ${total} (CV ${cv}+)`
          );
        } else {
          setBattleToast(
            `${casterName} (${spellName}): Failed [${dice.join('+')}]+Wl(${willpower}) = ${total} (needed ${cv}+)`
          );
        }
      },
    });
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="row-between">
          <div>
            <div className="row-wrap">
              <h2>{t('roundLabel', { n: battle.round })}</h2>
              <span className="badge badge-accent">{loc(activeScenario.name)}</span>
            </div>
            {activeTwist && <div className="small muted">{lang === 'es' ? 'Giro:' : 'Twist:'} {loc(activeTwist.name)}</div>}
          </div>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={() => setShowScenarioModal(true)}>
              {lang === 'es' ? 'Reglas del Escenario' : 'Scenario Rules'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                const autoRes =
                  battle.myVictoryMarks > battle.opponentVictoryMarks
                    ? 'win'
                    : battle.myVictoryMarks < battle.opponentVictoryMarks
                    ? 'loss'
                    : 'draw';
                setEndResult(autoRes);
                const heldOrEscaped = Object.values(battle.fighterStates).filter(
                  (fs) => fs.holdingTreasure || fs.escapedWithTreasure
                ).length;
                setTreasuresClaimed(heldOrEscaped);
                setShowEndBattleModal(true);
              }}
            >
              <Flag size={14} aria-hidden="true" /> {lang === 'es' ? 'Fin de Batalla' : 'End Battle'}
            </button>
          </div>
        </div>

        <div className="subtab-list" role="tablist" aria-label={lang === 'es' ? 'Secuencia de ronda' : 'Round sequence'}>
          {roundSteps.map((st) => (
            <button
              key={st.id}
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={battle.roundStep === st.id}
              onClick={() => patchBattle((b) => ({ ...b, roundStep: st.id }))}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="kpi-grid">
          <div className="kpi-box">
            <div className="kpi-label">{lang === 'es' ? `Prioridad Ronda ${battle.round}` : `Round ${battle.round} Priority`}</div>
            <div className="row-wrap" style={{ marginTop: '0.25rem' }}>
              <button
                type="button"
                className="toggle-chip"
                aria-pressed={battle.priorityHolder === 'us'}
                onClick={() => patchBattle((b) => ({ ...b, priorityHolder: 'us' }))}
              >
                {lang === 'es' ? 'Nosotros' : 'Us'}
              </button>
              <button
                type="button"
                className="toggle-chip"
                aria-pressed={battle.priorityHolder === 'opponent'}
                onClick={() => patchBattle((b) => ({ ...b, priorityHolder: 'opponent' }))}
              >
                Opponent
              </button>
            </div>
          </div>

          <div className="kpi-box">
            <div className="kpi-label">
              {lang === 'es' ? 'Marcas de Victoria' : 'Victory Marks'}
            </div>
            <div className="row-between" style={{ marginTop: '0.25rem', gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.15rem', alignItems: 'center' }}>
                <span className="small muted">{lang === 'es' ? 'Nosotros' : 'Us'}</span>
                <div className="life-stepper">
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Decrease our victory marks"
                    onClick={() =>
                      patchBattle((b) => ({ ...b, myVictoryMarks: Math.max(0, b.myVictoryMarks - 1) }))
                    }
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <span className="life-val">{battle.myVictoryMarks}</span>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Increase our victory marks"
                    onClick={() =>
                      patchBattle((b) => ({ ...b, myVictoryMarks: b.myVictoryMarks + 1 }))
                    }
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="stack" style={{ gap: '0.15rem', alignItems: 'center' }}>
                <span className="small muted">
                  {battle.opponentName === 'Rival Warband' && lang === 'es'
                    ? 'Banda rival'
                    : battle.opponentName}
                </span>
                <div className="life-stepper">
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Decrease opponent victory marks"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        opponentVictoryMarks: Math.max(0, b.opponentVictoryMarks - 1),
                      }))
                    }
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <span className="life-val">{battle.opponentVictoryMarks}</span>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Increase opponent victory marks"
                    onClick={() =>
                      patchBattle((b) => ({ ...b, opponentVictoryMarks: b.opponentVictoryMarks + 1 }))
                    }
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          className={`row-between card-elevated ${needsFleeTest ? 'card-danger' : ''}`}
          style={{ padding: '0.55rem 0.75rem' }}
        >
          <div className="small">
            <strong>{lang === 'es' ? 'Malheridos o Abatidos:' : 'Bloodied or Taken Down:'}</strong> {bloodiedOrDownCount} / 5
            {needsFleeTest && (lang === 'es' ? ' — ¡Chequeo de huida obligatorio al fin de ronda!' : ' — Flee Test required at end of round!')}
            {hasBannerOnField && (lang === 'es' ? ' (Estandarte activo: puedes repetir Chequeo de Huida)' : ' (Banner active: may re-roll Flee Test)')}
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setDicePrompt({
                  title: lang === 'es' ? 'Chequeo de Huida (d6)' : 'Flee Test (d6)',
                  subtitle: lang === 'es' ? '1: La banda huye y la batalla termina. 2–6: La banda resiste.' : '1: Warband flees and battle ends. 2–6: Warband holds.',
                  mode: 'd6',
                  describe: ([r]) =>
                    r === 1
                      ? lang === 'es'
                        ? 'd6 = 1 → ¡La banda HUYE y la batalla termina!'
                        : 'd6 = 1 → Warband FLEES and battle ends!'
                      : lang === 'es'
                      ? `d6 = ${r} (2+) → La banda resiste.`
                      : `d6 = ${r} (2+) → Warband holds.`,
                  onConfirm: ([r]) => {
                    setBattleToast(
                      r === 1
                        ? lang === 'es'
                          ? 'Chequeo de Huida: 1 — ¡La banda HUYE y la batalla termina!'
                          : 'Flee Test: 1 — Warband FLEES and battle ends!'
                        : lang === 'es'
                        ? `Chequeo de Huida: ${r} (2+) — La banda resiste.`
                        : `Flee Test: ${r} (2+) — Warband holds.`
                    );
                  },
                });
              }}
            >
              {lang === 'es' ? 'Chequeo de Huida (d6)' : 'Flee Test (d6)'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!battle.actionHistory?.length}
              onClick={undoLastBattleAction}
              title={lang === 'es' ? 'Deshacer última acción' : 'Undo last battle action'}
            >
              <RotateCcw size={14} aria-hidden="true" /> {t('undoBtn')}
              {battle.actionHistory?.length ? ` (${battle.actionHistory.length})` : ''}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!battle.roundHistory?.length}
              onClick={undoRound}
              title={lang === 'es' ? 'Volver a la ronda anterior' : 'Go back to previous round'}
            >
              <ArrowLeft size={14} aria-hidden="true" /> {lang === 'es' ? 'Ronda Ant.' : 'Prev Round'}
            </button>
            <button type="button" className="btn btn-sm btn-gold" onClick={advanceRound}>
              <RotateCcw size={14} aria-hidden="true" /> {t('nextRound')}
            </button>
          </div>
        </div>

        {battleToast && (
          <div className="card-elevated" role="status" aria-live="polite">
            <div className="row-between">
              <strong className="small">{battleToast}</strong>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setBattleToast(null)}
              >
                OK
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="row-between">
        <div className="row-wrap">
          <button
            type="button"
            className="toggle-chip"
            aria-pressed={filterMode === 'deployed'}
            onClick={() => setFilterMode('deployed')}
          >
            {lang === 'es' ? 'Desplegados' : 'Deployed'} ({deployedFighters.length})
          </button>
          <button
            type="button"
            className="toggle-chip"
            aria-pressed={filterMode === 'pending'}
            onClick={() => setFilterMode('pending')}
          >
            {lang === 'es' ? 'Pendientes' : 'Pending'} (
            {
              battleFighters.filter(
                (f) =>
                  !battle.fighterStates[f.instanceId].activatedThisRound &&
                  !battle.fighterStates[f.instanceId].takenDown &&
                  !battle.fighterStates[f.instanceId].escapedWithTreasure &&
                  !battle.fighterStates[f.instanceId].inReserve
              ).length
            }
            )
          </button>
          <button
            type="button"
            className="toggle-chip"
            aria-pressed={filterMode === 'alive'}
            onClick={() => setFilterMode('alive')}
          >
            {lang === 'es' ? 'En pie' : 'Standing'}
          </button>
          <button
            type="button"
            className="toggle-chip"
            aria-pressed={filterMode === 'all'}
            onClick={() => setFilterMode('all')}
          >
            {lang === 'es' ? 'Todos' : 'All'} ({battleFighters.length})
          </button>
        </div>

        <div className="row-wrap">
          <button type="button" className="btn btn-sm" onClick={() => setShowSummonModal(true)}>
            <Plus size={14} aria-hidden="true" /> {lang === 'es' ? 'Invocar / Rata Bomba' : 'Summon / Bomb Rat'}
          </button>
        </div>
      </div>

      {reserveFighters.length > 0 && battle.roundStep !== 'start_of_round' && !showReservesOutsideStart && (
        <div className="card-elevated row-between small" style={{ padding: '0.45rem 0.75rem' }}>
          <span>
            <strong>
              {lang === 'es'
                ? `En reserva: ${reserveFighters.length}`
                : `In Reserve: ${reserveFighters.length}`}
            </strong>{' '}
            ({reserveGroupNumbers.map((g) => `G${g}`).join(', ')}) ·{' '}
            <span className="muted">
              {lang === 'es'
                ? `Refuerzos: ${activeScenario.reinforcementsRound} (en 2. Inicio)`
                : `Reinforcements: ${activeScenario.reinforcementsRound} (in 2. Start)`}
            </span>
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowReservesOutsideStart(true)}
          >
            {lang === 'es' ? 'Ver reservas' : 'Show Reserves'}
          </button>
        </div>
      )}

      {reserveFighters.length > 0 && (battle.roundStep === 'start_of_round' || showReservesOutsideStart) && (
        <section className="card-elevated card-warning stack">
          <div className="row-between">
            <div className="small">
              <strong>
                {lang === 'es'
                  ? `Reservas por Grupo (${reserveFighters.length} guerrero${reserveFighters.length === 1 ? '' : 's'})`
                  : `Reserves by Group (${reserveFighters.length} fighter(s))`}
              </strong>{' '}
              · {lang === 'es' ? 'Refuerzos:' : 'Reinforcements:'} {activeScenario.reinforcementsRound}
              {battle.roundStep === 'start_of_round' && (
                <span className="badge badge-gold" style={{ marginLeft: '0.4rem' }}>
                  {lang === 'es' ? 'Paso de Inicio: Tirar refuerzos' : 'Start of Round: Roll Reinforcements'}
                </span>
              )}
            </div>
            {battle.roundStep !== 'start_of_round' && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowReservesOutsideStart(false)}
              >
                {lang === 'es' ? 'Ocultar' : 'Hide'}
              </button>
            )}
          </div>

          {reserveGroupNumbers.map((g) => {
            const grpFighters = reserveFighters.filter(
              (f) => battle.fighterStates[f.instanceId]?.battleGroup === g
            );
            const hasStragglers = activeTwist?.name === 'Stragglers';
            const hasEncircle = activeTwist?.name === 'Encircle';
            const classifyRoll = (r: number): 'delayed' | 'arrival' | 'outflank' => {
              if (r <= 2 || (hasStragglers && r === 3)) return 'delayed';
              if (r === 6 || (hasEncircle && r === 5)) return 'outflank';
              return 'arrival';
            };
            return (
              <div key={g} className="card stack" style={{ padding: '0.55rem 0.7rem', gap: '0.45rem' }}>
                <div className="row-between">
                  <strong className="small">
                    {lang === 'es' ? `Grupo de Batalla ${g}` : `Battle Group ${g}`} ({grpFighters.length})
                  </strong>
                  <div className="row-wrap">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        const logs: string[] = [];
                        patchBattle((b) => {
                          const nextStates = { ...b.fighterStates };
                          for (const rf of grpFighters) {
                            const st = nextStates[rf.instanceId];
                            if (!st || !st.inReserve) continue;
                            const name = rf.customName || getTemplate(rf.templateId)?.name || 'Fighter';
                            if (st.delayed) {
                              nextStates[rf.instanceId] = { ...st, inReserve: false, delayed: false };
                              logs.push(
                                `${name}: ${lang === 'es' ? 'Llegada automática (estaba Retrasado)' : 'Auto-Arrival (was Delayed)'}`
                              );
                            } else {
                              const r = rollD6();
                              const outcome = classifyRoll(r);
                              if (outcome === 'delayed') {
                                nextStates[rf.instanceId] = { ...st, inReserve: true, delayed: true };
                                logs.push(`${name}: d6=${r} → ${lang === 'es' ? 'Retrasado (llega sig. ronda)' : 'Delayed (auto next round)'}`);
                              } else if (outcome === 'outflank') {
                                nextStates[rf.instanceId] = { ...st, inReserve: false, delayed: false };
                                logs.push(`${name}: d6=${r} → ${lang === 'es' ? 'Flanqueo (3" cualquier borde)' : 'Outflank (3" any edge)'}`);
                              } else {
                                nextStates[rf.instanceId] = { ...st, inReserve: false, delayed: false };
                                logs.push(`${name}: d6=${r} → ${lang === 'es' ? 'Llegada (3" borde entrada)' : 'Arrival (3" entry edge)'}`);
                              }
                            }
                          }
                          return {
                            ...b,
                            fighterStates: nextStates,
                            battleLog: [...logs, ...b.battleLog].slice(0, 40),
                          };
                        });
                        setBattleToast(logs.join(' | '));
                      }}
                    >
                      <Dices size={14} aria-hidden="true" />{' '}
                      {lang === 'es' ? `Tirar Refuerzos G${g}` : `Roll Reinforcements G${g}`}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        patchBattle((b) => {
                          const nextStates = { ...b.fighterStates };
                          for (const [id, st] of Object.entries(nextStates)) {
                            if (st.battleGroup === g && st.inReserve) {
                              nextStates[id] = { ...st, inReserve: false, delayed: false };
                            }
                          }
                          return { ...b, fighterStates: nextStates };
                        })
                      }
                    >
                      {lang === 'es' ? 'Desplegar todos' : 'Deploy All'}
                    </button>
                  </div>
                </div>
                <div className="stack" style={{ gap: '0.3rem' }}>
                  {grpFighters.map((rf) => {
                    const st = battle.fighterStates[rf.instanceId];
                    const tplName = loc(getTemplate(rf.templateId)?.name || 'Fighter');
                    const name = rf.customName || tplName;
                    return (
                      <div key={rf.instanceId} className="row-between small">
                        <div className="row-wrap">
                          <span>
                            <strong>{name}</strong>{' '}
                            <span className="muted">({tplName})</span>
                          </span>
                          {st?.delayed && (
                            <span className="badge badge-danger">
                              {lang === 'es' ? 'RETRASADO → Llegada auto.' : 'DELAYED → Auto-Arrival'}
                            </span>
                          )}
                        </div>
                        <div className="row-wrap">
                          {!st?.delayed && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                setDicePrompt({
                                  title: `${lang === 'es' ? 'Refuerzos' : 'Reinforcements'}: ${name}`,
                                  subtitle: lang === 'es'
                                    ? '1-2: Retrasado (llega auto. sig. ronda) · 3-5: Llegada · 6: Flanqueo'
                                    : '1-2: Delayed (auto next round) · 3-5: Arrival · 6: Outflank',
                                  mode: 'd6',
                                  describe: ([r]) => {
                                    const out = classifyRoll(r);
                                    if (out === 'delayed') return lang === 'es' ? `d6=${r} → Retrasado` : `d6=${r} → Delayed`;
                                    if (out === 'outflank') return lang === 'es' ? `d6=${r} → Flanqueo` : `d6=${r} → Outflank`;
                                    return lang === 'es' ? `d6=${r} → Llegada` : `d6=${r} → Arrival`;
                                  },
                                  onConfirm: ([r]) => {
                                    const out = classifyRoll(r);
                                    patchFighterBattle(rf.instanceId, (x) => ({
                                      ...x,
                                      inReserve: out === 'delayed',
                                      delayed: out === 'delayed',
                                    }));
                                    setBattleToast(
                                      `${name}: d6=${r} → ${
                                        out === 'delayed'
                                          ? lang === 'es' ? 'Retrasado' : 'Delayed'
                                          : out === 'outflank'
                                          ? lang === 'es' ? 'Flanqueo' : 'Outflank'
                                          : lang === 'es' ? 'Llegada' : 'Arrival'
                                      }`
                                    );
                                  },
                                });
                              }}
                            >
                              d6
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm btn-gold"
                            onClick={() =>
                              patchFighterBattle(rf.instanceId, (x) => ({
                                ...x,
                                inReserve: false,
                                delayed: false,
                              }))
                            }
                          >
                            {t('arriveFromReserves')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {battle.summonedFighters.length > 0 && (
        <div className="stack">
          <span className="field-label">Summoned / Bomb Rats ({battle.summonedFighters.length})</span>
          {battle.summonedFighters.map((sf) => (
            <div key={sf.id} className="card-elevated">
              <div className="row-between">
                <div>
                  <strong>{sf.name}</strong>{' '}
                  {sf.fuseLength !== undefined && (
                    <span className="badge badge-danger">Fuse: {sf.fuseLength}</span>
                  )}
                  <div className="small muted">{sf.notes}</div>
                </div>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="toggle-chip"
                    aria-pressed={sf.activatedThisRound}
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        summonedFighters: b.summonedFighters.map((x) =>
                          x.id === sf.id ? { ...x, activatedThisRound: !x.activatedThisRound } : x
                        ),
                      }))
                    }
                  >
                    {sf.activatedThisRound ? 'Activated' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        summonedFighters: b.summonedFighters.filter((x) => x.id !== sf.id),
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="stack">
        {filteredFighters.map((f) => {
          const tpl = getTemplate(f.templateId);
          if (!tpl) return null;
          const fs = battle.fighterStates[f.instanceId];
          const baseEff = getEffectiveStats(f);
          const isBeastForm = fs.transformed && tpl.transformsToForm;
          const stats = isBeastForm ? tpl.transformsToForm!.stats : baseEff;
          const maxLife = stats.life;
          const isBloodied = fs.currentLife === 1 && !fs.takenDown;
          const melees = isBeastForm
            ? tpl.transformsToForm!.naturalWeapons
            : getFighterDisplayMeleeWeapons(f);
          const ranged = isBeastForm ? null : getFighterDisplayRangedWeapon(f);
          const kws = getEffectiveFighterKeywords(f);
          const isCaster = kws.includes('Wizard') || kws.includes('Priest');

          const knownSpells = tpl.spellLoreIds.flatMap((lid) => SPELL_LORES[lid]?.spells ?? []);
          const preparedOrSigIds = Array.from(
            new Set([...f.signatureSpellIds, ...fs.preparedSpellIds])
          );

          const weaponTraits = Array.from(
            new Set([...melees.flatMap((w) => w.traits), ...(ranged ? ranged.traits : [])])
          );

          const cardClasses = [
            'card',
            isBloodied ? 'fighter-card-bloodied' : '',
            fs.takenDown ? 'fighter-card-down' : '',
            fs.activatedThisRound && !fs.takenDown ? 'fighter-card-activated' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <article key={f.instanceId} className={cardClasses}>
              <div className="card-header">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row-wrap">
                    {f.portrait && (
                      <img
                        src={f.portrait}
                        alt={f.customName || tpl.name}
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '6px',
                          objectFit: 'cover',
                          border: '1px solid var(--border-subtle)',
                        }}
                      />
                    )}
                    {kws.includes('Leader') && <Crown size={15} color="var(--gold)" aria-hidden="true" />}
                    <h3 style={{ fontSize: '1.02rem' }}>
                      {f.customName || tpl.name}
                      {isBeastForm ? ' [LYCANFELL BEAST]' : ''}
                    </h3>
                    <span className="badge">G{fs.battleGroup}</span>
                    {fs.inReserve && (
                      <span className="badge badge-warning">
                        {lang === 'es' ? 'EN RESERVA' : 'IN RESERVE'}
                      </span>
                    )}
                    {fs.delayed && (
                      <span className="badge badge-danger">
                        {lang === 'es' ? 'RETRASADO' : 'DELAYED'}
                      </span>
                    )}
                  </div>
                  <div className="badge-row" style={{ marginTop: '0.2rem' }}>
                    {isBloodied && (
                      <span className="badge badge-warning">
                        <AlertOctagon size={12} aria-hidden="true" /> BLOODIED: Move OR Action
                      </span>
                    )}
                    {fs.takenDown && (
                      <span className="badge badge-danger">
                        <Skull size={12} aria-hidden="true" /> TAKEN DOWN
                      </span>
                    )}
                    {fs.escapedWithTreasure && (
                      <span className="badge badge-gold">Escaped w/ Treasure</span>
                    )}
                    {fs.enemiesTakenDown > 0 && (
                      <span className="badge badge-gold">
                        <Skull size={12} aria-hidden="true" /> {fs.enemiesTakenDown}{' '}
                        {fs.enemiesTakenDown === 1 ? 'Kill' : 'Kills'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="life-stepper" aria-label={`Life for ${f.customName}`}>
                  <Heart size={15} color="var(--danger)" aria-hidden="true" />
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Decrease 1 life"
                    onClick={() => changeLife(f.instanceId, -1, maxLife)}
                  >
                    <Minus size={15} aria-hidden="true" />
                  </button>
                  <span className="life-val">
                    {fs.currentLife}/{maxLife}
                  </span>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label="Increase 1 life"
                    onClick={() => changeLife(f.instanceId, +1, maxLife)}
                  >
                    <Plus size={15} aria-hidden="true" />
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
                  {(() => {
                    const unwieldy = !f.skillIds.includes('vet_great_weapon_master')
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
                  <span className="stat-label">Bw</span>
                  <span className="stat-val">{stats.bow ? `${stats.bow}+` : '-'}</span>
                  {f.skillIds.includes('vet_steady_aim') &&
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
                  <span className="stat-label">Ar</span>
                  <span className="stat-val">{stats.armour ? `${stats.armour}+` : '-'}</span>
                  {f.skillIds.includes('gm_shield_expert') &&
                    f.itemIds.includes('shield') &&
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
                  <span className="stat-label">In</span>
                  <span className="stat-val">{stats.initiative}</span>
                  {weaponTraits.includes('Brace') && (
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
                  <span className="stat-label">Wl</span>
                  <span className="stat-val">{stats.willpower}</span>
                </div>
                <div className="stat-cell">
                  <span className="stat-label">Kills</span>
                  <span className="stat-val">{fs.enemiesTakenDown}</span>
                </div>
              </div>

              <div className="row-wrap" style={{ marginTop: '0.25rem' }}>
                <span className="small muted">
                  {lang === 'es' ? 'XP Escenario:' : 'Scenario XP:'}{' '}
                  <strong>+{(battle.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0}</strong>
                </span>
                {activeScenario.id === 'deadly_encounter' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        firstBloodAwarded: true,
                        scenarioBonusXpByFighter: {
                          ...(b.scenarioBonusXpByFighter ?? {}),
                          [f.instanceId]:
                            ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 10,
                        },
                      }))
                    }
                  >
                    {lang === 'es' ? '+10 Primera Sangre' : '+10 First Blood'}
                  </button>
                )}
                {(activeScenario.id === 'plunder' || activeScenario.id === 'search_the_ruins') && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        scenarioBonusXpByFighter: {
                          ...(b.scenarioBonusXpByFighter ?? {}),
                          [f.instanceId]:
                            ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 10,
                        },
                      }))
                    }
                  >
                    +10 Escaped
                  </button>
                )}
                {activeScenario.id === 'hold_ground' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        scenarioBonusXpByFighter: {
                          ...(b.scenarioBonusXpByFighter ?? {}),
                          [f.instanceId]:
                            ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 1,
                        },
                      }))
                    }
                  >
                    +1 Hold Ground
                  </button>
                )}
                {activeScenario.id === 'the_chapel' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        scenarioBonusXpByFighter: {
                          ...(b.scenarioBonusXpByFighter ?? {}),
                          [f.instanceId]:
                            ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 10,
                        },
                      }))
                    }
                  >
                    +10 Chapel
                  </button>
                )}
                {activeScenario.id === 'protect_the_target' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        scenarioBonusXpByFighter: {
                          ...(b.scenarioBonusXpByFighter ?? {}),
                          [f.instanceId]:
                            ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 20,
                        },
                      }))
                    }
                  >
                    +20 Hit/Hitter
                  </button>
                )}
                {activeScenario.id === 'raid_the_guild_hall' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      patchBattle((b) => ({
                        ...b,
                        scenarioBonusXpByFighter: {
                          ...(b.scenarioBonusXpByFighter ?? {}),
                          [f.instanceId]:
                            ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 5,
                        },
                      }))
                    }
                  >
                    +5 Hall
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    patchBattle((b) => ({
                      ...b,
                      scenarioBonusXpByFighter: {
                        ...(b.scenarioBonusXpByFighter ?? {}),
                        [f.instanceId]:
                          ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) + 1,
                      },
                    }))
                  }
                >
                  +1 XP
                </button>
                {((battle.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() =>
                        patchBattle((b) => ({
                          ...b,
                          scenarioBonusXpByFighter: {
                            ...(b.scenarioBonusXpByFighter ?? {}),
                            [f.instanceId]: Math.max(
                              0,
                              ((b.scenarioBonusXpByFighter ?? {})[f.instanceId] ?? 0) - 1
                            ),
                          },
                        }))
                      }
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Reset scenario XP for this fighter to 0"
                      onClick={() =>
                        patchBattle((b) => ({
                          ...b,
                          scenarioBonusXpByFighter: {
                            ...(b.scenarioBonusXpByFighter ?? {}),
                            [f.instanceId]: 0,
                          },
                        }))
                      }
                    >
                      Reset
                    </button>
                  </>
                )}
              </div>

              <div className="row-wrap">
                {fs.inReserve ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-gold"
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        inReserve: false,
                        delayed: false,
                      }))
                    }
                  >
                    {t('arriveFromReserves')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`btn btn-sm ${fs.activatedThisRound ? '' : 'btn-primary'}`}
                    disabled={fs.takenDown || fs.escapedWithTreasure}
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        activatedThisRound: !x.activatedThisRound,
                      }))
                    }
                  >
                    {fs.activatedThisRound ? 'Activated ✓' : 'Activate'}
                  </button>
                )}

                {fs.activatedThisRound && !fs.takenDown && (
                  <button
                    type="button"
                    className="toggle-chip"
                    aria-pressed={fs.surgeActivatedThisRound}
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        surgeActivatedThisRound: !x.surgeActivatedThisRound,
                      }))
                    }
                  >
                    <Zap size={13} aria-hidden="true" /> Surge
                  </button>
                )}

                <button
                  type="button"
                  className="toggle-chip"
                  aria-pressed={fs.hidden}
                  onClick={() =>
                    patchFighterBattle(f.instanceId, (x) => ({ ...x, hidden: !x.hidden }))
                  }
                >
                  <EyeOff size={13} aria-hidden="true" /> Hidden
                </button>

                <button
                  type="button"
                  className="toggle-chip"
                  aria-pressed={fs.poisoned}
                  onClick={() =>
                    patchFighterBattle(f.instanceId, (x) => ({ ...x, poisoned: !x.poisoned }))
                  }
                >
                  <Skull size={13} aria-hidden="true" /> Poison
                </button>

                <button
                  type="button"
                  className="toggle-chip"
                  aria-pressed={fs.holdingTreasure}
                  onClick={() =>
                    patchFighterBattle(f.instanceId, (x) => ({
                      ...x,
                      holdingTreasure: !x.holdingTreasure,
                    }))
                  }
                >
                  <Package size={13} aria-hidden="true" /> Treasure
                </button>

                {fs.holdingTreasure && (
                  <button
                    type="button"
                    className="btn btn-sm btn-gold"
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        holdingTreasure: false,
                        escapedWithTreasure: true,
                      }))
                    }
                  >
                    Escaped w/ Treasure
                  </button>
                )}
                {fs.escapedWithTreasure && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        escapedWithTreasure: false,
                        holdingTreasure: true,
                      }))
                    }
                  >
                    Undo Escaped
                  </button>
                )}
                {!fs.inReserve && !fs.takenDown && !fs.escapedWithTreasure && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    title={lang === 'es' ? 'Enviar guerrero a la Reserva' : 'Move fighter back to Reserve'}
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        inReserve: true,
                        delayed: false,
                      }))
                    }
                  >
                    {lang === 'es' ? 'A Reserva' : 'To Reserve'}
                  </button>
                )}

                <button
                  type="button"
                  className={killFeedbackId === f.instanceId ? 'btn btn-sm btn-gold' : 'btn btn-sm'}
                  onClick={() => {
                    const nextKills = fs.enemiesTakenDown + 1;
                    patchFighterBattle(f.instanceId, (x) => ({
                      ...x,
                      enemiesTakenDown: x.enemiesTakenDown + 1,
                    }));
                    setKillFeedbackId(f.instanceId);
                    if (killFeedbackTimerRef.current !== null) {
                      window.clearTimeout(killFeedbackTimerRef.current);
                    }
                    killFeedbackTimerRef.current = window.setTimeout(() => {
                      setKillFeedbackId((cur) => (cur === f.instanceId ? null : cur));
                    }, 1800);
                    setBattleToast(
                      `${f.customName || loc(tpl.name)}: ${t('enemyDownBtn')} (${lang === 'es' ? 'Total' : 'Total'}: ${nextKills})`
                    );
                  }}
                >
                  {killFeedbackId === f.instanceId
                    ? `✓ +1 ${lang === 'es' ? 'Baja' : 'Kill'} (${fs.enemiesTakenDown})`
                    : fs.enemiesTakenDown > 0
                    ? `${t('enemyDownBtn')} (${fs.enemiesTakenDown})`
                    : t('enemyDownBtn')}
                </button>
                {fs.enemiesTakenDown > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    aria-label={lang === 'es' ? 'Deshacer 1 enemigo abatido' : 'Undo 1 enemy down'}
                    title={lang === 'es' ? 'Deshacer 1 enemigo abatido' : 'Undo 1 enemy down'}
                    onClick={() => {
                      const nextKills = Math.max(0, fs.enemiesTakenDown - 1);
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        enemiesTakenDown: Math.max(0, x.enemiesTakenDown - 1),
                      }));
                      setBattleToast(
                        `${f.customName || loc(tpl.name)}: ${lang === 'es' ? 'Bajas ajustadas a' : 'Kills adjusted to'} ${nextKills}`
                      );
                    }}
                  >
                    -1
                  </button>
                )}

                {tpl.transformsToForm && (
                  <button
                    type="button"
                    className="toggle-chip"
                    aria-pressed={fs.transformed}
                    onClick={() =>
                      patchFighterBattle(f.instanceId, (x) => ({
                        ...x,
                        transformed: !x.transformed,
                      }))
                    }
                  >
                    Beast Form
                  </button>
                )}
              </div>

              {(f.templateId === 'sparkseer' || f.templateId === 'sparkseers_apprentice') && (
                <div className="row-between small">
                  <span>
                    <strong>Engineering Points:</strong> {fs.engineeringPoints}
                  </span>
                  <div className="row-wrap">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={fs.engineeringPoints <= 0}
                      onClick={() =>
                        patchFighterBattle(f.instanceId, (x) => ({
                          ...x,
                          engineeringPoints: Math.max(0, x.engineeringPoints - 1),
                        }))
                      }
                    >
                      Spend 1 (-1)
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        patchFighterBattle(f.instanceId, (x) => ({
                          ...x,
                          engineeringPoints: x.engineeringPoints + 1,
                        }))
                      }
                    >
                      +1
                    </button>
                  </div>
                </div>
              )}

              {/* Weapons Strip */}
              <div className="small">
                <div className="row-wrap">
                  <Swords size={14} aria-hidden="true" />
                  {melees.map((w, i) => (
                    <span key={`${w.id}_${i}`} className="badge">
                      {w.name} ({w.attacks}A · R{w.rend} · {w.damage}/{w.critDamage})
                    </span>
                  ))}
                </div>

                {ranged && (
                  <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
                    <span className="badge badge-accent">
                      {ranged.name} ({ranged.range} · {ranged.attacks}A · R{ranged.rend} ·{' '}
                      {ranged.damage}/{ranged.critDamage})
                    </span>
                    {ranged.traits.includes('Reload') && (
                      <button
                        type="button"
                        className="toggle-chip"
                        aria-pressed={fs.weaponNeedsReload}
                        onClick={() =>
                          patchFighterBattle(f.instanceId, (x) => ({
                            ...x,
                            weaponNeedsReload: !x.weaponNeedsReload,
                          }))
                        }
                      >
                        {fs.weaponNeedsReload ? 'Needs Reload' : 'Loaded'}
                      </button>
                    )}
                    {ranged.traits.includes('Misfire') && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setDicePrompt({
                            title: `Misfire — ${f.customName} (${ranged.name})`,
                            subtitle: 'Roll d6 on the Misfire table.',
                            mode: 'd6',
                            describe: ([mr]) => {
                              const entry =
                                mr === 1
                                  ? MISFIRE_TABLE[0]
                                  : mr === 2
                                  ? MISFIRE_TABLE[1]
                                  : MISFIRE_TABLE[2];
                              return `d6 = ${mr} → ${entry.name}: ${entry.description}`;
                            },
                            onConfirm: ([mr]) => {
                              const entry =
                                mr === 1
                                  ? MISFIRE_TABLE[0]
                                  : mr === 2
                                  ? MISFIRE_TABLE[1]
                                  : MISFIRE_TABLE[2];
                              setBattleToast(
                                `${f.customName} Misfire (${ranged.name}): d6=${mr} ${entry.name} — ${entry.description}`
                              );
                              if (mr <= 2) {
                                patchFighterBattle(f.instanceId, (x) => ({
                                  ...x,
                                  weaponClogged: true,
                                }));
                              }
                            },
                          });
                        }}
                      >
                        <Flame size={13} aria-hidden="true" /> Misfire
                      </button>
                    )}
                    {fs.weaponClogged && (
                      <button
                        type="button"
                        className="badge badge-danger"
                        onClick={() =>
                          patchFighterBattle(f.instanceId, (x) => ({ ...x, weaponClogged: false }))
                        }
                      >
                        Clogged (tap to clear)
                      </button>
                    )}
                  </div>
                )}

                {/* Clickable Rule Chips for Weapon Traits, Skills & Special Rules */}
                {(weaponTraits.length > 0 || f.skillIds.length > 0 || tpl.specialRules.length > 0) && (
                  <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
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
                    {f.skillIds.map((skId) => {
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
                            })
                          }
                        >
                          ★ {sk.name}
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
              </div>

              {/* Spells Strip */}
              {isCaster && knownSpells.length > 0 && (
                <div className="card-elevated" style={{ padding: '0.55rem 0.7rem' }}>
                  <div className="row-between">
                    <span className="small">
                      <Sparkles size={14} aria-hidden="true" /> <strong>Magic (Wl {stats.willpower})</strong>
                    </span>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="toggle-chip"
                        aria-pressed={fs.drawnPower}
                        onClick={() =>
                          patchFighterBattle(f.instanceId, (x) => ({
                            ...x,
                            drawnPower: !x.drawnPower,
                          }))
                        }
                      >
                        Drawn Power (+1d6)
                      </button>
                      <button
                        type="button"
                        className="toggle-chip"
                        aria-pressed={fs.drainedMagic}
                        onClick={() =>
                          patchFighterBattle(f.instanceId, (x) => ({
                            ...x,
                            drainedMagic: !x.drainedMagic,
                          }))
                        }
                      >
                        Drained Magic
                      </button>
                    </div>
                  </div>
                  <div className="stack" style={{ gap: '0.35rem' }}>
                    {knownSpells
                      .filter((sp) => preparedOrSigIds.includes(sp.id))
                      .map((sp) => (
                        <div key={sp.id} className="row-between small">
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ textAlign: 'left', padding: 0, cursor: 'pointer', flex: 1 }}
                            onClick={() =>
                              onInspectRule({
                                title: sp.name,
                                subtitle: `${sp.keyword} — CV ${sp.castingValue}+ / Crit ${sp.criticalCastValue}+`,
                                body: sp.description,
                                extra: `Critical Cast: ${sp.criticalDescription}`,
                              })
                            }
                          >
                            <strong>{sp.name}</strong> ({sp.castingValue}+ / Crit{' '}
                            {sp.criticalCastValue}+)
                            {f.signatureSpellIds.includes(sp.id) ? ' ★' : ' [Prep]'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={fs.drainedMagic || fs.takenDown}
                            onClick={() =>
                              castSpellQuick(
                                f.customName,
                                stats.willpower,
                                fs.drawnPower,
                                sp.name,
                                sp.castingValue,
                                sp.criticalCastValue,
                                f.instanceId
                              )
                            }
                          >
                            Cast
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {f.itemIds.some((id) => ITEMS[id]?.isConsumable) && (
                <div className="small muted">
                  Consumables:{' '}
                  {f.itemIds
                    .filter((id) => ITEMS[id]?.isConsumable)
                    .map((id) => ITEMS[id]?.name)
                    .join(', ')}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Scenario Rules Modal */}
      <ModalDialog
        open={showScenarioModal}
        onClose={() => setShowScenarioModal(false)}
        title={`Scenario ${activeScenario.number}: ${activeScenario.name}`}
        footer={
          <button type="button" className="btn" onClick={() => setShowScenarioModal(false)}>
            Close
          </button>
        }
      >
        <div className="stack">
          <p>{activeScenario.description}</p>
          <div className="card-elevated">
            <h3>Victory: {activeScenario.victoryTitle}</h3>
            <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }} className="small">
              {activeScenario.victoryRules.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          <div className="card-elevated small">
            <strong>Bonus XP:</strong> {activeScenario.bonusExperience}
          </div>
          {activeTwist && (
            <div className="card-elevated small">
              <strong>
                Twist ({activeTwist.roll}): {activeTwist.name}
              </strong>
              <div>{activeTwist.description}</div>
            </div>
          )}
          {battle.underdogBonusNotes.length > 0 && (
            <div className="card-elevated small">
              <strong>Underdog Bonuses:</strong>
              {battle.underdogBonusNotes.map((n, i) => (
                <div key={i}>{n}</div>
              ))}
            </div>
          )}
        </div>
      </ModalDialog>

      {/* Summon Modal */}
      <ModalDialog
        open={showSummonModal}
        onClose={() => setShowSummonModal(false)}
        title="Add Summoned Fighter / Bomb Rat"
        footer={
          <button type="button" className="btn" onClick={() => setShowSummonModal(false)}>
            Close
          </button>
        }
      >
        <div className="stack">
          <button
            type="button"
            className="btn"
            onClick={() => {
              patchBattle((b) => ({
                ...b,
                summonedFighters: [
                  ...b.summonedFighters,
                  {
                    id: uid('sum'),
                    name: 'Summoned Zombie',
                    maxLife: 4,
                    currentLife: 4,
                    activatedThisRound: false,
                    notes: 'Mv 4" · Bl 5+ · Ar 6+ · Zombie Bite (3A, Poison)',
                  },
                ],
              }));
              setShowSummonModal(false);
            }}
          >
            Zombie (Raise Zombie)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              patchBattle((b) => ({
                ...b,
                summonedFighters: [
                  ...b.summonedFighters,
                  {
                    id: uid('sum'),
                    name: 'Summoned Skeleton',
                    maxLife: 4,
                    currentLife: 4,
                    activatedThisRound: false,
                    notes: 'Mv 4" · Bl 4+ · Ar 4+ (Cuirass+Shield) · Club/Spear/Sword',
                  },
                ],
              }));
              setShowSummonModal(false);
            }}
          >
            Skeleton Warrior (Raise Skeleton)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              patchBattle((b) => ({
                ...b,
                summonedFighters: [
                  ...b.summonedFighters,
                  {
                    id: uid('sum'),
                    name: 'Summoned Rotling',
                    maxLife: 3,
                    currentLife: 3,
                    activatedThisRound: false,
                    notes: 'Mv 4" · Bl 4+ · Ar 5+ · Demonic Rot Strike (3A, Arcane, Poison)',
                  },
                ],
              }));
              setShowSummonModal(false);
            }}
          >
            Rotling (Summon Rotling)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              patchBattle((b) => ({
                ...b,
                summonedFighters: [
                  ...b.summonedFighters,
                  {
                    id: uid('sum'),
                    name: 'Bomb Rat',
                    maxLife: 2,
                    currentLife: 2,
                    activatedThisRound: false,
                    fuseLength: 3,
                    notes: 'Mv 8" · Detonates if d6 > fuse (Blast, Rend -2, Dmg d3)',
                  },
                ],
              }));
              setShowSummonModal(false);
            }}
          >
            Bomb Rat (Giant Rat with Fuse 3)
          </button>
        </div>
      </ModalDialog>

      {/* End Battle Modal */}
      <ModalDialog
        open={showEndBattleModal}
        onClose={() => setShowEndBattleModal(false)}
        title={t('endBattleBtn')}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setShowEndBattleModal(false)}>
              {lang === 'es' ? 'Seguir jugando' : 'Keep Playing'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const takenDownIds = Object.values(battle.fighterStates)
                  .filter((fs) => fs.takenDown)
                  .map((fs) => fs.fighterId);
                const killsMap: Record<string, number> = {};
                for (const fs of Object.values(battle.fighterStates)) {
                  killsMap[fs.fighterId] = fs.enemiesTakenDown;
                }
                const hasSilverBounty = battle.underdogBonusNotes.some((n) =>
                  n.includes('Silver Bounty')
                );
                const wonTower =
                  endResult === 'win' &&
                  battle.scenarioId === 'deadly_encounter' &&
                  activeTwist?.name === 'Battle for the Tower';

                setShowEndBattleModal(false);
                onFinishBattleToAftermath({
                  result: endResult,
                  scenarioId: activeScenario.id,
                  scenarioName: activeScenario.name,
                  opponentName: battle.opponentName,
                  opponentRating: battle.opponentRating,
                  myMarks: battle.myVictoryMarks,
                  opponentMarks: battle.opponentVictoryMarks,
                  takenDownFighterIds: takenDownIds,
                  enemiesTakenDownByFighter: killsMap,
                  scenarioBonusXpByFighter: battle.scenarioBonusXpByFighter ?? {},
                  treasuresClaimed,
                  underdogSilverBounty: hasSilverBounty,
                  wonExplorationReroll: wonTower,
                });
              }}
            >
              Go to Aftermath Sequence <ChevronRight size={16} aria-hidden="true" />
            </button>
          </>
        }
      >
        <div className="stack">
          <div className="field-group">
            <label className="field-label" htmlFor="end-result">
              Battle Outcome
            </label>
            <select
              id="end-result"
              value={endResult}
              onChange={(e) => setEndResult(e.target.value as 'win' | 'loss' | 'draw')}
            >
              <option value="win">Victory</option>
              <option value="loss">Defeat</option>
              <option value="draw">Draw</option>
            </select>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="claimed-treasures">
              Claimed Treasures ({activeScenario.id === 'the_chapel' ? 'd6×5s each' : 'd3×5s each'})
            </label>
            <input
              id="claimed-treasures"
              type="number"
              min={0}
              value={treasuresClaimed}
              onChange={(e) => setTreasuresClaimed(Math.max(0, parseInt(e.target.value || '0', 10)))}
            />
          </div>
          <p className="small muted">
            Fighters taken down for Injury rolls:{' '}
            <strong>
              {Object.values(battle.fighterStates).filter((fs) => fs.takenDown).length}
            </strong>
          </p>
        </div>
      </ModalDialog>

      <DicePromptModal request={dicePrompt} onClose={() => setDicePrompt(null)} />
    </div>
  );
};
