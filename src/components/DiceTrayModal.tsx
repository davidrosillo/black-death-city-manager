import React, { useState } from 'react';
import { Compass, Dices, Flame, Skull, Sparkles } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import {
  CURIOSITIES_TABLE,
  INJURY_TABLE,
  MISCAST_TABLE,
  MISFIRE_TABLE,
  RELICS_TABLE,
} from '../data/campaignAndScenarios';
import { rollD6, rollD66, rollDirection } from '../utils/rulesEngine';

interface DiceRollLog {
  id: string;
  label: string;
  result: string;
  detail: string;
}

interface DiceTrayModalProps {
  open: boolean;
  onClose: () => void;
}

export const DiceTrayModal: React.FC<DiceTrayModalProps> = ({ open, onClose }) => {
  const [logs, setLogs] = useState<DiceRollLog[]>([]);

  const pushLog = (label: string, result: string, detail: string) => {
    setLogs((prev) => [{ id: `${Date.now()}_${Math.random()}`, label, result, detail }, ...prev.slice(0, 14)]);
  };

  const doRollD6 = (count: number) => {
    const dice = Array.from({ length: count }, () => rollD6());
    const sum = dice.reduce((a, b) => a + b, 0);
    pushLog(`${count}d6`, `${sum}`, `[${dice.join(', ')}]`);
  };

  const doRollD3 = () => {
    const raw = rollD6();
    const res = Math.ceil(raw / 2);
    pushLog('d3', `${res}`, `d6=${raw} -> ${res}`);
  };

  const doRollD66 = () => {
    const t = rollD6();
    const u = rollD6();
    pushLog('d66', `${t}${u}`, `Tens ${t}, Units ${u}`);
  };

  const doDirection = () => {
    const dir = rollDirection();
    pushLog('Direction Dice (d12)', `${dir.arrow} ${dir.clock} o'clock`, `${dir.degrees}°`);
  };

  const doMisfire = () => {
    const r = rollD6();
    const entry =
      r === 1 ? MISFIRE_TABLE[0] : r === 2 ? MISFIRE_TABLE[1] : MISFIRE_TABLE[2];
    pushLog('Misfire (d6)', `${r} — ${entry.name}`, entry.description);
  };

  const doMiscast = () => {
    const d1 = rollD6();
    const d2 = rollD6();
    const sum = d1 + d2;
    const entry =
      sum === 2
        ? MISCAST_TABLE[0]
        : sum <= 5
        ? MISCAST_TABLE[1]
        : sum <= 7
        ? MISCAST_TABLE[2]
        : MISCAST_TABLE[3];
    pushLog('Miscast (2d6)', `${sum} — ${entry.name}`, `[${d1}+${d2}] ${entry.description}`);
  };

  const doReinforcement = () => {
    const r = rollD6();
    const text =
      r <= 2
        ? 'Delayed (arrives automatically next round using Arrival)'
        : r <= 5
        ? 'Arrival (within 3" of entry edge, >6" from enemies)'
        : 'Outflank (within 3" of any edge, >6" from enemies)';
    pushLog('Reinforcements (d6)', `${r}`, text);
  };

  const doFlee = () => {
    const r = rollD6();
    pushLog(
      'Flee Test (d6)',
      r === 1 ? '1 — FLEE!' : `${r} — Hold`,
      r === 1 ? 'Warband flees and the battle ends.' : '2+: Warband stays in the fight.'
    );
  };

  const doInjury = () => {
    const r = rollD66();
    let found = INJURY_TABLE.find((i) => i.roll === String(r));
    if (!found) {
      if (r >= 11 && r <= 15) found = INJURY_TABLE[0];
      else if (r >= 31 && r <= 46) found = INJURY_TABLE[8];
      else found = INJURY_TABLE[9];
    }
    let extra = '';
    if (found.isInjuryFlag) {
      const perm = rollD6();
      extra = perm === 1 ? ' | d6=1 -> PERMANENT' : ` | d6=${perm} -> Temporary`;
    }
    pushLog('Injury Table (d66)', `${r} — ${found.name}`, `${found.description}${extra}`);
  };

  const doCuriosity = () => {
    const r = rollD66();
    const found = CURIOSITIES_TABLE.find((c) => {
      if (c.roll.includes('-')) {
        const [a, b] = c.roll.split('-').map(Number);
        return r >= a && r <= b;
      }
      return Number(c.roll) === r;
    });
    pushLog('Curiosity (d66)', `${r} — ${found?.name ?? 'Curiosity'}`, `Value: ${found?.value ?? '-'}`);
  };

  const doRelic = () => {
    const r = rollD66();
    const found = RELICS_TABLE.find((c) => {
      if (c.roll.includes('-')) {
        const [a, b] = c.roll.split('-').map(Number);
        return r >= a && r <= b;
      }
      return Number(c.roll) === r;
    });
    pushLog('Relic (d66)', `${r} — ${found?.name ?? 'Relic'}`, `Cost: ${found?.cost ?? 0}s`);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Dice Tray & Quick Rolls"
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="stack">
        <div>
          <p className="field-label" style={{ marginBottom: '0.4rem' }}>
            Basic Dice
          </p>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={() => doRollD6(1)}>
              <Dices size={16} aria-hidden="true" /> 1d6
            </button>
            <button type="button" className="btn btn-sm" onClick={() => doRollD6(2)}>
              2d6
            </button>
            <button type="button" className="btn btn-sm" onClick={() => doRollD6(3)}>
              3d6
            </button>
            <button type="button" className="btn btn-sm" onClick={() => doRollD6(4)}>
              4d6
            </button>
            <button type="button" className="btn btn-sm" onClick={doRollD3}>
              d3
            </button>
            <button type="button" className="btn btn-sm" onClick={doRollD66}>
              d66
            </button>
            <button type="button" className="btn btn-sm" onClick={doDirection}>
              <Compass size={16} aria-hidden="true" /> Direction
            </button>
          </div>
        </div>

        <div>
          <p className="field-label" style={{ marginBottom: '0.4rem' }}>
            Battle & Campaign Tables
          </p>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={doMisfire}>
              <Flame size={15} aria-hidden="true" /> Misfire
            </button>
            <button type="button" className="btn btn-sm" onClick={doMiscast}>
              <Sparkles size={15} aria-hidden="true" /> Miscast
            </button>
            <button type="button" className="btn btn-sm" onClick={doReinforcement}>
              Reinforcements
            </button>
            <button type="button" className="btn btn-sm" onClick={doFlee}>
              Flee Test
            </button>
            <button type="button" className="btn btn-sm" onClick={doInjury}>
              <Skull size={15} aria-hidden="true" /> Injury d66
            </button>
            <button type="button" className="btn btn-sm" onClick={doCuriosity}>
              Curiosity
            </button>
            <button type="button" className="btn btn-sm" onClick={doRelic}>
              Relic
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => pushLog('Scatter (d6x2")', `${rollD6() * 2}"`, 'Blast scatter')}
            >
              Scatter d6×2"
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => pushLog('Treasure (d3x5s)', `${Math.ceil(rollD6() / 2) * 5}s`, 'Standard treasure value')}
            >
              Treasure d3×5s
            </button>
          </div>
        </div>

        <div className="stack">
          <div className="row-between">
            <span className="field-label">Roll History</span>
            {logs.length > 0 && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setLogs([])}>
                Clear
              </button>
            )}
          </div>
          {logs.length === 0 ? (
            <p className="muted">Tap any die above to roll.</p>
          ) : (
            logs.map((log, i) => (
              <div
                key={log.id}
                className={i === 0 ? 'card-elevated' : 'card'}
                style={{ padding: '0.6rem 0.75rem', gap: '0.2rem' }}
              >
                <div className="row-between">
                  <span className="small muted">{log.label}</span>
                  <strong style={{ fontSize: '1rem' }}>{log.result}</strong>
                </div>
                <div className="small">{log.detail}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
