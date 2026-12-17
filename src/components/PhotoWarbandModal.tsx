import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Dices,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { FACTIONS, FIGHTER_TEMPLATES, ORIGINS } from '../data/factions';
import { useI18n } from '../i18n';
import type { FactionId, OwnedFighter, Warband } from '../types/game';
import { cropMiniaturePortrait, resizePhotoForAnalysis } from '../utils/imageCrop';
import {
  createNewWarband,
  createStarterFighter,
  generateFighterName,
  generateWarbandName,
  getAvailableWargearForFighter,
  getFighterTotalCost,
  getTemplate,
  validateWarband,
} from '../utils/rulesEngine';
import { ModalDialog } from './ModalDialog';

interface PhotoWarbandModalProps {
  open: boolean;
  initialFactionId: FactionId;
  initialOriginId: string;
  initialWarbandName?: string;
  onClose: () => void;
  onCreateWarband: (wb: Warband) => void;
}

interface ProposedMiniature {
  localId: string;
  customName: string;
  templateId: string;
  meleeIds: string[];
  rangedId: string | null;
  armourId: string | null;
  itemIds: string[];
  portrait?: string;
  appearanceSummary: string;
  reasoning: string;
}

interface ApiMiniatureItem {
  box_2d?: number[];
  suggestedName?: string;
  appearanceSummary?: string;
  templateId?: string;
  meleeIds?: string[];
  rangedId?: string | null;
  armourId?: string | null;
  itemIds?: string[];
  reasoning?: string;
}

const GEMINI_KEY_STORAGE = 'bdc_gemini_api_key_v1';

