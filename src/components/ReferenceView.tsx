import React, { useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { WEAPON_TRAITS } from '../data/wargear';
import {
  ADVANCEMENT_TABLE,
  CURIOSITIES_TABLE,
  EXPLORATION_EVENTS,
  INJURY_TABLE,
  MISCAST_TABLE,
  MISFIRE_TABLE,
  RANK_THRESHOLDS,
  RELICS_TABLE,
  SCENARIOS,
} from '../data/campaignAndScenarios';
import { SKILLS, SPELL_LORES } from '../data/spellsAndSkills';
import type { WeaponTraitId } from '../types/game';
import { useI18n } from '../i18n';

export const ReferenceView: React.FC = () => {
  const { lang, loc, locTrait } = useI18n();
  const [tab, setTab] = useState<'core' | 'traits' | 'spells' | 'skills' | 'tables'>('core');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  return (
    <div className="stack">
      <section className="card">
        <div className="row-wrap">
          <BookOpen size={18} aria-hidden="true" />
          <h2>{lang === 'es' ? 'Referencia Rápida — Black Death City v1.21' : 'Quick Reference — Black Death City v1.21'}</h2>
        </div>

        <search>
          <div className="field-group">
            <label className="field-label" htmlFor="ref-search">
              {lang === 'es' ? 'Buscar reglas, rasgos, hechizos o habilidades' : 'Search rules, traits, spells, or skills'}
            </label>
            <input
              id="ref-search"
              type="search"
              placeholder={lang === 'es' ? 'Ej. Contundente, Encasquillamiento, Esencia sanadora...' : 'e.g. Bludgeon, Misfire, Healing Essence...'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </search>

        <div className="subtab-list" role="tablist" aria-label={lang === 'es' ? 'Categorías de referencia' : 'Reference categories'}>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'core'}
            onClick={() => setTab('core')}
          >
            {lang === 'es' ? 'Combate y Ronda' : 'Combat & Round'}
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'traits'}
            onClick={() => setTab('traits')}
          >
            {lang === 'es' ? 'Rasgos de Armas' : 'Weapon Traits'}
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'spells'}
            onClick={() => setTab('spells')}
          >
            {lang === 'es' ? 'Hechizos' : 'Spells'}
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'skills'}
            onClick={() => setTab('skills')}
          >
            {lang === 'es' ? 'Habilidades' : 'Skills'}
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'tables'}
            onClick={() => setTab('tables')}
          >
            {lang === 'es' ? 'Tablas de Campaña' : 'Campaign Tables'}
          </button>
        </div>
      </section>

      {tab === 'core' && (
        <div className="stack">
          <div className="card">
            <h3>{lang === 'es' ? 'Secuencia de Ronda' : 'Round Sequence'}</h3>
            {lang === 'es' ? (
              <ol style={{ margin: 0, paddingInlineStart: '1.25rem' }} className="small">
                <li>
                  <strong>Tirada de prioridad:</strong> Tirada enfrentada; el ganador elige quién activa primero (la banda en desventaja gana los empates).
                </li>
                <li>
                  <strong>Paso de inicio de ronda:</strong> Llegan los refuerzos de la reserva y se resuelven los efectos de inicio de ronda.
                </li>
                <li>
                  <strong>Activación de combatientes:</strong> 1 Movimiento + 1 Acción (en cualquier orden). Activación de impulso (1 Movimiento O 1 Acción) si no te quedan combatientes por activar y tu rival aún tiene.
                </li>
                <li>
                  <strong>Paso de fin de ronda:</strong> Efectos de fin de ronda y puntuación del escenario.
                </li>
                <li>
                  <strong>Chequeo de huida:</strong> Obligatorio si 5+ combatientes están Malheridos o Abatidos (1 = Huye, 2+ = Resiste, o huida voluntaria).
                </li>
              </ol>
            ) : (
              <ol style={{ margin: 0, paddingInlineStart: '1.25rem' }} className="small">
                <li>
                  <strong>Priority Roll:</strong> Roll-off; winner chooses who activates first
                  (Underdog wins ties).
                </li>
                <li>
                  <strong>Start of Round:</strong> Reserve reinforcements arrive and start-of-round
                  triggers resolve.
                </li>
                <li>
                  <strong>Fighters Activate:</strong> 1 Move + 1 Action (either order). Surge
                  activation (1 Move OR 1 Action) if you have no unactivated fighters left while your
                  opponent still does.
                </li>
                <li>
                  <strong>End of Round:</strong> End-of-round triggers and scenario scoring.
                </li>
                <li>
                  <strong>Flee Test:</strong> Required if 5+ fighters are Bloodied or Taken Down (1 =
                  Flees, 2+ = Holds, or voluntarily flee).
                </li>
              </ol>
            )}
          </div>

          <div className="card">
            <h3>{lang === 'es' ? 'Movimientos y Acciones' : 'Moves & Actions'}</h3>
            {lang === 'es' ? (
              <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }} className="small">
                <li>
                  <strong>Movimiento normal:</strong> Valor de Movimiento en pulgadas (no puede entrar a 1" de enemigos). Cruzar terreno bajo, puertas o ventanas cuesta -1".
                </li>
                <li>
                  <strong>Movimiento de carrera:</strong> Mov. + 1d6". No puede terminar a &lt;1" de un enemigo ni realizar una Acción en esta activación.
                </li>
                <li>
                  <strong>Movimiento de carga:</strong> Mov. + 1d6". Debe terminar a &lt;1" de un enemigo (si es imposible, Consolidación 3" más cerca sin entrar a 1").
                </li>
                <li>
                  <strong>Movimiento de destrabarse:</strong> Chequeo de Iniciativa; movimiento de 3" y debe terminar a &gt;1" de todos los enemigos.
                </li>
                <li>
                  <strong>Combate cuerpo a cuerpo:</strong> 1. Elegir objetivo → 2. Elegir armas (+1 mano torpe) → 3. Determinar iniciativa (Quien carga o Ini + 1d6) → 4. Tiradas de ataque (+repeticiones si Superado en número) → 5. Alternar ataques y paradas (tirada de parada 2+; los críticos requieren críticos para pararse).
                </li>
                <li>
                  <strong>Combate a distancia:</strong> Enemigo visible más cercano o enemigo visible no obstruido más cercano. Cobertura = +1 Armadura (máx. 2+). Posición elevada (3"+) = +1 a impactar.
                </li>
                <li>
                  <strong>Oculto:</strong> Sin trabar, tocando escenografía, a &gt;3" de todos los enemigos. No visible mientras esté a cubierto.
                </li>
                <li>
                  <strong>Malherido (1 punto de vida):</strong> Al activarse, mueve o realiza una acción, no ambas cosas. Acciones adicionales permitidas.
                </li>
              </ul>
            ) : (
              <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }} className="small">
                <li>
                  <strong>Normal Move:</strong> Up to Move" (cannot move within 1" of enemies).
                  Crossing low terrain, doors, or windows costs -1".
                </li>
                <li>
                  <strong>Run Move:</strong> Move + d6". Cannot make an Action this activation.
                </li>
                <li>
                  <strong>Charge Move:</strong> Move + d6". Must finish within 1" of an enemy (if
                  impossible, Consolidation 3" closer without entering 1").
                </li>
                <li>
                  <strong>Disengage Move:</strong> Initiative test; if passed, move 3" and finish &gt;1"
                  from all enemies.
                </li>
                <li>
                  <strong>Melee Attack:</strong> 1. Target → 2. Weapons (+1 off-hand) → 3. Initiative
                  (Charger or In+d6) → 4. Attack rolls (+re-rolls if Outnumbered) → 5. Alternate
                  Attacks and Parries (2+ to parry; critical hits require critical hits to parry).
                </li>
                <li>
                  <strong>Ranged Attack:</strong> Closest visible unengaged enemy (unless obscured).
                  Cover = +1 Armour (max 2+). Vantage (3"+ higher) = +1 to hit.
                </li>
                <li>
                  <strong>Hide Action:</strong> Unengaged, touching terrain, &gt;3" from enemies. Not
                  visible while obscured.
                </li>
                <li>
                  <strong>Bloodied (1 Life):</strong> May make a Move OR an Action, not both. Bonus
                  Actions allowed.
                </li>
              </ul>
            )}
          </div>

          <div className="card">
            <h3>{lang === 'es' ? 'Encasquillamiento (d6) y Disfunción Mágica (2d6)' : 'Misfire (d6) & Miscast (2d6)'}</h3>
            <div className="stack small">
              <div>
                <strong>{lang === 'es' ? 'Encasquillamiento (1 natural):' : 'Misfire (natural 1):'}</strong>
                {MISFIRE_TABLE.map((m) => (
                  <div key={m.roll}>
                    • <strong>{m.roll} — {loc(m.name)}:</strong> {m.description}
                  </div>
                ))}
              </div>
              <div>
                <strong>{lang === 'es' ? 'Disfunción mágica (1 natural en 1 dado, o dobles en 2+ dados):' : 'Miscast (natural 1 on 1 die, or any doubles on 2+ dice):'}</strong>
                {MISCAST_TABLE.map((m) => (
                  <div key={m.roll}>
                    • <strong>{m.roll} — {loc(m.name)}:</strong> {m.description}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'traits' && (
        <div className="card">
          <h3>{lang === 'es' ? 'Rasgos de Armas (20)' : 'Weapon Traits (20)'}</h3>
          {(Object.keys(WEAPON_TRAITS) as WeaponTraitId[])
            .filter(
              (k) =>
                !q ||
                k.toLowerCase().includes(q) ||
                locTrait(k).toLowerCase().includes(q) ||
                WEAPON_TRAITS[k].fullRule.toLowerCase().includes(q)
            )
            .map((trait) => (
              <div key={trait} className="card-elevated small">
                <div className="row-between">
                  <strong>{locTrait(trait)}</strong>
                  <span className="badge">{WEAPON_TRAITS[trait].reminder}</span>
                </div>
                <div className="muted">{WEAPON_TRAITS[trait].fullRule}</div>
              </div>
            ))}
        </div>
      )}

      {tab === 'spells' && (
        <div className="stack">
          {Object.values(SPELL_LORES).map((lore) => {
            const spells = lore.spells.filter(
              (sp) =>
                !q ||
                sp.name.toLowerCase().includes(q) ||
                loc(sp.name).toLowerCase().includes(q) ||
                sp.description.toLowerCase().includes(q) ||
                lore.name.toLowerCase().includes(q) ||
                loc(lore.name).toLowerCase().includes(q)
            );
            if (spells.length === 0) return null;
            return (
              <div key={lore.id} className="card">
                <h3>{loc(lore.name)}</h3>
                {spells.map((sp) => (
                  <div key={sp.id} className="card-elevated small">
                    <div className="row-between">
                      <strong>
                        {sp.roll}. {loc(sp.name)}
                      </strong>
                      <span className="badge badge-accent">
                        {sp.castingValue}+ / {lang === 'es' ? 'Crít.' : 'Crit'} {sp.criticalCastValue}+
                      </span>
                    </div>
                    <div>{sp.description}</div>
                    <div className="muted">
                      <strong>{lang === 'es' ? 'Lanzamiento crítico:' : 'Critical Cast:'}</strong> {sp.criticalDescription}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'skills' && (
        <div className="card">
          <h3>{lang === 'es' ? 'Habilidades' : 'Skills'}</h3>
          {SKILLS.filter(
            (sk) =>
              !q ||
              sk.name.toLowerCase().includes(q) ||
              loc(sk.name).toLowerCase().includes(q) ||
              sk.tableName.toLowerCase().includes(q) ||
              sk.description.toLowerCase().includes(q)
          ).map((sk) => (
            <div key={sk.id} className="card-elevated small">
              <div className="row-between">
                <strong>{loc(sk.name)}</strong>
                <span className="badge">{loc(sk.tableName)}</span>
              </div>
              <div className="muted">{sk.eligibilityText}</div>
              <div>{sk.description}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'tables' && (
        <div className="stack">
          <div className="card">
            <h3>{lang === 'es' ? 'Rangos de Experiencia (1–20)' : 'Experience Ranks (1–20)'}</h3>
            <div className="table-scroll" role="region" aria-label={lang === 'es' ? 'Tabla de rangos' : 'Rank table'} tabIndex={0}>
              <table className="bdc-table">
                <thead>
                  <tr>
                    <th>{lang === 'es' ? 'Rango' : 'Rank'}</th>
                    <th>{lang === 'es' ? 'EXP' : 'XP'}</th>
                    <th>{lang === 'es' ? 'Rango' : 'Rank'}</th>
                    <th>{lang === 'es' ? 'EXP' : 'XP'}</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 10 }, (_, i) => {
                    const left = RANK_THRESHOLDS[i];
                    const right = RANK_THRESHOLDS[i + 10];
                    return (
                      <tr key={left.rank}>
                        <td>{left.rank}</td>
                        <td>
                          {left.min}–{left.max}
                        </td>
                        <td>{right.rank}</td>
                        <td>{right.rank === 20 ? '400+' : `${right.min}–${right.max}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>{lang === 'es' ? 'Tabla de Heridas (d66)' : 'Injury Table (d66)'}</h3>
            {INJURY_TABLE.filter(
              (inj) =>
                !q ||
                inj.roll.includes(q) ||
                inj.name.toLowerCase().includes(q) ||
                loc(inj.name).toLowerCase().includes(q) ||
                inj.description.toLowerCase().includes(q) ||
                loc(inj.description).toLowerCase().includes(q)
            ).map((inj) => (
              <div key={inj.id} className="small">
                <strong>{inj.roll} — {loc(inj.name)}:</strong> {loc(inj.description)}
              </div>
            ))}
          </div>

          <div className="card">
            <h3>{lang === 'es' ? 'Avances (d6) y Exploración (d66)' : 'Advancements (d6) & Exploration (d66)'}</h3>
            {ADVANCEMENT_TABLE.filter(
              (a) =>
                !q ||
                a.name.toLowerCase().includes(q) ||
                loc(a.name).toLowerCase().includes(q) ||
                a.description.toLowerCase().includes(q) ||
                loc(a.description).toLowerCase().includes(q)
            ).map((a) => (
              <div key={a.roll} className="small">
                <strong>d6={a.roll} {loc(a.name)}:</strong> {loc(a.description)}
              </div>
            ))}
            <hr style={{ borderColor: 'var(--border-subtle)', width: '100%' }} />
            {EXPLORATION_EVENTS.filter(
              (e) =>
                !q ||
                e.roll.includes(q) ||
                e.name.toLowerCase().includes(q) ||
                loc(e.name).toLowerCase().includes(q) ||
                e.description.toLowerCase().includes(q) ||
                loc(e.description).toLowerCase().includes(q)
            ).map((e) => (
              <div key={e.roll} className="small">
                <strong>{e.roll} — {loc(e.name)}:</strong> {loc(e.description)}
              </div>
            ))}
          </div>

          <div className="card">
            <h3>{lang === 'es' ? 'Curiosidades (d66) y Reliquias (d66)' : 'Curiosities (d66) & Relics (d66)'}</h3>
            <div className="small">
              <strong>{lang === 'es' ? 'Curiosidades:' : 'Curiosities:'}</strong>{' '}
              {CURIOSITIES_TABLE.filter(
                (c) => !q || c.name.toLowerCase().includes(q) || loc(c.name).toLowerCase().includes(q)
              )
                .map((c) => `${c.roll} ${loc(c.name)} (${c.value})`)
                .join(' · ')}
            </div>
            <div className="small" style={{ marginTop: '0.4rem' }}>
              <strong>{lang === 'es' ? 'Reliquias:' : 'Relics:'}</strong>{' '}
              {RELICS_TABLE.filter(
                (r) => !q || r.name.toLowerCase().includes(q) || loc(r.name).toLowerCase().includes(q)
              )
                .map((r) => `${r.roll} ${loc(r.name)} (${r.cost}${lang === 'es' ? 'p' : 's'})`)
                .join(' · ')}
            </div>
          </div>

          <div className="card">
            <h3>{lang === 'es' ? 'Escenarios (2d6)' : 'Scenarios (2d6)'}</h3>
            {SCENARIOS.filter(
              (sc) =>
                !q ||
                sc.name.toLowerCase().includes(q) ||
                loc(sc.name).toLowerCase().includes(q) ||
                sc.victoryTitle.toLowerCase().includes(q)
            ).map((sc) => (
              <div key={sc.id} className="small">
                <strong>
                  {sc.rollHint} — {loc(sc.name)}:
                </strong>{' '}
                {loc(sc.victoryTitle)}
              </div>
            ))}
          </div>
        </div>
      )}

      {!q && tab === 'core' && (
        <div className="small muted row-wrap">
          <Search size={14} aria-hidden="true" />{' '}
          {lang === 'es'
            ? 'Usa la barra de búsqueda superior en Rasgos, Hechizos o Habilidades para consulta rápida en mesa.'
            : 'Use the search bar above in Traits, Spells, or Skills for instant tabletop lookup.'}
        </div>
      )}
    </div>
  );
};
