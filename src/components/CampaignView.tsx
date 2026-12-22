import React, { useEffect, useState } from 'react';
import {
  Building2,
  Castle,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  Dices,
  HeartPulse,
  Plus,
  ScrollText,
  Skull,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { STRONGHOLDS, STRONGHOLD_UPGRADES } from '../data/factions';
import {
  ADVANCEMENT_TABLE,
  CURIOSITIES_TABLE,
  EXPLORATION_EVENTS,
  HOLDINGS,
  INJURY_TABLE,
  RELICS_TABLE,
} from '../data/campaignAndScenarios';
import { DicePromptModal, type DicePromptRequest } from './DicePromptModal';
import { ModalDialog } from './ModalDialog';
import { useI18n } from '../i18n';
import type {
  ActiveAftermathState,
  OwnedFighter,
  OwnedHolding,
  StashGearEntry,
  Warband,
} from '../types/game';
import {
  calculateWarbandRating,
  getEffectiveFighterKeywords,
  getFighterRank,
  getStrongholdLevel,
  getTemplate,
  rollD6,
  rollD66,
  rollExpr,
  uid,
} from '../utils/rulesEngine';

interface CampaignViewProps {
  warband: Warband;
  onUpdateWarband: (updater: (wb: Warband) => Warband) => void;
  onGoToRoster: () => void;
  onReturnToBattle: () => void;
}

const createEmptyAftermath = (): ActiveAftermathState => ({
  payload: {
    result: 'win',
    scenarioId: '',
    scenarioName: 'Skirmish',
    opponentName: 'Opponent',
    opponentRating: 0,
    myMarks: 0,
    opponentMarks: 0,
    takenDownFighterIds: [],
    enemiesTakenDownByFighter: {},
    scenarioBonusXpByFighter: {},
    treasuresClaimed: 0,
    underdogSilverBounty: false,
    wonExplorationReroll: false,
  },
  step: 1,
  result: 'win',
  takenDownIds: [],
  killsMap: {},
  treasures: 0,
  prizeHoldingId: null,
  injuryResolvedIds: [],
  injurySnapshots: {},
  injuryLog: [],
  xpAwarded: false,
  xpLog: [],
  manualXpRolls: {},
  explorePartyIds: [],
  exploreLog: [],
  scoutingDone: false,
  incomeDone: false,
  incomeLog: [],
  downtimeLog: [],
  manualIncomeSilver: 0,
});

export const CampaignView: React.FC<CampaignViewProps> = ({
  warband,
  onUpdateWarband,
  onGoToRoster,
  onReturnToBattle,
}) => {
  const { lang, t, loc } = useI18n();
  const af = warband.activeAftermath ?? null;
  const [subMode, setSubMode] = useState<'overview' | 'aftermath'>(af ? 'aftermath' : 'overview');
  useEffect(() => {
    if (warband.activeAftermath) {
      setSubMode('aftermath');
    }
  }, [Boolean(warband.activeAftermath)]);
  const [showAddHoldingModal, setShowAddHoldingModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [dicePrompt, setDicePrompt] = useState<DicePromptRequest | null>(null);

  const curAf = af ?? createEmptyAftermath();
  const aftermathStep = curAf.step;
  const afResult = curAf.result;
  const afTakenDownIds = curAf.takenDownIds;
  const afKillsMap = curAf.killsMap;
  const afTreasures = curAf.treasures;
  const prizeHoldingId = curAf.prizeHoldingId;
  const injuryLog = curAf.injuryLog;
  const xpLog = curAf.xpLog;
  const explorePartyIds = curAf.explorePartyIds;
  const exploreLog = curAf.exploreLog;
  const incomeLog = curAf.incomeLog;
  const downtimeLog = curAf.downtimeLog;
  const scoutingDone = curAf.scoutingDone;
  const incomeDone = curAf.incomeDone;
  const manualXpRolls = curAf.manualXpRolls;
  const manualIncomeSilver = curAf.manualIncomeSilver;

  const patchAftermath = (fn: (cur: ActiveAftermathState) => ActiveAftermathState) => {
    onUpdateWarband((wb) => ({
      ...wb,
      activeAftermath: fn(wb.activeAftermath ?? createEmptyAftermath()),
    }));
  };

  const setAftermathStep = (valOrFn: number | ((s: number) => number)) =>
    patchAftermath((cur) => ({
      ...cur,
      step: typeof valOrFn === 'function' ? valOrFn(cur.step) : valOrFn,
    }));
  const setAfResult = (result: 'win' | 'loss' | 'draw') =>
    patchAftermath((cur) => ({ ...cur, result }));
  const setAfTakenDownIds = (valOrFn: string[] | ((prev: string[]) => string[])) =>
    patchAftermath((cur) => ({
      ...cur,
      takenDownIds: typeof valOrFn === 'function' ? valOrFn(cur.takenDownIds) : valOrFn,
    }));
  const setAfKillsMap = (
    valOrFn:
      | Record<string, number>
      | ((prev: Record<string, number>) => Record<string, number>)
  ) =>
    patchAftermath((cur) => ({
      ...cur,
      killsMap: typeof valOrFn === 'function' ? valOrFn(cur.killsMap) : valOrFn,
    }));
  const setAfTreasures = (treasures: number) =>
    patchAftermath((cur) => ({ ...cur, treasures }));
  const setPrizeHoldingId = (prizeHoldingId: string | null) =>
    patchAftermath((cur) => ({ ...cur, prizeHoldingId }));
  const setExplorePartyIds = (valOrFn: string[] | ((prev: string[]) => string[])) =>
    patchAftermath((cur) => ({
      ...cur,
      explorePartyIds: typeof valOrFn === 'function' ? valOrFn(cur.explorePartyIds) : valOrFn,
    }));
  const setManualXpRolls = (
    valOrFn:
      | Record<string, { surv: number; loss: number; fast: number }>
      | ((
          prev: Record<string, { surv: number; loss: number; fast: number }>
        ) => Record<string, { surv: number; loss: number; fast: number }>)
  ) =>
    patchAftermath((cur) => ({
      ...cur,
      manualXpRolls: typeof valOrFn === 'function' ? valOrFn(cur.manualXpRolls) : valOrFn,
    }));
  const setManualIncomeSilver = (manualIncomeSilver: number) =>
    patchAftermath((cur) => ({ ...cur, manualIncomeSilver }));

  const stronghold = STRONGHOLDS[warband.strongholdId];
  const shLevel = getStrongholdLevel(warband.battlesFought);
  const factionUpgrades = STRONGHOLD_UPGRADES.filter((u) => u.factionId === warband.factionId);

  const addHolding = (holdingId: string) => {
    const hTpl = HOLDINGS.find((h) => h.id === holdingId);
    if (!hTpl) return;
    const entry: OwnedHolding = {
      instanceId: uid('hld'),
      holdingId,
      wardsRemaining: holdingId === 'wizards_tower' ? 3 : undefined,
      workersHired: holdingId === 'silver_mine' ? false : undefined,
    };
    onUpdateWarband((wb) => ({
      ...wb,
      holdings: [...wb.holdings, entry],
    }));
  };

  const resolveCuriosityGrant = (
    wb: Warband,
    forcedRoll?: number
  ): { nextWb: Warband; text: string } => {
    const r = forcedRoll ?? rollD66();
    const found = CURIOSITIES_TABLE.find((c) => {
      if (c.roll.includes('-')) {
        const [a, b] = c.roll.split('-').map(Number);
        return r >= a && r <= b;
      }
      return Number(c.roll) === r;
    });
    if (!found) return { nextWb: wb, text: `Curiosity (${r})` };
    if (found.kind === 'leeches') {
      const qty = r % 10;
      return {
        nextWb: { ...wb, jarsOfLeeches: wb.jarsOfLeeches + qty },
        text: `Curiosity (${r}): +${qty} Jar(s) of Canal Leeches`,
      };
    }
    const qty = found.id === 'cur_healing_tonic' ? r % 10 : 1;
    const newEntries: StashGearEntry[] = Array.from({ length: qty }, () => ({
      instanceId: uid('st'),
      kind: 'curiosity',
      refId: found.id,
      customName: found.name,
      customCost: rollExpr(found.value.replace(' each', '')).total,
    }));
    return {
      nextWb: { ...wb, stash: [...wb.stash, ...newEntries] },
      text: `Curiosity (${r}): ${qty > 1 ? `${qty}× ` : ''}${found.name}`,
    };
  };

  const resolveRelicGrant = (
    wb: Warband,
    forcedRoll?: number
  ): { nextWb: Warband; text: string } => {
    const r = forcedRoll ?? rollD66();
    const found = RELICS_TABLE.find((c) => {
      if (c.roll.includes('-')) {
        const [a, b] = c.roll.split('-').map(Number);
        return r >= a && r <= b;
      }
      return Number(c.roll) === r;
    });
    if (!found) return { nextWb: wb, text: `Relic (${r})` };
    const newEntry: StashGearEntry = {
      instanceId: uid('st'),
      kind: 'relic',
      refId: found.id,
      customName: found.name,
      customCost: found.cost,
    };
    return {
      nextWb: { ...wb, stash: [...wb.stash, newEntry] },
      text: `Relic (${r}): ${found.name} (${found.cost}s)`,
    };
  };

  const lookupInjuryEntry = (r: number) => {
    let entry = INJURY_TABLE.find((e) => e.roll === String(r));
    if (!entry) {
      if (r >= 11 && r <= 15) entry = INJURY_TABLE[0];
      else if (r >= 31 && r <= 46) entry = INJURY_TABLE[8];
      else entry = INJURY_TABLE[9];
    }
    return entry;
  };

  const recordInjuryUpdate = (
    wb: Warband,
    fighterId: string,
    preFighter: OwnedFighter,
    nextFighters: OwnedFighter[],
    msg: string,
    newInjuryId?: string
  ): Warband => {
    const cur = wb.activeAftermath ?? createEmptyAftermath();
    let finalFighters = nextFighters;
    const extraLogs: string[] = [];
    const hasLeader = finalFighters.some((f) => getEffectiveFighterKeywords(f).includes('Leader'));
    if (!hasLeader) {
      const champions = finalFighters
        .filter((f) => {
          const kws = getEffectiveFighterKeywords(f);
          return kws.includes('Champion') && !kws.includes('Leader');
        })
        .sort((a, b) => b.experience - a.experience);
      if (champions.length > 0) {
        const promoted = champions[0];
        finalFighters = finalFighters.map((f) =>
          f.instanceId === promoted.instanceId ? { ...f, assumingCommand: true } : f
        );
        extraLogs.push(
          `${promoted.customName} assumes command as Leader (The Burden of Command: +d6 XP in Step 3)!`
        );
      }
    }
    return {
      ...wb,
      fighters: finalFighters,
      activeAftermath: {
        ...cur,
        injuryResolvedIds: cur.injuryResolvedIds.includes(fighterId)
          ? cur.injuryResolvedIds
          : [...cur.injuryResolvedIds, fighterId],
        injurySnapshots: {
          ...cur.injurySnapshots,
          [fighterId]: cur.injurySnapshots[fighterId] ?? preFighter,
        },
        newInjuryInstanceIds: newInjuryId
          ? [...(cur.newInjuryInstanceIds ?? []), newInjuryId]
          : cur.newInjuryInstanceIds,
        injuryLog: [...extraLogs, msg, ...cur.injuryLog],
        takenDownIds: cur.takenDownIds.filter((id) => id !== fighterId),
      },
    };
  };

  const undoInjuryForFighter = (fighterId: string) => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath;
      if (!cur) return wb;
      const snap = cur.injurySnapshots[fighterId];
      if (!snap) return wb;
      const exists = wb.fighters.some((x) => x.instanceId === fighterId);
      const nextFighters = exists
        ? wb.fighters.map((x) => (x.instanceId === fighterId ? snap : x))
        : [...wb.fighters, snap];
      const { [fighterId]: _removed, ...restSnaps } = cur.injurySnapshots;
      return {
        ...wb,
        fighters: nextFighters,
        activeAftermath: {
          ...cur,
          injuryResolvedIds: cur.injuryResolvedIds.filter((id) => id !== fighterId),
          injurySnapshots: restSnaps,
          takenDownIds: cur.takenDownIds.includes(fighterId)
            ? cur.takenDownIds
            : [...cur.takenDownIds, fighterId],
          injuryLog: [`Undid injury roll for ${snap.customName}.`, ...cur.injuryLog],
        },
      };
    });
  };

  const applyStandardInjury = (
    fighterId: string,
    r: number,
    permRoll?: number
  ) => {
    const entry = lookupInjuryEntry(r);
    onUpdateWarband((wb) => {
      let nextFighters = [...wb.fighters];
      const idx = nextFighters.findIndex((x) => x.instanceId === fighterId);
      if (idx === -1) return wb;
      const preFighter = nextFighters[idx];
      const target = { ...preFighter };
      const kws = getEffectiveFighterKeywords(target);
      let msg = '';

      let newInjuryId: string | undefined;
      if (entry.id === 'killed') {
        if (target.itemIds.includes('cur_ivory_memento_mori')) {
          target.itemIds = target.itemIds.filter((id) => id !== 'cur_ivory_memento_mori');
          nextFighters[idx] = target;
          msg = `${target.customName}: d66=${r} Killed -> Saved by Ivory Memento Mori (Full Recovery)!`;
        } else {
          msg = `${target.customName}: d66=${r} -> KILLED (removed from warband).`;
          nextFighters = nextFighters.filter((x) => x.instanceId !== fighterId);
        }
      } else if (entry.isInjuryFlag) {
        const alreadyHas = target.injuries.some((i) => i.injuryId === entry.id);
        if (alreadyHas) {
          msg = `${target.customName}: d66=${r} ${entry.name} (duplicate -> Full Recovery).`;
        } else {
          const pRoll = permRoll ?? rollD6();
          const isPerm = pRoll === 1 && !kws.includes('Aristocrat');
          newInjuryId = uid('inj');
          target.injuries = [
            ...target.injuries,
            {
              instanceId: newInjuryId,
              injuryId: entry.id,
              name: entry.name,
              permanent: isPerm,
              description: entry.description,
            },
          ];
          nextFighters[idx] = target;
          msg = `${target.customName}: d66=${r} ${entry.name} (${isPerm ? 'PERMANENT (1)' : `Temporary (${pRoll})`}).`;
        }
      } else if (entry.statMod?.blackRot) {
        if (kws.includes('Undead') || kws.includes('Demon') || kws.includes('Beast')) {
          msg = `${target.customName}: d66=${r} ${entry.name} -> Immune to Black Rot.`;
        } else {
          target.blackRot += entry.statMod.blackRot;
          if (target.blackRot >= 4) {
            msg = `${target.customName}: d66=${r} ${entry.name} -> 4 levels of Black Rot! Succumbs and dies.`;
            nextFighters = nextFighters.filter((x) => x.instanceId !== fighterId);
          } else {
            nextFighters[idx] = target;
            msg = `${target.customName}: d66=${r} ${entry.name} (Black Rot: ${target.blackRot}/4).`;
          }
        }
      } else if (entry.statMod?.bonusExp) {
        const oldRank = getFighterRank(target.experience);
        target.experience += entry.statMod.bonusExp;
        const rankDiff = getFighterRank(target.experience) - oldRank;
        if (rankDiff > 0) target.pendingAdvances = (target.pendingAdvances ?? 0) + rankDiff;
        nextFighters[idx] = target;
        msg = `${target.customName}: d66=${r} Heroic Escape (+10 XP).`;
      } else {
        msg = `${target.customName}: d66=${r} Full Recovery.`;
      }

      return recordInjuryUpdate(wb, fighterId, preFighter, nextFighters, msg, newInjuryId);
    });
  };

  const rollInjuryForFighter = (fighterId: string) => {
    const f = warband.fighters.find((x) => x.instanceId === fighterId);
    if (!f) return;
    const tpl = getTemplate(f.templateId);
    if (!tpl) return;
    const kws = getEffectiveFighterKeywords(f);

    if (kws.includes('Beast')) {
      setDicePrompt({
        title: `Beast Injury Roll — ${f.customName}`,
        subtitle: '1–2: Killed · 3–6: Full Recovery.',
        mode: 'd6',
        describe: ([r]) => (r <= 2 ? `d6 = ${r} → KILLED` : `d6 = ${r} → Full Recovery`),
        onConfirm: ([r]) => {
          onUpdateWarband((wb) => {
            const pre = wb.fighters.find((x) => x.instanceId === fighterId);
            if (!pre) return wb;
            const nextFighters =
              r <= 2 ? wb.fighters.filter((x) => x.instanceId !== fighterId) : wb.fighters;
            const msg =
              r <= 2
                ? `${f.customName} (Beast): d6=${r} -> KILLED.`
                : `${f.customName} (Beast): d6=${r} -> Full Recovery.`;
            return recordInjuryUpdate(wb, fighterId, pre, nextFighters, msg);
          });
        },
      });
      return;
    }

    if (kws.includes('Skeleton') || kws.includes('Thrall') || kws.includes('Wraith')) {
      setDicePrompt({
        title: `Undead / Wraith Injury Roll — ${f.customName}`,
        subtitle: '1: Laid to Rest (or Immortal Slumber) · 2–6: Full Recovery.',
        mode: 'd6',
        describe: ([r]) =>
          r === 1
            ? kws.includes('Leader') && warband.strongholdId === 'ancient_barrows'
              ? 'd6 = 1 → Immortal Slumber (roll d3 battles missed)'
              : 'd6 = 1 → Laid to Rest (Killed)'
            : `d6 = ${r} → Full Recovery`,
        onConfirm: ([r]) => {
          if (r === 1 && kws.includes('Leader') && warband.strongholdId === 'ancient_barrows') {
            setDicePrompt({
              title: `Immortal Slumber — ${f.customName}`,
              subtitle: 'Roll d3 for battles missed.',
              mode: 'd3',
              describe: ([miss]) => `d3 = ${miss} → Slumbers for ${miss} battle(s).`,
              onConfirm: ([miss]) => {
                onUpdateWarband((wb) => {
                  const pre = wb.fighters.find((x) => x.instanceId === fighterId);
                  if (!pre) return wb;
                  const nextFighters = wb.fighters.map((x) =>
                    x.instanceId === fighterId ? { ...x, missesNextBattles: miss } : x
                  );
                  const msg = `${f.customName} (Immortal Slumber): d6=1 -> Slumbers for ${miss} battle(s).`;
                  return recordInjuryUpdate(wb, fighterId, pre, nextFighters, msg);
                });
              },
            });
            return;
          }
          onUpdateWarband((wb) => {
            const pre = wb.fighters.find((x) => x.instanceId === fighterId);
            if (!pre) return wb;
            const nextFighters =
              r === 1 ? wb.fighters.filter((x) => x.instanceId !== fighterId) : wb.fighters;
            const msg =
              r === 1
                ? `${f.customName} (Skeleton/Thrall): d6=1 -> Laid to Rest (Killed).`
                : `${f.customName} (Skeleton/Thrall): d6=${r} -> Full Recovery.`;
            return recordInjuryUpdate(wb, fighterId, pre, nextFighters, msg);
          });
        },
      });
      return;
    }

    if (kws.includes('Demon')) {
      setDicePrompt({
        title: `Demon Injury Roll — ${f.customName}`,
        subtitle: '1: Banished · 2–3: Misses next battle · 4–6: Unharmed.',
        mode: 'd6',
        describe: ([r]) =>
          r === 1
            ? 'd6 = 1 → Banished (Killed)'
            : r <= 3
            ? `d6 = ${r} → Fractured Essence (misses next battle)`
            : `d6 = ${r} → Unharmed`,
        onConfirm: ([r]) => {
          onUpdateWarband((wb) => {
            const pre = wb.fighters.find((x) => x.instanceId === fighterId);
            if (!pre) return wb;
            const nextFighters =
              r === 1
                ? wb.fighters.filter((x) => x.instanceId !== fighterId)
                : r <= 3
                ? wb.fighters.map((x) =>
                    x.instanceId === fighterId ? { ...x, missesNextBattles: 1 } : x
                  )
                : wb.fighters;
            const msg =
              r === 1
                ? `${f.customName} (Demon): d6=1 -> Banished (Killed).`
                : r <= 3
                ? `${f.customName} (Demon): d6=${r} -> Fractured Essence (misses next battle).`
                : `${f.customName} (Demon): d6=${r} -> Unharmed.`;
            return recordInjuryUpdate(wb, fighterId, pre, nextFighters, msg);
          });
        },
      });
      return;
    }

    setDicePrompt({
      title: `Injury Table (d66) — ${f.customName}`,
      subtitle: 'Tap your physical d66 dice or press Roll in App.',
      mode: 'd66',
      describe: ([t, u]) => {
        const r = t * 10 + u;
        const entry = lookupInjuryEntry(r);
        return `${r} → ${entry.name}: ${entry.description}`;
      },
      onConfirm: ([t, u]) => {
        const r = t * 10 + u;
        const entry = lookupInjuryEntry(r);
        const alreadyHas = f.injuries.some((i) => i.injuryId === entry.id);
        if (entry.isInjuryFlag && !alreadyHas) {
          setDicePrompt({
            title: `Permanent Check (d6) — ${f.customName}`,
            subtitle: `${entry.name}: 1 = Permanent, 2–6 = Temporary.`,
            mode: 'd6',
            describe: ([pRoll]) =>
              pRoll === 1 && !kws.includes('Aristocrat')
                ? 'd6 = 1 → PERMANENT Injury'
                : `d6 = ${pRoll} → Temporary Injury`,
            onConfirm: ([pRoll]) => applyStandardInjury(fighterId, r, pRoll),
          });
        } else {
          applyStandardInjury(fighterId, r);
        }
      },
    });
  };

  const rollAllXpDiceInApp = () => {
    const next: Record<string, { surv: number; loss: number; fast: number }> = {};
    for (const f of warband.fighters) {
      next[f.instanceId] = {
        surv: rollD6(),
        loss: afResult === 'loss' ? rollD6() : 0,
        fast: f.skillIds.includes('vet_fast_learner') ? rollD6() : 0,
      };
    }
    setManualXpRolls(next);
  };

  const awardAllExperience = () => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath ?? createEmptyAftermath();
      if (cur.xpAwarded) return wb;
      const logs: string[] = [];
      const preSnap: Record<string, { experience: number; pendingAdvances: number }> = {};

      const nextFighters = wb.fighters.map((f) => {
        preSnap[f.instanceId] = {
          experience: f.experience,
          pendingAdvances: f.pendingAdvances ?? 0,
        };
        const kws = getEffectiveFighterKeywords(f);
        const fTpl = getTemplate(f.templateId);
        const hollow = fTpl?.specialRules.some((r) => r.name === 'Hollow Existence') ?? false;
        if (kws.includes('Thrall') || kws.includes('Beast') || hollow) {
          logs.push(`${f.customName}: Thrall/Beast/Hollow (earns no XP).`);
          return f;
        }
        const oldRank = getFighterRank(f.experience);
        const entry = cur.manualXpRolls[f.instanceId];
        const surv = entry?.surv ?? 1;
        const lessons = cur.result === 'loss' ? (entry?.loss ?? 1) : 0;
        const killsXp = (cur.killsMap[f.instanceId] ?? 0) * 5;
        const scenarioXp = cur.payload.scenarioBonusXpByFighter?.[f.instanceId] ?? 0;
        const fastLearner = f.skillIds.includes('vet_fast_learner') ? (entry?.fast ?? 1) : 0;
        const burdenOfCommand = f.assumingCommand ? rollD6() : 0;
        const gained = surv + lessons + killsXp + scenarioXp + fastLearner + burdenOfCommand;
        const newExp = f.experience + gained;
        const newRank = getFighterRank(newExp);
        const rankDiff = Math.max(0, newRank - oldRank);

        logs.push(
          `${f.customName}: +${surv}(Surv)` +
            (lessons ? ` +${lessons}(Loss)` : '') +
            (killsXp ? ` +${killsXp}(Kills)` : '') +
            (scenarioXp ? ` +${scenarioXp}(Scenario)` : '') +
            (fastLearner ? ` +${fastLearner}(FastLearner)` : '') +
            (burdenOfCommand ? ` +${burdenOfCommand}(BurdenOfCommand)` : '') +
            ` = +${gained} XP -> ${newExp} XP (Rank ${newRank})` +
            (rankDiff > 0 ? ` ★ LEVEL UP! +${rankDiff} pending advance(s)` : '')
        );
        return {
          ...f,
          experience: newExp,
          pendingAdvances: (f.pendingAdvances ?? 0) + rankDiff,
        };
      });

      return {
        ...wb,
        fighters: nextFighters,
        activeAftermath: {
          ...cur,
          xpAwarded: true,
          xpPreSnapshot: preSnap,
          xpLog: logs,
        },
      };
    });
  };

  const undoAwardExperience = () => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath;
      if (!cur || !cur.xpAwarded || !cur.xpPreSnapshot) return wb;
      const snap = cur.xpPreSnapshot;
      return {
        ...wb,
        fighters: wb.fighters.map((f) => {
          const prev = snap[f.instanceId];
          if (!prev) return f;
          return {
            ...f,
            experience: prev.experience,
            pendingAdvances: prev.pendingAdvances,
          };
        }),
        activeAftermath: {
          ...cur,
          xpAwarded: false,
          xpPreSnapshot: undefined,
          xpLog: ['XP award undone (restored previous XP & pending advances).'],
        },
      };
    });
  };

  const rollExploration = () => {
    setDicePrompt({
      title: 'Explore the City (d66)',
      subtitle: 'Tap your physical d66 dice or press Roll in App.',
      mode: 'd66',
      describe: ([t, u]) => {
        const r = t * 10 + u;
        const ev = EXPLORATION_EVENTS.find((e) => {
          if (e.roll.includes('-')) {
            const [a, b] = e.roll.split('-').map(Number);
            return r >= a && r <= b;
          }
          return Number(e.roll) === r;
        });
        return `${r} → ${ev?.name ?? ''}`;
      },
      onConfirm: ([t, u]) => {
        const r = t * 10 + u;
        const ev = EXPLORATION_EVENTS.find((e) => {
          if (e.roll.includes('-')) {
            const [a, b] = e.roll.split('-').map(Number);
            return r >= a && r <= b;
          }
          return Number(e.roll) === r;
        });
        let summary = `Exploration d66 = ${r}: ${ev?.name ?? ''} — ${ev?.description ?? ''}`;

        onUpdateWarband((wb) => {
          const cur = wb.activeAftermath ?? createEmptyAftermath();
          let next = { ...wb };
          if (r >= 21 && r <= 36) {
            const res = resolveCuriosityGrant(next);
            next = res.nextWb;
            summary += ` -> Found: ${res.text}`;
          } else if (r >= 53 && r <= 54) {
            const s = rollExpr('2d6x5');
            const res = resolveCuriosityGrant(next);
            next = { ...res.nextWb, silver: res.nextWb.silver + s.total };
            summary += ` -> +${s.total}s (${s.detail}) and ${res.text}`;
          } else if (r >= 62 && r <= 64) {
            const nonBeasts = cur.explorePartyIds.filter(
              (id) =>
                getTemplate(wb.fighters.find((f) => f.instanceId === id)?.templateId ?? '')?.role !==
                'Beast'
            ).length;
            let total = 0;
            for (let i = 0; i < Math.max(1, nonBeasts); i++) total += rollExpr('d6x5').total;
            next = { ...next, silver: next.silver + total };
            summary += ` -> +${total}s for ${Math.max(1, nonBeasts)} non-Beast explorer(s).`;
          }
          return {
            ...next,
            activeAftermath: {
              ...cur,
              exploreLog: [summary, ...cur.exploreLog],
              scoutingDone: true,
            },
          };
        });
      },
    });
  };

  const collectAllIncome = () => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath ?? createEmptyAftermath();
      if (cur.incomeDone) return wb;
      const logs: string[] = [];
      const incomePreSnapshot = {
        silver: wb.silver,
        jarsOfLeeches: wb.jarsOfLeeches,
        holdings: wb.holdings,
        stash: wb.stash,
      };
      let next = { ...wb };
      let gainedSilver = 0;

      const shLvl = getStrongholdLevel(wb.battlesFought);
      const shRoll = rollExpr(shLvl.incomeExpr);
      gainedSilver += shRoll.total;
      logs.push(`Stronghold (${stronghold?.name} Lv.${shLvl.level}): +${shRoll.total}s (${shRoll.detail})`);

      if (cur.result === 'loss' && wb.strongholdUpgradeIds.includes('bc_alms_box')) {
        const alms = rollExpr('3d6');
        gainedSilver += alms.total;
        logs.push(`Alms Box (loss): +${alms.total}s`);
      }

      if (cur.treasures > 0) {
        const expr = cur.payload.scenarioId === 'the_chapel' ? 'd6x5' : 'd3x5';
        let tTotal = 0;
        for (let i = 0; i < cur.treasures; i++) tTotal += rollExpr(expr).total;
        gainedSilver += tTotal;
        logs.push(`Claimed Treasures (${cur.treasures}× ${expr}): +${tTotal}s`);
      }

      const updatedHoldings: OwnedHolding[] = [];
      for (const h of wb.holdings) {
        const tpl = HOLDINGS.find((x) => x.id === h.holdingId);
        if (!tpl) continue;

        if (tpl.isRansack) {
          let rSilver = 0;
          if (tpl.id === 'rat_catchers_shack') rSilver = rollExpr('2d6+10').total;
          else if (tpl.id === 'intact_town_house') rSilver = rollExpr('3d6+10').total;
          else if (tpl.id === 'dilapidated_guild_shoppe') {
            rSilver = rollExpr('2d6x5').total;
            const cRes = resolveCuriosityGrant(next);
            next = cRes.nextWb;
            logs.push(`  ↳ Shoppe Curiosity: ${cRes.text}`);
          } else if (tpl.id === 'burnt_down_smithy') {
            rSilver = rollExpr('2d6x5').total;
          } else if (tpl.id === 'old_tavern') {
            rSilver = rollExpr('3d6+20').total;
          } else if (tpl.id === 'moneylenders_house') {
            rSilver = rollExpr('3d6x5').total;
          } else if (tpl.id === 'jewelsmith') {
            rSilver = rollExpr('3d6x10').total;
          }
          gainedSilver += rSilver;
          logs.push(`Ransack ${tpl.name}: +${rSilver}s -> becomes Ruined Hovel.`);
          updatedHoldings.push({ instanceId: h.instanceId, holdingId: 'ruined_hovel' });
          continue;
        }

        if (tpl.id === 'ruined_hovel' || tpl.id === 'catacombs_tunnel') {
          const r = rollD6();
          gainedSilver += r;
          logs.push(`${tpl.name}: +${r}s`);
        } else if (tpl.id === 'eel_farm') {
          const r = rollD6();
          gainedSilver += r * 5;
          logs.push(`${tpl.name}: +${r * 5}s${r === 1 ? ' (Run Dry -> Ruined Hovel)' : ''}`);
          updatedHoldings.push(
            r === 1 ? { instanceId: h.instanceId, holdingId: 'ruined_hovel' } : h
          );
          continue;
        } else if (tpl.id === 'collapsed_mine') {
          const r = rollD6();
          gainedSilver += r * 5;
          logs.push(`${tpl.name}: +${r * 5}s${r === 1 ? ' (Depleted -> removed)' : ''}`);
          if (r !== 1) updatedHoldings.push(h);
          continue;
        } else if (tpl.id === 'leechmonger') {
          gainedSilver += 10;
          next.jarsOfLeeches += 1;
          logs.push(`Leechmonger: +10s and +1 Jar of Canal Leeches`);
        } else if (tpl.id === 'herbalists_shoppe') {
          gainedSilver += 12;
          next.stash = [
            ...next.stash,
            { instanceId: uid('st'), kind: 'curiosity', refId: 'cur_healing_tonic', customName: 'Healing Tonic', customCost: rollD6() },
          ];
          logs.push(`Herbalist's Shoppe: +12s and +1 Healing Tonic`);
        } else if (tpl.id === 'blackdrop_widow') {
          const qty = rollExpr('d3').total;
          gainedSilver += 15;
          for (let i = 0; i < qty; i++) {
            next.stash.push({
              instanceId: uid('st'),
              kind: 'curiosity',
              refId: 'cur_vial_of_poison',
              customName: 'Vial of Poison',
              customCost: rollD6(),
            });
          }
          logs.push(`Blackdrop Widow: +15s and +${qty} Vial(s) of Poison`);
        } else if (tpl.id === 'ye_olde_curiosity_shoppe') {
          gainedSilver += 20;
          const cRes = resolveCuriosityGrant(next);
          next = cRes.nextWb;
          logs.push(`Curiosity Shoppe: +20s and ${cRes.text}`);
        } else if (tpl.id === 'merchants_warehouse') {
          const r = rollExpr('2d6x5');
          gainedSilver += r.total;
          const isDouble = r.dice[0] === r.dice[1];
          logs.push(
            `Merchant's Warehouse: +${r.total}s (${r.detail})${isDouble ? ' Doubles! -> Ruined Hovel' : ''}`
          );
          updatedHoldings.push(
            isDouble ? { instanceId: h.instanceId, holdingId: 'ruined_hovel' } : h
          );
          continue;
        } else if (tpl.id === 'saints_well') {
          const r = rollExpr('3d6+10');
          gainedSilver += r.total;
          const isTriple = r.dice[0] === r.dice[1] && r.dice[1] === r.dice[2];
          logs.push(
            `Saint's Well: +${r.total}s (${r.detail})${isTriple ? ' Triple! -> Tainted Well' : ''}`
          );
          updatedHoldings.push(
            isTriple ? { instanceId: h.instanceId, holdingId: 'tainted_well' } : h
          );
          continue;
        } else if (tpl.id === 'silver_mine') {
          if (!h.workersHired) {
            logs.push('Silver Mine: no workers hired yet (0s — hire in Step 6 for 10s).');
          } else {
            const r = rollExpr('3d6x5');
            gainedSilver += r.total;
            const isTriple = r.dice[0] === r.dice[1] && r.dice[1] === r.dice[2];
            logs.push(
              `Silver Mine: +${r.total}s (${r.detail})${isTriple ? ' Triple! -> Collapsed Mine' : ''}`
            );
            updatedHoldings.push(
              isTriple ? { instanceId: h.instanceId, holdingId: 'collapsed_mine' } : h
            );
            continue;
          }
        } else if (tpl.id === 'tainted_well' || tpl.id === 'old_cemetery') {
          const r = rollExpr('3d6');
          gainedSilver += r.total;
          logs.push(`${tpl.name}: +${r.total}s (${r.detail})`);
          if (tpl.id === 'old_cemetery' && r.dice.includes(6)) {
            const cRes = resolveCuriosityGrant(next);
            next = cRes.nextWb;
            logs.push(`  ↳ Grave Digging (6): ${cRes.text}`);
          }
        } else if (tpl.id === 'drawbridge_crossing' || tpl.id === 'auction_house') {
          const r = rollExpr('d3x5');
          gainedSilver += r.total;
          logs.push(`${tpl.name}: +${r.total}s`);
        } else if (tpl.id === 'salt_cellar') {
          const r = rollExpr('d6x5');
          gainedSilver += r.total;
          logs.push(`${tpl.name}: +${r.total}s`);
        } else if (tpl.id === 'insidious_alchemist') {
          gainedSilver += 10;
          logs.push(`Insidious Alchemist: +10s (roll d6 for concoction)`);
        } else {
          logs.push(`${tpl.name}: no direct silver income.`);
        }

        updatedHoldings.push(h);
      }

      next.holdings = updatedHoldings;
      next.silver += gainedSilver;
      return {
        ...next,
        activeAftermath: {
          ...cur,
          incomeDone: true,
          incomePreSnapshot,
          incomeLog: logs,
        },
      };
    });
  };

  const undoIncomeCollection = () => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath;
      if (!cur || !cur.incomeDone || !cur.incomePreSnapshot) return wb;
      const snap = cur.incomePreSnapshot;
      return {
        ...wb,
        silver: snap.silver,
        jarsOfLeeches: snap.jarsOfLeeches,
        holdings: snap.holdings,
        stash: snap.stash,
        activeAftermath: {
          ...cur,
          incomeDone: false,
          incomePreSnapshot: undefined,
          incomeLog: ['Income collection undone (restored silver, holdings & stash).'],
        },
      };
    });
  };

  const recuperateAllInjuries = () => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath ?? createEmptyAftermath();
      if (cur.recuperatedDone) return wb;
      const newIds = new Set(cur.newInjuryInstanceIds ?? []);
      const logs: string[] = [];
      const nextFighters = wb.fighters.map((f) => {
        if (f.injuries.length === 0) return f;
        const remaining = f.injuries.filter((inj) => {
          if (inj.permanent || newIds.has(inj.instanceId)) return true;
          const r = rollD6();
          if (r >= 5) {
            logs.push(`${f.customName}: ${inj.name} healed (d6=${r}).`);
            return false;
          }
          logs.push(`${f.customName}: ${inj.name} persists (d6=${r}).`);
          return true;
        });
        return { ...f, injuries: remaining };
      });
      if (logs.length === 0) {
        logs.push('No recoverable temporary injuries from previous battles.');
      }
      return {
        ...wb,
        fighters: nextFighters,
        activeAftermath: {
          ...cur,
          recuperatedDone: true,
          downtimeLog: [...logs, ...cur.downtimeLog],
        },
      };
    });
  };

  const leechFighter = (fighterId: string) => {
    if (warband.jarsOfLeeches <= 0) return;
    const f = warband.fighters.find((x) => x.instanceId === fighterId);
    if (!f || f.blackRot <= 0) return;
    setDicePrompt({
      title: `Canal Leeches — ${f.customName}`,
      subtitle: '4+: Remove 1 Black Rot level. 1–3: No effect.',
      mode: 'd6',
      describe: ([r]) => (r >= 4 ? `d6 = ${r} → Removed 1 Black Rot!` : `d6 = ${r} → No effect.`),
      onConfirm: ([r]) => {
        onUpdateWarband((wb) => {
          const cur = wb.activeAftermath ?? createEmptyAftermath();
          const msg = `Leech ${f.customName}: d6=${r} -> ${
            r >= 4 ? 'Removed 1 Black Rot!' : 'No effect (1-3).'
          }`;
          return {
            ...wb,
            jarsOfLeeches: Math.max(0, wb.jarsOfLeeches - 1),
            fighters: wb.fighters.map((x) =>
              x.instanceId === fighterId && r >= 4
                ? { ...x, blackRot: Math.max(0, x.blackRot - 1) }
                : x
            ),
            activeAftermath: {
              ...cur,
              downtimeLog: [msg, ...cur.downtimeLog],
            },
          };
        });
      },
    });
  };

  const cancelAftermathToBattle = () => {
    onUpdateWarband((wb) => ({ ...wb, activeAftermath: null }));
    onReturnToBattle();
  };

  const commitAftermath = () => {
    onUpdateWarband((wb) => {
      const cur = wb.activeAftermath ?? createEmptyAftermath();
      return {
        ...wb,
        battlesFought: wb.battlesFought + 1,
        activeBattle: null,
        activeAftermath: null,
        fighters: wb.fighters.map((f) => ({
          ...f,
          missesNextBattles: Math.max(0, f.missesNextBattles - 1),
        })),
        campaignLog: [
          {
            id: uid('log'),
            date: new Date().toISOString().slice(0, 10),
            opponentName: cur.payload.opponentName || 'Opponent',
            opponentRating: cur.payload.opponentRating,
            scenarioName: cur.payload.scenarioName || 'Scenario',
            result: cur.result,
            myMarks: cur.payload.myMarks ?? 0,
            opponentMarks: cur.payload.opponentMarks ?? 0,
            silverEarned: 0,
            notes: `WR after battle: ${calculateWarbandRating(wb)}`,
          },
          ...wb.campaignLog,
        ],
      };
    });
    setSubMode('overview');
  };

  return (
    <div className="stack">
      <div className="subtab-list" role="tablist" aria-label="Campaign views">
        <button
          type="button"
          role="tab"
          className="subtab-btn"
          aria-selected={subMode === 'overview'}
          onClick={() => setSubMode('overview')}
        >
          {lang === 'es' ? 'Bastión y Posesiones' : 'Stronghold & Holdings'}
        </button>
        <button
          type="button"
          role="tab"
          className="subtab-btn"
          aria-selected={subMode === 'aftermath'}
          onClick={() => setSubMode('aftermath')}
        >
          {lang === 'es' ? 'Secuencia Posterior a la Batalla (7 pasos)' : 'Aftermath Sequence (7 Steps)'}
        </button>
      </div>

      {subMode === 'overview' && (
        <div className="stack">
          <section className="card">
            <div className="row-between">
              <div className="row-wrap">
                <Castle size={18} color="var(--gold)" aria-hidden="true" />
                <h2>{stronghold ? loc(stronghold.name) : t('strongholdLabel')}</h2>
              </div>
              <span className="badge badge-gold">
                {lang === 'es' ? `Nivel ${shLevel.level} (${warband.battlesFought} batallas)` : `Level ${shLevel.level} (${warband.battlesFought} battles)`}
              </span>
            </div>
            <p className="small muted">{stronghold?.description}</p>
            <div className="kpi-grid">
              <div className="kpi-box">
                <div className="kpi-label">{lang === 'es' ? 'Ingresos del Bastión' : 'Stronghold Income'}</div>
                <div className="kpi-value">{shLevel.incomeExpr}{lang === 'es' ? 'p' : 's'}</div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">{lang === 'es' ? 'Mejoras Desbloqueadas' : 'Upgrades Unlocked'}</div>
                <div className="kpi-value">
                  {warband.strongholdUpgradeIds.length} / {shLevel.maxUpgrades}
                </div>
              </div>
            </div>

            {stronghold?.specialRules.map((sr) => (
              <div key={sr.name} className="card-elevated small">
                <strong>{loc(sr.name)}:</strong> {sr.description}
              </div>
            ))}

            <div className="row-between">
              <h3>{t('strongholdUpgrades')}</h3>
              {warband.strongholdUpgradeIds.length < shLevel.maxUpgrades && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setShowUpgradeModal(true)}
                >
                  <Plus size={14} aria-hidden="true" /> {lang === 'es' ? 'Elegir Mejora' : 'Pick Upgrade'}
                </button>
              )}
            </div>
            {warband.strongholdUpgradeIds.length === 0 ? (
              <p className="small muted">
                {lang === 'es'
                  ? 'Desbloquea la 1.ª mejora tras 3 batallas y la 2.ª tras 8 batallas.'
                  : 'Unlock 1st upgrade after 3 battles and 2nd after 8 battles.'}
              </p>
            ) : (
              warband.strongholdUpgradeIds.map((uId) => {
                const u = factionUpgrades.find((x) => x.id === uId);
                if (!u) return null;
                return (
                  <div key={u.id} className="card-elevated small">
                    <div className="row-between">
                      <strong>
                        {loc(u.name)} — {loc(u.ruleTitle)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          onUpdateWarband((wb) => ({
                            ...wb,
                            strongholdUpgradeIds: wb.strongholdUpgradeIds.filter((x) => x !== u.id),
                          }))
                        }
                      >
                        {t('remove')}
                      </button>
                    </div>
                    <div className="muted">{u.ruleDescription}</div>
                  </div>
                );
              })
            )}
          </section>

          <section className="card">
            <div className="row-between">
              <div className="row-wrap">
                <Building2 size={18} aria-hidden="true" />
                <h2>{lang === 'es' ? `Posesiones (${warband.holdings.length} / 5)` : `Holdings (${warband.holdings.length} / 5)`}</h2>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={warband.holdings.length >= 5}
                onClick={() => setShowAddHoldingModal(true)}
              >
                <Plus size={14} aria-hidden="true" /> {t('addHolding')}
              </button>
            </div>

            {warband.holdings.length === 0 ? (
              <p className="muted">{t('noHoldingsYet')}</p>
            ) : (
              warband.holdings.map((h) => {
                const tpl = HOLDINGS.find((x) => x.id === h.holdingId);
                if (!tpl) return null;
                return (
                  <div key={h.instanceId} className="card-elevated">
                    <div className="row-between">
                      <div>
                        <strong>{loc(tpl.name)}</strong>{' '}
                        {tpl.isRansack && <span className="badge badge-warning">Ransack</span>}
                        <div className="small muted">Income: {tpl.incomeFormula}</div>
                        {tpl.specialRule && (
                          <div className="small">
                            <strong>{tpl.specialRule.name}:</strong> {tpl.specialRule.description}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          onUpdateWarband((wb) => ({
                            ...wb,
                            holdings: wb.holdings.filter((x) => x.instanceId !== h.instanceId),
                          }))
                        }
                        aria-label={`Forfeit ${tpl.name}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>

                    {h.holdingId === 'wizards_tower' && (
                      <div className="row-between small">
                        <span>Remaining Wards: {h.wardsRemaining ?? 3} / 3</span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            onUpdateWarband((wb) => ({
                              ...wb,
                              holdings: wb.holdings.map((x) =>
                                x.instanceId === h.instanceId
                                  ? { ...x, wardsRemaining: Math.max(0, (x.wardsRemaining ?? 3) - 1) }
                                  : x
                              ),
                            }))
                          }
                        >
                          Bypass 1 Ward
                        </button>
                      </div>
                    )}

                    {h.holdingId === 'silver_mine' && (
                      <label className="row-wrap small" style={{ cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(h.workersHired)}
                          onChange={(e) =>
                            onUpdateWarband((wb) => ({
                              ...wb,
                              holdings: wb.holdings.map((x) =>
                                x.instanceId === h.instanceId
                                  ? { ...x, workersHired: e.target.checked }
                                  : x
                              ),
                            }))
                          }
                        />
                        Workers hired (10s)
                      </label>
                    )}
                  </div>
                );
              })
            )}
          </section>

          <section className="card">
            <div className="row-wrap">
              <ScrollText size={18} aria-hidden="true" />
              <h2>{t('battleLogTitle')} ({warband.campaignLog.length})</h2>
            </div>
            {warband.campaignLog.length === 0 ? (
              <p className="muted">
                {lang === 'es'
                  ? 'Aún no hay batallas registradas en esta campaña.'
                  : 'No battles recorded in this campaign yet.'}
              </p>
            ) : (
              warband.campaignLog.map((rec) => (
                <div key={rec.id} className="card-elevated small">
                  <div className="row-between">
                    <strong>
                      {rec.scenarioName} vs {rec.opponentName}
                    </strong>
                    <span
                      className={`badge ${
                        rec.result === 'win'
                          ? 'badge-plague'
                          : rec.result === 'loss'
                          ? 'badge-danger'
                          : ''
                      }`}
                    >
                      {rec.result.toUpperCase()} ({rec.myMarks}-{rec.opponentMarks})
                    </span>
                  </div>
                  <div className="muted">
                    {rec.date} · {rec.notes}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {subMode === 'aftermath' && (
        <section className="card">
          <div className="row-between">
            <h2>{lang === 'es' ? `Secuencia Posterior — Paso ${aftermathStep} de 7` : `Aftermath — Step ${aftermathStep} of 7`}</h2>
            <div className="row-wrap">
              {warband.activeBattle && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={cancelAftermathToBattle}
                  title={lang === 'es' ? 'Volver a la batalla activa sin terminar la secuencia posterior' : 'Return to active battle without finishing aftermath'}
                >
                  <ChevronLeft size={16} aria-hidden="true" /> {lang === 'es' ? 'Volver a Batalla' : 'Back to Battle'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                disabled={aftermathStep <= 1}
                onClick={() => setAftermathStep((s) => Math.max(1, s - 1))}
              >
                <ChevronLeft size={16} aria-hidden="true" /> {lang === 'es' ? 'Ant.' : 'Prev'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={aftermathStep >= 7}
                onClick={() => setAftermathStep((s) => Math.min(7, s + 1))}
              >
                {lang === 'es' ? 'Sig.' : 'Next'} <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="subtab-list" role="tablist" aria-label={lang === 'es' ? 'Pasos de la secuencia posterior' : 'Aftermath steps'}>
            {(lang === 'es'
              ? [
                  '1. Posesiones',
                  '2. Lesiones',
                  '3. EXP',
                  '4. Explorar',
                  '5. Ingresos',
                  '6. Entre batallas',
                  '7. Finalizar',
                ]
              : [
                  '1. Holdings',
                  '2. Injuries',
                  '3. XP',
                  '4. Explore',
                  '5. Income',
                  '6. Downtime',
                  '7. Finish',
                ]
            ).map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                role="tab"
                className="subtab-btn"
                aria-selected={aftermathStep === idx + 1}
                onClick={() => setAftermathStep(idx + 1)}
              >
                {lbl}
              </button>
            ))}
          </div>

          {aftermathStep === 1 && (
            <div className="stack">
              <h3>{lang === 'es' ? 'Paso 1: Reclamar posesiones y mejorar el bastión' : 'Step 1: Seize Holdings & Upgrade Stronghold'}</h3>
              <div className="field-group">
                <label className="field-label" htmlFor="af-res">
                  {t('battleOutcomeLabel')}
                </label>
                <select
                  id="af-res"
                  value={afResult}
                  onChange={(e) => setAfResult(e.target.value as 'win' | 'loss' | 'draw')}
                >
                  <option value="win">{lang === 'es' ? 'Victoria (El ganador tira por Posesión de premio)' : 'Victory (Winner rolls Prize Holding)'}</option>
                  <option value="loss">{t('lossOutcome')}</option>
                  <option value="draw">{t('drawOutcome')}</option>
                </select>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setDicePrompt({
                      title: 'Prize Holding (d66)',
                      subtitle: 'Tap your physical d66 dice or press Roll in App.',
                      mode: 'd66',
                      describe: ([t, u]) => {
                        const r = t * 10 + u;
                        const found = HOLDINGS.find((h) => {
                          if (h.roll.includes('-')) {
                            const [a, b] = h.roll.split('-').map(Number);
                            return r >= a && r <= b;
                          }
                          return Number(h.roll) === r;
                        });
                        return `${r} → ${found?.name ?? 'Unknown'}`;
                      },
                      onConfirm: ([t, u]) => {
                        const r = t * 10 + u;
                        const found = HOLDINGS.find((h) => {
                          if (h.roll.includes('-')) {
                            const [a, b] = h.roll.split('-').map(Number);
                            return r >= a && r <= b;
                          }
                          return Number(h.roll) === r;
                        });
                        if (found) setPrizeHoldingId(found.id);
                      },
                    });
                  }}
                >
                  <Dices size={16} aria-hidden="true" /> Prize Holding (d66)
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAddHoldingModal(true)}
                >
                  Pick Holding manually (e.g. Seize Enemy Holding)
                </button>
              </div>
              {prizeHoldingId && (
                <div className="card-elevated">
                  {(() => {
                    const h = HOLDINGS.find((x) => x.id === prizeHoldingId)!;
                    return (
                      <>
                        <strong>
                          Prize Holding ({h.roll}): {h.name}
                        </strong>
                        <p className="small muted">{h.description} ({h.incomeFormula})</p>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={warband.holdings.length >= 5}
                          onClick={() => {
                            addHolding(h.id);
                            setPrizeHoldingId(null);
                          }}
                        >
                          {warband.holdings.length >= 5
                            ? 'At 5/5 Holdings (forfeit 1 first)'
                            : 'Take Control (Seize the Prize)'}
                        </button>
                      </>
                    );
                  })()}
                </div>
              )}
              {(warband.battlesFought + 1 === 3 || warband.battlesFought + 1 === 8) && (
                <div className="card-elevated card-warning small">
                  <strong>Stronghold Level Up!</strong> This battle advances your Stronghold to
                  Level {warband.battlesFought + 1 === 3 ? '2' : '3'}. Pick a new upgrade in
                  Stronghold & Holdings after finishing!
                </div>
              )}
            </div>
          )}

          {aftermathStep === 2 && (
            <div className="stack">
              <h3>Step 2: Determine Injuries & Black Rot</h3>
              <p className="small muted">
                Select fighters Taken Down in battle and roll on their appropriate Injury Table.
              </p>
              <div className="row-wrap">
                {warband.fighters.map((f) => {
                  const down = afTakenDownIds.includes(f.instanceId);
                  return (
                    <button
                      key={f.instanceId}
                      type="button"
                      className="toggle-chip"
                      aria-pressed={down}
                      onClick={() =>
                        setAfTakenDownIds((prev) =>
                          down ? prev.filter((id) => id !== f.instanceId) : [...prev, f.instanceId]
                        )
                      }
                    >
                      <Skull size={13} aria-hidden="true" /> {f.customName}
                    </button>
                  );
                })}
              </div>

              {afTakenDownIds.length > 0 && (
                <div className="stack">
                  {afTakenDownIds.map((id) => {
                    const f = warband.fighters.find((x) => x.instanceId === id);
                    if (!f) return null;
                    return (
                      <div key={id} className="row-between card-elevated">
                        <span>
                          <strong>{f.customName}</strong>
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => rollInjuryForFighter(id)}
                        >
                          <Dices size={14} aria-hidden="true" /> Roll Injury
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {curAf.injuryResolvedIds.length > 0 && (
                <div className="stack">
                  <div className="small muted">
                    <strong>Resolved Injuries (tap Undo to reverse):</strong>
                  </div>
                  {curAf.injuryResolvedIds.map((id) => {
                    const snap = curAf.injurySnapshots[id];
                    if (!snap) return null;
                    return (
                      <div key={id} className="row-between card-elevated">
                        <span className="small">
                          <strong>{snap.customName}</strong> — Resolved ✓
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => undoInjuryForFighter(id)}
                        >
                          Undo
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {injuryLog.map((l, i) => (
                <div key={i} className="small card-elevated">
                  {l}
                </div>
              ))}
            </div>
          )}

          {aftermathStep === 3 && (
            <div className="stack">
              <h3>Step 3: Earn Experience & Advances</h3>
              <p className="small muted">
                +d6 Surviving · {afResult === 'loss' ? '+d6 Lessons Learned (defeat) · ' : ''}+5 per
                enemy taken down. Level ups automatically mark pending advances on the fighter!
              </p>
              <div className="stack">
                {warband.fighters.map((f) => {
                  const kws = getEffectiveFighterKeywords(f);
                  const noXp =
                    kws.includes('Thrall') ||
                    kws.includes('Beast') ||
                    (getTemplate(f.templateId)?.specialRules.some((r) => r.name === 'Hollow Existence') ?? false);
                  const rolls = manualXpRolls[f.instanceId] ?? { surv: 1, loss: 1, fast: 1 };
                  return (
                    <div key={f.instanceId} className="card-elevated small">
                      <div className="row-between">
                        <span>
                          <strong>{f.customName}</strong> (Rank {getFighterRank(f.experience)},{' '}
                          {f.experience} XP)
                          {(f.pendingAdvances ?? 0) > 0 && (
                            <span className="badge badge-gold" style={{ marginLeft: '0.4rem' }}>
                              ★ {f.pendingAdvances} pending
                            </span>
                          )}
                        </span>
                        <div className="row-wrap">
                          <span>Kills: {afKillsMap[f.instanceId] ?? 0}</span>
                          {(afKillsMap[f.instanceId] ?? 0) > 0 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              disabled={curAf.xpAwarded}
                              onClick={() =>
                                setAfKillsMap((prev) => ({
                                  ...prev,
                                  [f.instanceId]: Math.max(0, (prev[f.instanceId] ?? 0) - 1),
                                }))
                              }
                            >
                              -1
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={curAf.xpAwarded}
                            onClick={() =>
                              setAfKillsMap((prev) => ({
                                ...prev,
                                [f.instanceId]: (prev[f.instanceId] ?? 0) + 1,
                              }))
                            }
                          >
                            +1 Kill
                          </button>
                        </div>
                      </div>
                      {!noXp && (
                        <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
                          <label className="small">
                            Surv (d6):{' '}
                            <input
                              type="number"
                              min={1}
                              max={6}
                              value={rolls.surv}
                              onChange={(e) =>
                                setManualXpRolls((prev) => ({
                                  ...prev,
                                  [f.instanceId]: {
                                    ...rolls,
                                    surv: Math.min(6, Math.max(1, parseInt(e.target.value || '1', 10))),
                                  },
                                }))
                              }
                              style={{ width: '3.2rem', display: 'inline-block', padding: '0.2rem 0.35rem' }}
                            />
                          </label>
                          {afResult === 'loss' && (
                            <label className="small">
                              Loss (d6):{' '}
                              <input
                                type="number"
                                min={1}
                                max={6}
                                value={rolls.loss}
                                onChange={(e) =>
                                  setManualXpRolls((prev) => ({
                                    ...prev,
                                    [f.instanceId]: {
                                      ...rolls,
                                      loss: Math.min(6, Math.max(1, parseInt(e.target.value || '1', 10))),
                                    },
                                  }))
                                }
                                style={{ width: '3.2rem', display: 'inline-block', padding: '0.2rem 0.35rem' }}
                              />
                            </label>
                          )}
                          {f.skillIds.includes('vet_fast_learner') && (
                            <label className="small">
                              Fast (d6):{' '}
                              <input
                                type="number"
                                min={1}
                                max={6}
                                value={rolls.fast}
                                onChange={(e) =>
                                  setManualXpRolls((prev) => ({
                                    ...prev,
                                    [f.instanceId]: {
                                      ...rolls,
                                      fast: Math.min(6, Math.max(1, parseInt(e.target.value || '1', 10))),
                                    },
                                  }))
                                }
                                style={{ width: '3.2rem', display: 'inline-block', padding: '0.2rem 0.35rem' }}
                              />
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn"
                  disabled={curAf.xpAwarded}
                  onClick={rollAllXpDiceInApp}
                >
                  <Dices size={16} aria-hidden="true" /> Roll XP Dice in App
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={curAf.xpAwarded}
                  onClick={awardAllExperience}
                >
                  <Sparkles size={16} aria-hidden="true" />{' '}
                  {curAf.xpAwarded
                    ? lang === 'es'
                      ? 'EXP Aplicada ✓'
                      : 'XP Applied ✓'
                    : lang === 'es'
                    ? 'Aplicar EXP a la Banda'
                    : 'Apply XP to Warband'}
                </button>
                {curAf.xpAwarded && (
                  <button type="button" className="btn btn-ghost" onClick={undoAwardExperience}>
                    {lang === 'es' ? 'Deshacer EXP' : 'Undo XP'}
                  </button>
                )}
              </div>
              <div className="card-elevated small">
                <strong>
                  {lang === 'es'
                    ? 'Tirada de Avance (d6 por Rango subido — tirar en el Editor de Guerrero):'
                    : 'Advancement Roll (d6 per Rank gained — roll in Fighter Editor):'}
                </strong>
                <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                  {ADVANCEMENT_TABLE.map((a) => (
                    <li key={a.roll}>
                      <strong>{a.roll} — {loc(a.name)}:</strong> {a.description}
                    </li>
                  ))}
                </ul>
              </div>
              {xpLog.map((l, i) => (
                <div key={i} className="small">
                  {l}
                </div>
              ))}
            </div>
          )}

          {aftermathStep === 4 && (
            <div className="stack">
              <h3>{lang === 'es' ? 'Paso 4: Explorar la Ciudad (Opcional)' : 'Step 4: Explore the City (Optional)'}</h3>
              <p className="small muted">
                {lang === 'es'
                  ? 'Reúne una partida de exploración: 1 Líder/Campeón, 1–3 Secuaces, 0–1 Bestia.'
                  : 'Assemble Scouting Party: 1 Leader/Champion, 1–3 Henchmen, 0–1 Beast.'}
              </p>
              <div className="row-wrap">
                {warband.fighters.map((f) => {
                  const sel = explorePartyIds.includes(f.instanceId);
                  const role = getTemplate(f.templateId)?.role;
                  return (
                    <button
                      key={f.instanceId}
                      type="button"
                      className="toggle-chip"
                      aria-pressed={sel}
                      onClick={() =>
                        setExplorePartyIds((prev) =>
                          sel ? prev.filter((id) => id !== f.instanceId) : [...prev, f.instanceId]
                        )
                      }
                    >
                      {f.customName} ({role})
                    </button>
                  );
                })}
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={explorePartyIds.length === 0}
                  onClick={rollExploration}
                >
                  <Compass size={16} aria-hidden="true" />{' '}
                  {scoutingDone ? 'Re-roll Exploration' : 'Roll Exploration (d66)'}
                </button>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    setDicePrompt({
                      title: 'Relic Roll (d66)',
                      subtitle: 'Tap your physical d66 dice or press Roll in App.',
                      mode: 'd66',
                      describe: ([t, u]) => {
                        const r = t * 10 + u;
                        const found = RELICS_TABLE.find((c) => {
                          if (c.roll.includes('-')) {
                            const [a, b] = c.roll.split('-').map(Number);
                            return r >= a && r <= b;
                          }
                          return Number(c.roll) === r;
                        });
                        return `${r} → ${found?.name ?? 'Relic'} (${found?.cost ?? 0}s)`;
                      },
                      onConfirm: ([t, u]) => {
                        const r = t * 10 + u;
                        onUpdateWarband((wb) => {
                          const cur = wb.activeAftermath ?? createEmptyAftermath();
                          const res = resolveRelicGrant(wb, r);
                          return {
                            ...res.nextWb,
                            activeAftermath: {
                              ...cur,
                              exploreLog: [`Relic gained: ${res.text}`, ...cur.exploreLog],
                            },
                          };
                        });
                      },
                    });
                  }}
                >
                  <Dices size={16} aria-hidden="true" /> Relic (d66)
                </button>
              </div>
              {exploreLog.map((l, i) => (
                <div key={i} className="card-elevated small">
                  {l}
                </div>
              ))}
            </div>
          )}

          {aftermathStep === 5 && (
            <div className="stack">
              <h3>{lang === 'es' ? 'Paso 5: Recaudar Ingresos' : 'Step 5: Collect Income'}</h3>
              <div className="field-group">
                <label className="field-label" htmlFor="af-treas">
                  {lang === 'es' ? 'Tesoros obtenidos en la batalla' : 'Claimed Treasures from Battle'}
                </label>
                <input
                  id="af-treas"
                  type="number"
                  min={0}
                  value={afTreasures}
                  onChange={(e) => setAfTreasures(Math.max(0, parseInt(e.target.value || '0', 10)))}
                />
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={incomeDone}
                  onClick={collectAllIncome}
                >
                  <Coins size={16} aria-hidden="true" />{' '}
                  {incomeDone
                    ? lang === 'es'
                      ? 'Ingresos Recaudados ✓'
                      : 'Income Collected ✓'
                    : lang === 'es'
                    ? 'Tirar Bastión + Posesiones + Tesoros'
                    : 'Auto-Roll Stronghold + Holdings + Treasures'}
                </button>
                {incomeDone && (
                  <button type="button" className="btn btn-ghost" onClick={undoIncomeCollection}>
                    {lang === 'es' ? 'Deshacer Ingresos' : 'Undo Income'}
                  </button>
                )}
              </div>
              <div className="card-elevated">
                <div className="field-label">
                  {lang === 'es' ? 'O introduce la plata tirada con dados físicos:' : 'Or enter silver rolled with physical dice:'}
                </div>
                <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
                  <input
                    type="number"
                    min={0}
                    value={manualIncomeSilver}
                    onChange={(e) => setManualIncomeSilver(Math.max(0, parseInt(e.target.value || '0', 10)))}
                    style={{ width: '6rem' }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={incomeDone || manualIncomeSilver <= 0}
                    onClick={() => {
                      onUpdateWarband((wb) => {
                        const cur = wb.activeAftermath ?? createEmptyAftermath();
                        if (cur.incomeDone) return wb;
                        return {
                          ...wb,
                          silver: wb.silver + cur.manualIncomeSilver,
                          activeAftermath: {
                            ...cur,
                            incomeDone: true,
                            incomePreSnapshot: {
                              silver: wb.silver,
                              jarsOfLeeches: wb.jarsOfLeeches,
                              holdings: wb.holdings,
                              stash: wb.stash,
                            },
                            incomeLog: [`Manual physical dice income: +${cur.manualIncomeSilver}s`],
                          },
                        };
                      });
                    }}
                  >
                    <Check size={15} aria-hidden="true" /> Add {manualIncomeSilver}s
                  </button>
                </div>
              </div>
              {incomeLog.map((l, i) => (
                <div key={i} className="small card-elevated">
                  {l}
                </div>
              ))}
            </div>
          )}

          {aftermathStep === 6 && (
            <div className="stack">
              <h3>{lang === 'es' ? 'Paso 6: Tiempo entre batallas' : 'Step 6: Downtime'}</h3>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn"
                  disabled={Boolean(curAf.recuperatedDone)}
                  onClick={recuperateAllInjuries}
                >
                  <HeartPulse size={16} aria-hidden="true" />{' '}
                  {curAf.recuperatedDone
                    ? lang === 'es'
                      ? 'Lesiones comprobadas'
                      : 'Injuries Recuperated'
                    : lang === 'es'
                    ? 'Recuperar lesiones temporales (5-6)'
                    : 'Recuperate Temporary Injuries (5-6)'}
                </button>
                <button type="button" className="btn" onClick={onGoToRoster}>
                  {lang === 'es' ? 'Ir a la Banda (Reclutar / Comprar / Vender / Subir de Nivel)' : 'Go to Warband (Recruit / Buy / Sell / Level Up)'}
                </button>
              </div>

              <div className="card-elevated">
                <div className="row-between">
                  <strong>
                    {lang === 'es'
                      ? `Aplicar Sanguijuelas (Frascos: ${warband.jarsOfLeeches})`
                      : `Leech Fighters (Jars: ${warband.jarsOfLeeches})`}
                  </strong>
                  <span className="small muted">
                    {lang === 'es' ? '4+ elimina 1 Putrefacción Negra' : '4+ removes 1 Black Rot'}
                  </span>
                </div>
                {warband.fighters.filter((f) => f.blackRot > 0).length === 0 ? (
                  <p className="small muted">
                    {lang === 'es'
                      ? 'Ningún guerrero tiene Putrefacción Negra actualmente.'
                      : 'No fighters currently have Black Rot.'}
                  </p>
                ) : (
                  warband.fighters
                    .filter((f) => f.blackRot > 0)
                    .map((f) => (
                      <div key={f.instanceId} className="row-between small">
                        <span>
                          {f.customName} ({lang === 'es' ? 'Putrefacción Negra' : 'Black Rot'} {f.blackRot}/4)
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={warband.jarsOfLeeches <= 0}
                          onClick={() => leechFighter(f.instanceId)}
                        >
                          {lang === 'es' ? 'Usar 1 Frasco (4+)' : 'Use 1 Jar (4+)'}
                        </button>
                      </div>
                    ))
                )}
              </div>

              {downtimeLog.map((l, i) => (
                <div key={i} className="small card-elevated">
                  {l}
                </div>
              ))}
            </div>
          )}

          {aftermathStep === 7 && (
            <div className="stack">
              <h3>{lang === 'es' ? 'Paso 7: Actualizar Lista y Valoración de Banda' : 'Step 7: Update Warband Roster & Rating'}</h3>
              <div className="kpi-grid">
                <div className="kpi-box">
                  <div className="kpi-label">{lang === 'es' ? 'Nueva Valoración de Banda' : 'New Warband Rating'}</div>
                  <div className="kpi-value">{calculateWarbandRating(warband)}</div>
                </div>
                <div className="kpi-box">
                  <div className="kpi-label">{t('silverStash')}</div>
                  <div className="kpi-value" style={{ color: 'var(--gold)' }}>
                    {warband.silver}{lang === 'es' ? 'p' : 's'}
                  </div>
                </div>
                <div className="kpi-box">
                  <div className="kpi-label">{t('battlesCount')}</div>
                  <div className="kpi-value">{warband.battlesFought + 1}</div>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={commitAftermath}>
                <Check size={16} aria-hidden="true" />{' '}
                {lang === 'es' ? 'Guardar Batalla y Completar Secuencia' : 'Save Battle & Complete Aftermath'}
              </button>
            </div>
          )}
        </section>
      )}

      <ModalDialog
        open={showAddHoldingModal}
        onClose={() => setShowAddHoldingModal(false)}
        title="Add Holding to Roster"
        footer={
          <button type="button" className="btn" onClick={() => setShowAddHoldingModal(false)}>
            Close
          </button>
        }
      >
        <div className="stack">
          {HOLDINGS.map((h) => (
            <div key={h.id} className="row-between card-elevated">
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>
                  {h.roll} — {h.name}
                </strong>{' '}
                {h.isRansack && <span className="badge badge-warning">Ransack</span>}
                <div className="small muted">{h.incomeFormula}</div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={warband.holdings.length >= 5}
                onClick={() => {
                  addHolding(h.id);
                  setShowAddHoldingModal(false);
                }}
              >
                Add
              </button>
            </div>
          ))}
        </div>
      </ModalDialog>

      <ModalDialog
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        title="Pick Stronghold Upgrade"
        footer={
          <button type="button" className="btn" onClick={() => setShowUpgradeModal(false)}>
            Close
          </button>
        }
      >
        <div className="stack">
          {factionUpgrades.map((u) => {
            const owned = warband.strongholdUpgradeIds.includes(u.id);
            return (
              <div key={u.id} className="card-elevated">
                <div className="row-between">
                  <strong>
                    {u.name} ({u.ruleTitle})
                  </strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={owned}
                    onClick={() => {
                      onUpdateWarband((wb) => ({
                        ...wb,
                        strongholdUpgradeIds: [...wb.strongholdUpgradeIds, u.id],
                      }));
                      setShowUpgradeModal(false);
                    }}
                  >
                    {owned ? 'Active' : 'Pick'}
                  </button>
                </div>
                <p className="small muted" style={{ margin: 0 }}>
                  {u.ruleDescription}
                </p>
              </div>
            );
          })}
        </div>
      </ModalDialog>

      <DicePromptModal request={dicePrompt} onClose={() => setDicePrompt(null)} />
    </div>
  );
};