export const PhotoWarbandModal: React.FC<PhotoWarbandModalProps> = ({
  open,
  initialFactionId,
  initialOriginId,
  initialWarbandName = '',
  onClose,
  onCreateWarband,
}) => {
  const { lang, t, loc } = useI18n();
  const es = lang === 'es';
  const s = es ? 'p' : 's';

  const [step, setStep] = useState<'upload' | 'analyzing' | 'review'>('upload');
  const [factionId, setFactionId] = useState<FactionId>(initialFactionId);
  const [originId, setOriginId] = useState<string>(initialOriginId);
  const [warbandName, setWarbandName] = useState<string>(initialWarbandName);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [proposals, setProposals] = useState<ProposedMiniature[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsKeyHint, setNeedsKeyHint] = useState(false);
  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setStep('upload');
      setFactionId(initialFactionId);
      setOriginId(initialOriginId);
      setWarbandName(initialWarbandName);
      setPreviewUrl(null);
      setProposals([]);
      setErrorMsg(null);
      setNeedsKeyHint(false);
    }
  }, [open, initialFactionId, initialOriginId, initialWarbandName]);

  const factionTemplates = useMemo(
    () => FIGHTER_TEMPLATES.filter((ft) => ft.factionId === factionId),
    [factionId]
  );

  const originObj = useMemo(
    () => ORIGINS.find((o) => o.id === originId) ?? ORIGINS.find((o) => o.factionId === factionId)!,
    [originId, factionId]
  );

  const buildCandidateWarband = (): Warband => {
    const base = createNewWarband(
      warbandName.trim() || generateWarbandName(factionId, originObj.id),
      factionId,
      originObj.id
    );
    const fighters: OwnedFighter[] = proposals.map((p) => {
      const starter = createStarterFighter(p.templateId, base);
      const tpl = getTemplate(p.templateId);
      const canGear = tpl && !tpl.cannotEquipOtherWargear;
      return {
        ...starter,
        customName: p.customName.trim() || (tpl ? loc(tpl.name) : starter.customName),
        portrait: p.portrait,
        meleeIds: canGear ? p.meleeIds.slice(0, 2) : starter.meleeIds,
        rangedId: canGear ? p.rangedId : starter.rangedId,
        armourId: canGear ? p.armourId : starter.armourId,
        itemIds: canGear ? p.itemIds.slice(0, 2) : starter.itemIds,
      };
    });
    const totalSpent = fighters.reduce((acc, f) => acc + getFighterTotalCost(f, base), 0);
    return {
      ...base,
      fighters,
      silver: 1000 - totalSpent,
    };
  };

  const candidateWb = useMemo(() => buildCandidateWarband(), [proposals, factionId, originObj.id, warbandName, lang]);
  const validationIssues = useMemo(() => validateWarband(candidateWb), [candidateWb]);
  const totalSpent = 1000 - candidateWb.silver;

  const buildCompactCatalog = () => {
    const dummyWb = createNewWarband('tmp', factionId, originObj.id);
    return factionTemplates.map((tpl) => {
      const starter = createStarterFighter(tpl.id, dummyWb);
      const avail = getAvailableWargearForFighter(starter, dummyWb);
      return {
        templateId: tpl.id,
        name: tpl.name,
        role: tpl.role,
        keywords: tpl.keywords,
        cost: tpl.cost,
        cannotEquipOtherWargear: Boolean(tpl.cannotEquipOtherWargear),
        allowedMelee: avail.melee.map((w) => ({ id: w.id, name: w.name, cost: w.cost })),
        allowedRanged: avail.ranged.map((w) => ({ id: w.id, name: w.name, cost: w.cost })),
        allowedArmour: avail.armour.map((a) => ({ id: a.id, name: a.name, cost: a.cost })),
        allowedItems: avail.items.map((it) => ({ id: it.id, name: it.name, cost: it.cost })),
      };
    });
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setNeedsKeyHint(false);
    setStep('analyzing');

    try {
      const resized = await resizePhotoForAnalysis(file, 1600);
      setPreviewUrl(resized.dataUrl);

      const factionObj = FACTIONS.find((f) => f.id === factionId);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customApiKey.trim()) {
        headers['X-Gemini-Key'] = customApiKey.trim();
        try {
          localStorage.setItem(GEMINI_KEY_STORAGE, customApiKey.trim());
        } catch {}
      }

      const res = await fetch('/api/analyze-warband-photo', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: resized.base64,
          mimeType: resized.mimeType,
          factionName: factionObj?.name ?? factionId,
          originName: originObj.name,
          requiredLeaderId: originObj.requiredLeaderId,
          lang,
          catalog: buildCompactCatalog(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.error === 'MISSING_GEMINI_KEY') {
          setNeedsKeyHint(true);
          throw new Error(
            es
              ? 'Falta configurar GEMINI_API_KEY en el servidor (o introduce tu propia clave abajo).'
              : 'GEMINI_API_KEY is not configured on the server (or enter your own key below).'
          );
        }
        throw new Error(data?.detail || data?.error || `HTTP ${res.status}`);
      }

      const rawList: ApiMiniatureItem[] = Array.isArray(data?.miniatures) ? data.miniatures : [];
      if (rawList.length === 0) {
        throw new Error(
          es
            ? 'No se detectaron miniaturas en la imagen. Prueba con otra foto con buena luz y fondo despejado.'
            : 'No miniatures were detected in the image. Try another photo with good lighting.'
        );
      }

      const validTplIds = new Set(factionTemplates.map((t) => t.id));
      const fallbackHench =
        factionTemplates.find((t) => t.role === 'Henchman')?.id ?? factionTemplates[0].id;

      const mapped: ProposedMiniature[] = [];
      for (let i = 0; i < rawList.length; i++) {
        const item = rawList[i];
        const tplId =
          item.templateId && validTplIds.has(item.templateId) ? item.templateId : fallbackHench;
        const tpl = getTemplate(tplId)!;
        const dummyWb = createNewWarband('tmp', factionId, originObj.id);
        const starter = createStarterFighter(tplId, dummyWb);
        const avail = getAvailableWargearForFighter(starter, dummyWb);

        const meleeSet = new Set(avail.melee.map((w) => w.id));
        const rangedSet = new Set(avail.ranged.map((w) => w.id));
        const armourSet = new Set(avail.armour.map((a) => a.id));
        const itemSet = new Set(avail.items.map((it) => it.id));

        let portrait: string | undefined;
        if (Array.isArray(item.box_2d) && item.box_2d.length === 4) {
          try {
            portrait = await cropMiniaturePortrait(
              resized.dataUrl,
              item.box_2d as [number, number, number, number],
              200
            );
          } catch {
            portrait = undefined;
          }
        }

        mapped.push({
          localId: `prop_${Date.now()}_${i}`,
          customName: (item.suggestedName || loc(tpl.name)).trim(),
          templateId: tplId,
          meleeIds: (item.meleeIds || []).filter((id) => meleeSet.has(id)).slice(0, 2),
          rangedId: item.rangedId && rangedSet.has(item.rangedId) ? item.rangedId : null,
          armourId: item.armourId && armourSet.has(item.armourId) ? item.armourId : null,
          itemIds: (item.itemIds || []).filter((id) => itemSet.has(id)).slice(0, 2),
          portrait,
          appearanceSummary: item.appearanceSummary || '',
          reasoning: item.reasoning || '',
        });
      }

      setProposals(mapped);
      setStep('review');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error analyzing photo');
      setStep('upload');
    }
  };

  const patchProposal = (localId: string, updater: (p: ProposedMiniature) => ProposedMiniature) => {
    setProposals((prev) => prev.map((p) => (p.localId === localId ? updater(p) : p)));
  };

  const applyQuickFixAddHenchmen = () => {
    const henchCount = proposals.filter((p) => getTemplate(p.templateId)?.role === 'Henchman').length;
    const needed = Math.max(0, 5 - henchCount);
    if (needed === 0) return;
    const cheapestHench = factionTemplates
      .filter((t) => t.role === 'Henchman')
      .sort((a, b) => a.cost - b.cost)[0];
    if (!cheapestHench) return;

    const extras: ProposedMiniature[] = Array.from({ length: needed }, (_, i) => ({
      localId: `fix_hench_${Date.now()}_${i}`,
      customName: `${loc(cheapestHench.name)} ${henchCount + i + 1}`,
      templateId: cheapestHench.id,
      meleeIds: [],
      rangedId: null,
      armourId: null,
      itemIds: [],
      appearanceSummary: es ? 'Añadido para cumplir el mínimo de 5 secuaces' : 'Added to meet 5 Henchmen minimum',
      reasoning: '',
    }));
    setProposals((prev) => [...prev, ...extras]);
  };

  const applyQuickFixLeader = () => {
    const reqTpl = getTemplate(originObj.requiredLeaderId);
    if (!reqTpl) return;
    const hasReqLeader = proposals.some((p) => p.templateId === reqTpl.id);
    if (hasReqLeader) return;
    const otherLeaderIdx = proposals.findIndex((p) => getTemplate(p.templateId)?.role === 'Leader');
    if (otherLeaderIdx >= 0) {
      setProposals((prev) =>
        prev.map((p, idx) =>
          idx === otherLeaderIdx
            ? { ...p, templateId: reqTpl.id, meleeIds: [], rangedId: null, armourId: null, itemIds: [] }
            : p
        )
      );
    } else {
      setProposals((prev) => [
        {
          localId: `fix_leader_${Date.now()}`,
          customName: loc(reqTpl.name),
          templateId: reqTpl.id,
          meleeIds: [],
          rangedId: null,
          armourId: null,
          itemIds: [],
          appearanceSummary: es ? 'Líder obligatorio del origen' : 'Required Origin Leader',
          reasoning: '',
        },
        ...prev,
      ]);
    }
  };

  const errorIssues = validationIssues.filter((i) => i.severity === 'error');

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={es ? 'Crear Banda desde Foto de Miniaturas' : 'Build Warband from Miniatures Photo'}
      footer={
        step === 'review' ? (
          <div className="row-between" style={{ width: '100%' }}>
            <button type="button" className="btn" onClick={() => setStep('upload')}>
              {es ? 'Otra foto' : 'New Photo'}
            </button>
            <div className="row-wrap">
              <button type="button" className="btn" onClick={onClose}>
                {t('cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={proposals.length === 0}
                onClick={() => {
                  onCreateWarband(candidateWb);
                  onClose();
                }}
              >
                <Sparkles size={15} aria-hidden="true" />{' '}
                {es ? 'Confirmar y Crear Banda' : 'Confirm & Create Warband'}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={onClose}>
            {t('cancel')}
          </button>
        )
      }
    >
      {step === 'upload' && (
        <div className="stack">
          <p className="small muted">
            {es
              ? 'Elige tu Facción y Origen, y haz una foto a tus miniaturas (o selecciónala de la galería). La IA identificará cada miniatura, su equipo visible y te propondrá una lista lista para ajustar.'
              : 'Pick your Faction and Origin, then take a photo of your miniatures (or choose from gallery). AI will detect each miniature, match visible wargear, and propose an editable roster.'}
          </p>

          <div className="field-group">
            <label className="field-label" htmlFor="photo-wb-name">
              {t('warbandName')}
            </label>
            <input
              id="photo-wb-name"
              type="text"
              placeholder={es ? 'Opcional (se genera si lo dejas vacío)' : 'Optional (auto-generated if blank)'}
              value={warbandName}
              onChange={(e) => setWarbandName(e.target.value)}
            />
          </div>

          <div className="kpi-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="photo-wb-faction">
                {t('factionLabel')}
              </label>
              <select
                id="photo-wb-faction"
                value={factionId}
                onChange={(e) => {
                  const fId = e.target.value as FactionId;
                  setFactionId(fId);
                  const first = ORIGINS.find((o) => o.factionId === fId);
                  if (first) setOriginId(first.id);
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
              <label className="field-label" htmlFor="photo-wb-origin">
                {t('originLabel')}
              </label>
              <select
                id="photo-wb-origin"
                value={originObj.id}
                onChange={(e) => setOriginId(e.target.value)}
              >
                {ORIGINS.filter((o) => o.factionId === factionId).map((o) => (
                  <option key={o.id} value={o.id}>
                    {loc(o.name)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg && (
            <div className="card-elevated card-warning small">
              <strong>{es ? 'Aviso:' : 'Notice:'}</strong> {errorMsg}
            </div>
          )}

          {(needsKeyHint || customApiKey) && (
            <div className="field-group">
              <label className="field-label" htmlFor="photo-gemini-key">
                {es ? 'Clave API de Gemini (opcional si no está en el servidor)' : 'Gemini API Key (optional if not set on server)'}
              </label>
              <input
                id="photo-gemini-key"
                type="password"
                placeholder="AIza..."
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
              />
            </div>
          )}

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={16} aria-hidden="true" />{' '}
              {es ? 'Abrir Cámara y Hacer Foto' : 'Open Camera & Take Photo'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => galleryInputRef.current?.click()}
            >
              <ImageIcon size={16} aria-hidden="true" />{' '}
              {es ? 'Elegir de Galería' : 'Choose from Gallery'}
            </button>
          </div>
        </div>
      )}

      {step === 'analyzing' && (
        <div className="stack" style={{ alignItems: 'center', padding: '1rem 0' }}>
          {previewUrl && (
            <img
              src={previewUrl}
              alt={es ? 'Foto subida' : 'Uploaded photo'}
              style={{ maxHeight: '200px', borderRadius: '8px', objectFit: 'contain' }}
            />
          )}
          <div className="row-wrap">
            <Loader2 size={18} className="spin" aria-hidden="true" />
            <strong>
              {es
                ? 'Analizando miniaturas, equipo y recortando retratos...'
                : 'Analyzing miniatures, wargear, and cropping portraits...'}
            </strong>
          </div>
        </div>
      )}

      {step === 'review' && (
        <div className="stack">
          {/* Legality & Budget Panel */}
          <div
            className={`card-elevated ${errorIssues.length > 0 ? 'card-warning' : ''}`}
            style={{ gap: '0.4rem' }}
          >
            <div className="row-between">
              <div className="row-wrap">
                {errorIssues.length === 0 ? (
                  <CheckCircle2 size={16} color="var(--plague-bright)" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} color="var(--warning)" aria-hidden="true" />
                )}
                <strong>
                  {errorIssues.length === 0
                    ? es
                      ? 'Lista legal según reglas v1.21'
                      : 'Legal roster (v1.21 rules)'
                    : es
                    ? 'Recomendaciones para hacer legal la lista:'
                    : 'Recommendations to make roster legal:'}
                </strong>
              </div>
              <span className={`badge ${totalSpent > 1000 ? 'badge-danger' : 'badge-gold'}`}>
                {totalSpent} / 1000{s}
              </span>
            </div>

            {validationIssues.length > 0 && (
              <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }} className="small">
                {validationIssues.map((iss, idx) => (
                  <li key={idx}>{iss.message}</li>
                ))}
              </ul>
            )}

            {errorIssues.length > 0 && (
              <div className="row-wrap" style={{ marginTop: '0.25rem' }}>
                {!proposals.some((p) => p.templateId === originObj.requiredLeaderId) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={applyQuickFixLeader}
                  >
                    <Wand2 size={13} aria-hidden="true" />{' '}
                    {es ? 'Ajustar Líder obligatorio' : 'Set Required Leader'}
                  </button>
                )}
                {proposals.filter((p) => getTemplate(p.templateId)?.role === 'Henchman').length < 5 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={applyQuickFixAddHenchmen}
                  >
                    <Wand2 size={13} aria-hidden="true" />{' '}
                    {es ? 'Completar 5 Secuaces' : 'Fill to 5 Henchmen'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Proposed Miniatures List */}
          {proposals.map((p) => {
            const tpl = getTemplate(p.templateId);
            const dummyWb = createNewWarband('tmp', factionId, originObj.id);
            const starter = createStarterFighter(p.templateId, dummyWb);
            const avail = getAvailableWargearForFighter(starter, dummyWb);
            const canGear = tpl && !tpl.cannotEquipOtherWargear;
            const fighterObj: OwnedFighter = {
              ...starter,
              meleeIds: canGear ? p.meleeIds : starter.meleeIds,
              rangedId: canGear ? p.rangedId : starter.rangedId,
              armourId: canGear ? p.armourId : starter.armourId,
              itemIds: canGear ? p.itemIds : starter.itemIds,
            };
            const fCost = getFighterTotalCost(fighterObj, dummyWb);

            return (
              <div key={p.localId} className="card" style={{ gap: '0.45rem' }}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div className="row-wrap" style={{ alignItems: 'center', flex: 1 }}>
                    {p.portrait && (
                      <img
                        src={p.portrait}
                        alt={p.customName}
                        style={{
                          width: '64px',
                          height: '64px',
                          borderRadius: '8px',
                          objectFit: 'cover',
                          border: '1px solid var(--border-subtle)',
                        }}
                      />
                    )}
                    <div className="stack" style={{ gap: '0.25rem', flex: 1, minWidth: '180px' }}>
                      <div className="row-wrap" style={{ flexWrap: 'nowrap' }}>
                        <input
                          type="text"
                          value={p.customName}
                          onChange={(e) =>
                            patchProposal(p.localId, (cur) => ({ ...cur, customName: e.target.value }))
                          }
                          aria-label={t('fighterNameLabel')}
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          className="btn btn-sm"
                          title={es ? 'Generar nombre del manual (d66)' : 'Roll manual name (d66)'}
                          aria-label={es ? 'Generar nombre del manual (d66)' : 'Roll manual name (d66)'}
                          onClick={() =>
                            patchProposal(p.localId, (cur) => ({
                              ...cur,
                              customName: generateFighterName(factionId, cur.templateId),
                            }))
                          }
                        >
                          <Dices size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <select
                        value={p.templateId}
                        onChange={(e) =>
                          patchProposal(p.localId, (cur) => ({
                            ...cur,
                            templateId: e.target.value,
                            meleeIds: [],
                            rangedId: null,
                            armourId: null,
                            itemIds: [],
                          }))
                        }
                      >
                        {factionTemplates.map((ft) => (
                          <option key={ft.id} value={ft.id}>
                            {loc(ft.name)} ({loc(ft.role)} · {ft.cost}{s})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="row-wrap">
                    <span className="badge badge-gold">{fCost}{s}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      aria-label={t('remove')}
                      onClick={() =>
                        setProposals((prev) => prev.filter((x) => x.localId !== p.localId))
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {(p.appearanceSummary || p.reasoning) && (
                  <div className="small muted">
                    {p.appearanceSummary}
                    {p.appearanceSummary && p.reasoning ? ' — ' : ''}
                    {p.reasoning}
                  </div>
                )}

                {canGear && (
                  <div className="kpi-grid">
                    {avail.melee.length > 0 && (
                      <div className="field-group">
                        <span className="field-label">{es ? 'Arma CaC 1' : 'Melee 1'}</span>
                        <select
                          value={p.meleeIds[0] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            patchProposal(p.localId, (cur) => ({
                              ...cur,
                              meleeIds: val
                                ? [val, ...(cur.meleeIds[1] ? [cur.meleeIds[1]] : [])]
                                : cur.meleeIds[1]
                                ? [cur.meleeIds[1]]
                                : [],
                            }));
                          }}
                        >
                          <option value="">{t('none')}</option>
                          {avail.melee.map((w) => (
                            <option key={w.id} value={w.id}>
                              {loc(w.name)} ({w.cost ?? 0}{s})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {avail.ranged.length > 0 && (
                      <div className="field-group">
                        <span className="field-label">{es ? 'A distancia' : 'Ranged'}</span>
                        <select
                          value={p.rangedId || ''}
                          onChange={(e) =>
                            patchProposal(p.localId, (cur) => ({
                              ...cur,
                              rangedId: e.target.value || null,
                            }))
                          }
                        >
                          <option value="">{t('none')}</option>
                          {avail.ranged.map((w) => (
                            <option key={w.id} value={w.id}>
                              {loc(w.name)} ({w.cost ?? 0}{s})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {avail.armour.length > 0 && (
                      <div className="field-group">
                        <span className="field-label">{t('armourLabel')}</span>
                        <select
                          value={p.armourId || ''}
                          onChange={(e) =>
                            patchProposal(p.localId, (cur) => ({
                              ...cur,
                              armourId: e.target.value || null,
                            }))
                          }
                        >
                          <option value="">{t('none')}</option>
                          {avail.armour.map((a) => (
                            <option key={a.id} value={a.id}>
                              {loc(a.name)} ({a.cost}{s})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {avail.items.length > 0 && (
                      <div className="field-group">
                        <span className="field-label">{es ? 'Objeto' : 'Item'}</span>
                        <select
                          value={p.itemIds[0] || ''}
                          onChange={(e) =>
                            patchProposal(p.localId, (cur) => ({
                              ...cur,
                              itemIds: e.target.value ? [e.target.value] : [],
                            }))
                          }
                        >
                          <option value="">{t('none')}</option>
                          {avail.items.map((it) => (
                            <option key={it.id} value={it.id}>
                              {loc(it.name)} ({it.cost}{s})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const fallback =
                factionTemplates.find((t) => t.role === 'Henchman') ?? factionTemplates[0];
              setProposals((prev) => [
                ...prev,
                {
                  localId: `manual_${Date.now()}`,
                  customName: loc(fallback.name),
                  templateId: fallback.id,
                  meleeIds: [],
                  rangedId: null,
                  armourId: null,
                  itemIds: [],
                  appearanceSummary: es ? 'Añadido manualmente' : 'Added manually',
                  reasoning: '',
                },
              ]);
            }}
          >
            <Plus size={14} aria-hidden="true" />{' '}
            {es ? 'Añadir combatiente manualmente' : 'Add Fighter Manually'}
          </button>
        </div>
      )}
    </ModalDialog>
  );
};
