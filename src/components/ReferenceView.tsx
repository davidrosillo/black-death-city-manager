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

export const ReferenceView: React.FC = () => {
  const [tab, setTab] = useState<'core' | 'traits' | 'spells' | 'skills' | 'tables'>('core');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  return (
    <div className="stack">
      <section className="card">
        <div className="row-wrap">
          <BookOpen size={18} aria-hidden="true" />
          <h2>Quick Reference — Black Death City v1.11</h2>
        </div>

        <search>
          <div className="field-group">
            <label className="field-label" htmlFor="ref-search">
              Search rules, traits, spells, or skills
            </label>
            <input
              id="ref-search"
              type="search"
              placeholder="e.g. Bludgeon, Misfire, Healing Essence..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </search>

        <div className="subtab-list" role="tablist" aria-label="Reference categories">
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'core'}
            onClick={() => setTab('core')}
          >
            Combat & Round
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'traits'}
            onClick={() => setTab('traits')}
          >
            Weapon Traits
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'spells'}
            onClick={() => setTab('spells')}
          >
            Spells
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'skills'}
            onClick={() => setTab('skills')}
          >
            Skills
          </button>
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={tab === 'tables'}
            onClick={() => setTab('tables')}
          >
            Campaign Tables
          </button>
        </div>
      </section>

      {tab === 'core' && (
        <div className="stack">
          <div className="card">
            <h3>Round Sequence</h3>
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
          </div>

          <div className="card">
            <h3>Moves & Actions</h3>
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
          </div>

          <div className="card">
            <h3>Misfire (d6) & Miscast (2d6)</h3>
            <div className="stack small">
              <div>
                <strong>Misfire (natural 1):</strong>
                {MISFIRE_TABLE.map((m) => (
                  <div key={m.roll}>
                    • <strong>{m.roll} — {m.name}:</strong> {m.description}
                  </div>
                ))}
              </div>
              <div>
                <strong>Miscast (natural 1 on 1 die, or any doubles on 2+ dice):</strong>
                {MISCAST_TABLE.map((m) => (
                  <div key={m.roll}>
                    • <strong>{m.roll} — {m.name}:</strong> {m.description}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'traits' && (
        <div className="card">
          <h3>Weapon Traits (20)</h3>
          {(Object.keys(WEAPON_TRAITS) as WeaponTraitId[])
            .filter(
              (k) =>
                !q ||
                k.toLowerCase().includes(q) ||
                WEAPON_TRAITS[k].fullRule.toLowerCase().includes(q)
            )
            .map((trait) => (
              <div key={trait} className="card-elevated small">
                <div className="row-between">
                  <strong>{trait}</strong>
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
                sp.description.toLowerCase().includes(q) ||
                lore.name.toLowerCase().includes(q)
            );
            if (spells.length === 0) return null;
            return (
              <div key={lore.id} className="card">
                <h3>{lore.name}</h3>
                {spells.map((sp) => (
                  <div key={sp.id} className="card-elevated small">
                    <div className="row-between">
                      <strong>
                        {sp.roll}. {sp.name}
                      </strong>
                      <span className="badge badge-accent">
                        {sp.castingValue}+ / Crit {sp.criticalCastValue}+
                      </span>
                    </div>
                    <div>{sp.description}</div>
                    <div className="muted">
                      <strong>Critical Cast:</strong> {sp.criticalDescription}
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
          <h3>Skills</h3>
          {SKILLS.filter(
            (sk) =>
              !q ||
              sk.name.toLowerCase().includes(q) ||
              sk.tableName.toLowerCase().includes(q) ||
              sk.description.toLowerCase().includes(q)
          ).map((sk) => (
            <div key={sk.id} className="card-elevated small">
              <div className="row-between">
                <strong>{sk.name}</strong>
                <span className="badge">{sk.tableName}</span>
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
            <h3>Experience Ranks (1–20)</h3>
            <div className="table-scroll" role="region" aria-label="Rank table" tabIndex={0}>
              <table className="bdc-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>XP</th>
                    <th>Rank</th>
                    <th>XP</th>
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
            <h3>Injury Table (d66)</h3>
            {INJURY_TABLE.map((inj) => (
              <div key={inj.id} className="small">
                <strong>{inj.roll} — {inj.name}:</strong> {inj.description}
              </div>
            ))}
          </div>

          <div className="card">
            <h3>Advancements (d6) & Exploration (d66)</h3>
            {ADVANCEMENT_TABLE.map((a) => (
              <div key={a.roll} className="small">
                <strong>d6={a.roll} {a.name}:</strong> {a.description}
              </div>
            ))}
            <hr style={{ borderColor: 'var(--border-subtle)', width: '100%' }} />
            {EXPLORATION_EVENTS.map((e) => (
              <div key={e.roll} className="small">
                <strong>{e.roll} — {e.name}:</strong> {e.description}
              </div>
            ))}
          </div>

          <div className="card">
            <h3>Curiosities (d66) & Relics (d66)</h3>
            <div className="small">
              <strong>Curiosities:</strong>{' '}
              {CURIOSITIES_TABLE.map((c) => `${c.roll} ${c.name} (${c.value})`).join(' · ')}
            </div>
            <div className="small" style={{ marginTop: '0.4rem' }}>
              <strong>Relics:</strong>{' '}
              {RELICS_TABLE.map((r) => `${r.roll} ${r.name} (${r.cost}s)`).join(' · ')}
            </div>
          </div>

          <div className="card">
            <h3>Scenarios (d6)</h3>
            {SCENARIOS.map((sc) => (
              <div key={sc.id} className="small">
                <strong>
                  {sc.rollHint} — {sc.name}:
                </strong>{' '}
                {sc.victoryTitle}
              </div>
            ))}
          </div>
        </div>
      )}

      {!q && tab === 'core' && (
        <div className="small muted row-wrap">
          <Search size={14} aria-hidden="true" /> Use the search bar above in Traits, Spells, or
          Skills for instant tabletop lookup.
        </div>
      )}
    </div>
  );
};
