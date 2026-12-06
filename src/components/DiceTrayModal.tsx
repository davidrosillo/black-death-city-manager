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
import { useI18n } from '../i18n';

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
  const { lang, t, loc } = useI18n();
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
    const tDie = rollD6();
    const u = rollD6();
    pushLog('d66', `${tDie}${u}`, lang === 'es' ? `Decenas ${tDie}, Unidades ${u}` : `Tens ${tDie}, Units ${u}`);
  };

  const doDirection = () => {
    const dir = rollDirection();
    pushLog(
      lang === 'es' ? 'Dado de dirección (d12)' : 'Direction Dice (d12)',
      `${dir.arrow} ${dir.clock}${lang === 'es' ? ' en punto' : " o'clock"}`,
      `${dir.degrees}°`
    );
  };

  const doMisfire = () => {
    const r = rollD6();
    const entry =
      r === 1 ? MISFIRE_TABLE[0] : r === 2 ? MISFIRE_TABLE[1] : MISFIRE_TABLE[2];
    pushLog(lang === 'es' ? 'Encasquillamiento (d6)' : 'Misfire (d6)', `${r} — ${loc(entry.name)}`, entry.description);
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
    pushLog(
      lang === 'es' ? 'Disfunción mágica (2d6)' : 'Miscast (2d6)',
      `${sum} — ${loc(entry.name)}`,
      `[${d1}+${d2}] ${entry.description}`
    );
  };

  const doReinforcement = () => {
    const r = rollD6();
    const text =
      r <= 2
        ? lang === 'es'
          ? 'Retrasado (llega automáticamente en la siguiente ronda usando Llegada)'
          : 'Delayed (arrives automatically next round using Arrival)'
        : r <= 5
        ? lang === 'es'
          ? 'Llegada (a 3" del borde de entrada, >6" de enemigos)'
          : 'Arrival (within 3" of entry edge, >6" from enemies)'
        : lang === 'es'
        ? 'Flanqueo (a 3" de cualquier borde, >6" de enemigos)'
        : 'Outflank (within 3" of any edge, >6" from enemies)';
    pushLog(lang === 'es' ? 'Refuerzos (d6)' : 'Reinforcements (d6)', `${r}`, text);
  };

  const doFlee = () => {
    const r = rollD6();
    pushLog(
      lang === 'es' ? 'Chequeo de Huida (d6)' : 'Flee Test (d6)',
      r === 1 ? (lang === 'es' ? '1 — ¡HUIDA!' : '1 — FLEE!') : `${r} — ${lang === 'es' ? 'Resiste' : 'Hold'}`,
      r === 1
        ? lang === 'es'
          ? 'La banda huye y la batalla termina.'
          : 'Warband flees and the battle ends.'
        : lang === 'es'
        ? '2+: La banda permanece en combate.'
        : '2+: Warband stays in the fight.'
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
      extra =
        perm === 1
          ? ` | d6=1 -> ${lang === 'es' ? 'PERMANENTE' : 'PERMANENT'}`
          : ` | d6=${perm} -> ${lang === 'es' ? 'Temporal' : 'Temporary'}`;
    }
    pushLog(lang === 'es' ? 'Tabla de Heridas (d66)' : 'Injury Table (d66)', `${r} — ${loc(found.name)}`, `${found.description}${extra}`);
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
    pushLog(
      lang === 'es' ? 'Curiosidad (d66)' : 'Curiosity (d66)',
      `${r} — ${found ? loc(found.name) : lang === 'es' ? 'Curiosidad' : 'Curiosity'}`,
      `${lang === 'es' ? 'Valor' : 'Value'}: ${found?.value ?? '-'}`
    );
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
    pushLog(
      lang === 'es' ? 'Reliquia (d66)' : 'Relic (d66)',
      `${r} — ${found ? loc(found.name) : lang === 'es' ? 'Reliquia' : 'Relic'}`,
      `${lang === 'es' ? 'Coste' : 'Cost'}: ${found?.cost ?? 0}p`
    );
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={lang === 'es' ? 'Bandeja de Dados y Tiradas Rápidas' : 'Dice Tray & Quick Rolls'}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t('close')}
        </button>
      }
    >
      <div className="stack">
        <div>
          <p className="field-label" style={{ marginBottom: '0.4rem' }}>
            {lang === 'es' ? 'Dados Básicos' : 'Basic Dice'}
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
              <Compass size={16} aria-hidden="true" /> {lang === 'es' ? 'Dirección' : 'Direction'}
            </button>
          </div>
        </div>

        <div>
          <p className="field-label" style={{ marginBottom: '0.4rem' }}>
            {lang === 'es' ? 'Tablas de Batalla y Campaña' : 'Battle & Campaign Tables'}
          </p>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={doMisfire}>
              <Flame size={15} aria-hidden="true" /> {lang === 'es' ? 'Encasquillamiento' : 'Misfire'}
            </button>
            <button type="button" className="btn btn-sm" onClick={doMiscast}>
              <Sparkles size={15} aria-hidden="true" /> {lang === 'es' ? 'Disfunción mágica' : 'Miscast'}
            </button>
            <button type="button" className="btn btn-sm" onClick={doReinforcement}>
              {lang === 'es' ? 'Refuerzos' : 'Reinforcements'}
            </button>
            <button type="button" className="btn btn-sm" onClick={doFlee}>
              {lang === 'es' ? 'Chequeo de Huida' : 'Flee Test'}
            </button>
            <button type="button" className="btn btn-sm" onClick={doInjury}>
              <Skull size={15} aria-hidden="true" /> {lang === 'es' ? 'Heridas d66' : 'Injury d66'}
            </button>
            <button type="button" className="btn btn-sm" onClick={doCuriosity}>
              {lang === 'es' ? 'Curiosidad' : 'Curiosity'}
            </button>
            <button type="button" className="btn btn-sm" onClick={doRelic}>
              {lang === 'es' ? 'Reliquia' : 'Relic'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => pushLog(lang === 'es' ? 'Dispersión (d6×2")' : 'Scatter (d6x2")', `${rollD6() * 2}"`, lang === 'es' ? 'Dispersión explosiva' : 'Blast scatter')}
            >
              {lang === 'es' ? 'Dispersión d6×2"' : 'Scatter d6×2"'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => pushLog(lang === 'es' ? 'Tesoro (d3×5p)' : 'Treasure (d3x5s)', `${Math.ceil(rollD6() / 2) * 5}${lang === 'es' ? 'p' : 's'}`, lang === 'es' ? 'Valor de tesoro estándar' : 'Standard treasure value')}
            >
              {lang === 'es' ? 'Tesoro d3×5p' : 'Treasure d3×5s'}
            </button>
          </div>
        </div>

        <div className="stack">
          <div className="row-between">
            <span className="field-label">{lang === 'es' ? 'Historial de Tiradas' : 'Roll History'}</span>
            {logs.length > 0 && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setLogs([])}>
                {t('clear')}
              </button>
            )}
          </div>
          {logs.length === 0 ? (
            <p className="muted">{lang === 'es' ? 'Pulsa cualquier dado para tirar.' : 'Tap any die above to roll.'}</p>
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
