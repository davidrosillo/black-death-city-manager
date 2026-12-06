import React, { useEffect, useState } from 'react';
import { Check, Dices } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { rollD3, rollD6 } from '../utils/rulesEngine';
import { useI18n } from '../i18n';

export interface DicePromptRequest {
  title: string;
  subtitle?: string;
  mode: 'd6' | 'd3' | 'd66' | 'multi_d6' | 'expr';
  diceCount?: number;
  dieSides?: 3 | 6;
  exprLabel?: string;
  describe?: (values: number[]) => string;
  onConfirm: (values: number[]) => void;
}

interface DicePromptModalProps {
  request: DicePromptRequest | null;
  onClose: () => void;
}

function getInitialValues(req: DicePromptRequest): number[] {
  if (req.mode === 'd66') return [1, 1];
  if (req.mode === 'multi_d6' || req.mode === 'expr') {
    const count = Math.max(1, req.diceCount ?? 1);
    return Array.from({ length: count }, () => 1);
  }
  return [1];
}

export const DicePromptModal: React.FC<DicePromptModalProps> = ({ request, onClose }) => {
  const { lang, t } = useI18n();
  const [values, setValues] = useState<number[]>([1]);

  useEffect(() => {
    if (request) {
      setValues(getInitialValues(request));
    }
  }, [request]);

  if (!request) return null;

  const sides = request.mode === 'd3' || request.dieSides === 3 ? 3 : 6;
  const faces = Array.from({ length: sides }, (_, i) => i + 1);

  const rollInApp = () => {
    if (request.mode === 'd66') {
      setValues([rollD6(), rollD6()]);
    } else if (request.mode === 'd3' || request.dieSides === 3) {
      setValues(values.map(() => rollD3()));
    } else {
      setValues(values.map(() => rollD6()));
    }
  };

  const handleConfirm = () => {
    const cb = request.onConfirm;
    const out = [...values];
    onClose();
    cb(out);
  };

  const preview = request.describe ? request.describe(values) : null;

  return (
    <ModalDialog
      open={Boolean(request)}
      onClose={onClose}
      title={request.title}
      footer={
        <div className="row-between" style={{ width: '100%' }}>
          <button type="button" className="btn" onClick={rollInApp}>
            <Dices size={15} aria-hidden="true" /> {lang === 'es' ? 'Tirar en la App' : 'Roll in App'}
          </button>
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>
              {t('cancel')}
            </button>
            <button type="button" className="btn btn-primary" onClick={handleConfirm}>
              <Check size={15} aria-hidden="true" /> {lang === 'es' ? 'Aplicar resultado' : 'Apply Result'}
            </button>
          </div>
        </div>
      }
    >
      <div className="stack">
        {request.subtitle && <p className="small muted">{request.subtitle}</p>}
        {request.exprLabel && (
          <div className="small">
            <strong>{t('roll')}:</strong> <code>{request.exprLabel}</code> —{' '}
            {lang === 'es'
              ? 'introduce los resultados de tus dados físicos abajo o pulsa'
              : 'tap your physical dice results below or press'}{' '}
            <strong>{lang === 'es' ? 'Tirar en la App' : 'Roll in App'}</strong>.
          </div>
        )}

        {request.mode === 'd66' ? (
          <div className="stack">
            <div className="field-group">
              <span className="field-label">{lang === 'es' ? 'Dado de decenas (1–6)' : 'Tens Die (1–6)'}</span>
              <div className="row-wrap">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`toggle-chip ${values[0] === n ? 'btn-primary' : ''}`}
                    aria-pressed={values[0] === n}
                    onClick={() => setValues([n, values[1] ?? 1])}
                    style={{ minWidth: '2.5rem', justifyContent: 'center' }}
                  >
                    {n}0
                  </button>
                ))}
              </div>
            </div>
            <div className="field-group">
              <span className="field-label">{lang === 'es' ? 'Dado de unidades (1–6)' : 'Units Die (1–6)'}</span>
              <div className="row-wrap">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`toggle-chip ${values[1] === n ? 'btn-primary' : ''}`}
                    aria-pressed={values[1] === n}
                    onClick={() => setValues([values[0] ?? 1, n])}
                    style={{ minWidth: '2.5rem', justifyContent: 'center' }}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="badge badge-gold" style={{ alignSelf: 'flex-start' }}>
              d66 = {(values[0] ?? 1) * 10 + (values[1] ?? 1)}
            </div>
          </div>
        ) : (
          <div className="stack">
            {values.map((val, idx) => (
              <div key={idx} className="field-group">
                <span className="field-label">
                  {values.length > 1
                    ? `${lang === 'es' ? 'Dado' : 'Die'} ${idx + 1} (d${sides})`
                    : `${lang === 'es' ? 'Resultado' : 'Die Result'} (d${sides})`}
                </span>
                <div className="row-wrap">
                  {faces.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`toggle-chip ${val === n ? 'btn-primary' : ''}`}
                      aria-pressed={val === n}
                      onClick={() =>
                        setValues((prev) => prev.map((v, i) => (i === idx ? n : v)))
                      }
                      style={{ minWidth: '2.5rem', justifyContent: 'center' }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {preview && (
          <div className="card-elevated small" role="status" aria-live="polite">
            <strong>{lang === 'es' ? 'Resultado:' : 'Outcome:'}</strong> {preview}
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
