import type { HoldingTemplate, InjuryTemplate, Scenario } from '../types/game';

export const SCENARIOS: Scenario[] = [
  {
    id: 'deadly_encounter',
    number: 'I',
    rollHint: '2d6: 7',
    name: 'A Deadly Encounter',
    description:
      'Two rival warbands meet in the shadow-cast ruins of the city. Bloody clash for control of the centre.',
    battleGroups: 2,
    reinforcementsRound: 'Round 3',
    victoryTitle: 'Hold the Centre & Draw Blood (6+ Victory Marks)',
    victoryRules: [
      'Draw Blood: +1 victory mark each time an enemy fighter is taken down.',
      'Hold the Centre (Round 2+): End of round, if only you have fighters within 6" horizontally of centre, score d3 victory marks.',
      'End of any round with 6+ victory marks (and not tied) wins. Or if opponent flees.',
    ],
    bonusExperience: '+10 First Blood (first fighter to take down an enemy with an attack).',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'A Brewing Storm',
        description:
          'Round 2+: roll d6 at start of round; on 5+ rain begins (max 12" visibility, -1 to Misfire rolls min 1).',
      },
      {
        roll: '2',
        name: 'Battle for the Tower',
        description:
          'Place tower in centre. Leaders/Champs wholly within 6" auto-pass Flee tests. Hold the Centre scores 3 marks instead of d3. Winner gains 1 exploration re-roll.',
      },
      {
        roll: '3',
        name: 'Encircle',
        description: "Reinforcement rolls of 5 count as 'Outflank' instead of 'Arrival'.",
      },
      {
        roll: '4',
        name: 'Eager for Blood',
        description: 'In Rounds 1-2, the underdog can re-roll run rolls for friendly fighters.',
      },
      {
        roll: '5',
        name: 'Condemned',
        description:
          'Start of round, trailing warband condemns 1 enemy fighter on battlefield until end of round (+1 extra mark if taken down).',
      },
      {
        roll: '6',
        name: 'The Chest',
        description:
          'Underdog places chest within 6" of unused entry point. Leader/Champ within 3" auto-pass Flee tests; uncontested within 3" scores +1 mark/round. Winner rolls d6: 1 empty, 2-5 d6x10s, 6 3d6x5s.',
      },
    ],
  },
  {
    id: 'glimmers_in_the_dark',
    number: 'II',
    rollHint: '2d6: 6',
    name: 'Glimmers in the Dark',
    description: 'Race to claim 3 hidden treasures amidst the ruined district.',
    battleGroups: 3,
    reinforcementsRound: 'Round 2',
    victoryTitle: 'Claim Treasure (4+ Victory Marks)',
    victoryRules: [
      'Claim Treasure: End of each round, warband holding more treasure (including escaped) scores 1 victory mark.',
      'End of any round with 4+ victory marks wins. Or if opponent flees.',
    ],
    bonusExperience: '+10 Escaping with Treasure per fighter.',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'Cursed Coin',
        description:
          'End of activation while holding treasure: Willpower test or suffer 1 damage (no treasure drop test; Demons/Undead immune).',
      },
      {
        roll: '2',
        name: 'False Riches',
        description:
          'Place 5 treasure tokens instead of 3. First time a fighter moves within 3" of a token, roll d6: 1-2 worthless (removed).',
      },
      {
        roll: '3',
        name: 'Thieves in the Dark',
        description: 'Dead of night: max visibility is 9".',
      },
      {
        roll: '4',
        name: "Beggar's Desperation",
        description:
          '+1 to melee attack rolls for fighters without treasure engaged with a fighter holding treasure.',
      },
      {
        roll: '5',
        name: "Saint Trickster's Game",
        description:
          'Start with 1 central treasure; when picked up, another scatters 3d6" from centre (up to 5 total).',
      },
      {
        roll: '6',
        name: 'Upturned Wagon',
        description: 'Place wagon at centre; underdog places 6 treasure tokens within 3" of centre (>1" apart).',
      },
    ],
  },
  {
    id: 'no_quarter',
    number: 'III',
    rollHint: '2d6: 8',
    name: 'No Quarter',
    description: 'Brutal battle for domination over the four quarters of a crossroads.',
    battleGroups: 3,
    reinforcementsRound: 'Round 2',
    victoryTitle: 'Domination (8+ Victory Marks)',
    victoryRules: [
      'Round 2+: End of round, score 1 victory mark per quarter where you have more friendly fighters wholly within than enemy fighters (6" central circle counts for none).',
      'End of round with 8+ marks (not tied) wins. Or if opponent flees.',
    ],
    bonusExperience: '+1 Hold Ground per friendly fighter wholly within each controlled quarter.',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'Rolling Fog',
        description:
          'Start of each round roll per quarter: 4+ masked in fog (max 6" visibility to/from it). If none foggy, fog lifts for battle.',
      },
      {
        roll: '2',
        name: 'Show of Strength',
        description: 'Ignore Battle Groups & Reserves; deploy entire warband within 9" of entry point.',
      },
      {
        roll: '3',
        name: 'The Forsaken Quarter',
        description: 'Round 3+: trailing player picks 1 quarter that cannot be controlled that round.',
      },
      {
        roll: '4',
        name: 'Turf War',
        description: "Controlling opponent's home quarter scores 3 domination marks instead of 1.",
      },
      {
        roll: '5',
        name: 'The Critical Quarter',
        description: 'Round 2+: random quarter scores +1 extra domination mark.',
      },
      {
        roll: '6',
        name: "Saint's Statue",
        description:
          'Statue at centre: fighters finishing activation within 6" of centre heal d3 life (Demons/Undead unaffected).',
      },
    ],
  },
  {
    id: 'the_chapel',
    number: 'IV',
    rollHint: '2d6: 5',
    name: 'The Chapel',
    description: 'Skirmish inside a ruined 12"×16" chapel filled with valuable relics.',
    battleGroups: 3,
    reinforcementsRound: 'Round 2',
    victoryTitle: 'Draw Blood & Claim Treasure (8+ Victory Marks)',
    victoryRules: [
      'Draw Blood: +1 mark per enemy taken down.',
      'Claim Treasure: End of round, +1 mark if holding more treasure.',
      'End of round with 8+ marks (not tied) wins. Each Chapel treasure claimed is worth d6x5 silver!',
    ],
    bonusExperience:
      '+10 First to Step Inside chapel; +2d6 Prying Off the Sarcophagus Lid.',
    twistDie: 'd3',
    twists: [
      {
        roll: '1',
        name: 'A Hidden Trove',
        description: 'Place 5 treasure tokens inside the chapel instead of 3 (4 corners + 1 centre).',
      },
      {
        roll: '2',
        name: 'Desecrated Ground',
        description:
          'First fighter taken down inside chapel rolls d6: 1-2 Light Rain (4+ next rounds -> Heavy Rain: 12" vis, -1 Misfire); 3 Grass sprouts (+1 heal/move, Undead/Demon 1 dmg); 4 Blood Frenzy (+1 melee Attacks in chapel); 5 Thunder Claps (round ends immediately!).',
      },
      {
        roll: '3',
        name: "The Saint's Sarcophagus",
        description:
          'Sarcophagus at centre: Action (unengaged) to pry on 6+ (+1 per previous ally attempt this round). Roll d6: 1 Unholy Curse (d6 dmg, Willpower test); 2-4 Mulch; 5 Coin Purse (3d6x5s); 6 Heirloom (Relic roll!).',
      },
    ],
  },
  {
    id: 'the_find',
    number: 'V',
    rollHint: '2d6: 9',
    name: 'The Find',
    description: 'Attacker vs Defender over an 8"×8" holding stocked with 5 treasures.',
    battleGroups: 2,
    reinforcementsRound: 'Attacker R2 / Defender R3',
    victoryTitle: 'Claim Treasure (4+ Victory Marks)',
    victoryRules: [
      'Defender cannot pick up treasure until Round 3.',
      'End of round, holding more treasure scores 1 victory mark. 4+ marks wins.',
    ],
    bonusExperience: '+10 Escaping with Treasure per fighter.',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'On Fire',
        description:
          'Round 3+ roll d6: 4+ Smouldering -> Blaze (d3 dmg passing through holding) -> Inferno (4+ destroys treasures).',
      },
      {
        roll: '2',
        name: 'Defiant Stand',
        description: "Defender's warband does not take Flee tests this battle.",
      },
      {
        roll: '3',
        name: 'Barricaded Holdout',
        description: 'Defender rolls d3 and places that many <=5" wall pieces on the holding edge.',
      },
      {
        roll: '4',
        name: 'Stragglers',
        description: "When making reinforcement rolls, rolls of 3 are 'Delayed' instead of 'Arrival'.",
      },
      {
        roll: '5',
        name: 'Surrounded on All Sides',
        description:
          'Attacker deploys both battle groups within 6" of any edges; Defender can pick up treasure from Round 1.',
      },
      {
        roll: '6',
        name: "Old Debt Collector's House",
        description: '8 treasure tokens placed within 3" of holding centre instead of 5.',
      },
    ],
  },
  {
    id: 'street_of_death',
    number: 'VI',
    rollHint: '2d6: 4',
    name: 'Street of Death',
    description: 'Underdog is the Ambusher hunting a marked Leader/Champion ("the Hit").',
    battleGroups: 3,
    reinforcementsRound: 'Ambusher R2 / Defender R3',
    victoryTitle: 'Escape or Eliminate the Hit',
    victoryRules: [
      'Defender does not take Flee tests and cannot voluntarily flee.',
      'Hit finishes move within 1" of escape edge (unengaged) -> Defender wins immediately.',
      'Hit is taken out of action -> Ambushers win immediately (or if Ambushers flee -> Defender wins).',
    ],
    bonusExperience: '+20 To The Hit (if escapes) or the Hitter (who takes down the Hit).',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'Drunk as an Eel',
        description:
          'Hit starts drunk: on activation roll d6, 1-5 scatters d6" & activation ends; 6 sobers up (or upon taking damage/melee; Demons/Undead ignore).',
      },
      {
        roll: '2',
        name: 'Heavy Downpour',
        description: 'Max visibility 9", -1 Misfire (min 1). Round 2+: roll < round number ends rain.',
      },
      {
        roll: '3',
        name: 'Vow of Blood',
        description: 'Add 3 to the Hit’s Life value for this battle.',
      },
      {
        roll: '4',
        name: 'Hidden Tunnel',
        description: 'Defender places 2 tunnel tokens within 6" of each other off-street for Hit to teleport once.',
      },
      {
        roll: '5',
        name: 'Shadows Lurk Above',
        description: 'Ambusher can deploy 3"+ above floor within 12" (>9" from enemies).',
      },
      {
        roll: '6',
        name: 'Tip-off',
        description: "Both of Defender's battle groups arrive automatically at start of Round 3.",
      },
    ],
  },
  {
    id: 'ruined_halls',
    number: 'VII',
    rollHint: '2d6: 10',
    name: 'Ruined Halls',
    description: 'Four 8"×8" halls around a 12"×12" courtyard waiting to be searched and claimed.',
    battleGroups: 3,
    reinforcementsRound: 'Round 2',
    victoryTitle: 'Claim the Halls (8+ Victory Marks)',
    victoryRules: [
      'Searching: First time a fighter finishes activation inside an unsearched hall, roll on the Twist search table.',
      'Round 2+: End of round, score 1 mark per hall controlled (more friendly fighters wholly within than enemy). 8+ marks (not tied) wins.',
    ],
    bonusExperience: '+5 Searching a Hall per hall searched.',
    twistDie: 'd3',
    twists: [
      {
        roll: '1',
        name: 'Plague Hospice',
        description:
          'Search d6: 1-3 Infested with Rot (+1 Black Rot in Step 2); 4-5 Blackrose Balm token; 6 Blackrose Candle token.',
      },
      {
        roll: '2',
        name: "Alchemist's Estate",
        description:
          'Search d6: 1 Poison Trap (Willpower test or Poison); 2 Stripped Hall; 3-5 Mundane; 6 Hidden Vault (+1 mark/round & winner +1 Curiosity roll).',
      },
      {
        roll: '3',
        name: 'Guild Hall',
        description:
          'Search d6: 1 Blackpowder Storage (+1 mark/round, Blast/Flame/Misfire 2d6 10+ explodes d6 dmg); 2 Stripped; 3 Mundane; 4-5 Treasure Chamber; 6 Guildmaster Office (+1 mark/round & winner 2d6x5s).',
      },
    ],
  },
  {
    id: 'burn_the_witch',
    number: 'VIII',
    rollHint: '2d6: 2-3',
    name: 'Burn the Witch',
    description:
      'One warband (Ritualist) guards a burning pyre in the town square while the Disruptor seeks to extinguish or break the ritual.',
    battleGroups: 3,
    reinforcementsRound: 'Disruptor R2 / Ritualist R3',
    victoryTitle: 'Pyre Burn Score 25+ (Ritualist) or Control Pyre (Disruptor)',
    victoryRules: [
      'Ritualist picks 1 Ritual Master (Priest/Wizard if possible; no other Leaders/Champs in their battle group).',
      'End of round (before pyre roll): if no Ritualist within 3" of pyre and 1+ Disruptor within 3", Disruptor wins!',
      'Pyre Roll: Ritualist rolls d6 and adds to Burn Score (re-roll if Ritual Master within 3" unengaged). At 25+, Ritualist wins!',
    ],
    bonusExperience: 'Winner Campaign Reward: Disruptor (free Wizard/Priest Champ or 2d6×10s); Ritualist (remove all Black Rot or +50 XP to Ritual Master).',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'Howling Winds',
        description:
          'Max 12" range for ranged attacks. Round 2+: roll d6 at start of round; on 6 wind lulls for that round.',
      },
      {
        roll: '2',
        name: 'Blade in the Dark',
        description:
          'During deployment, Ritualist can set up 1 fighter anywhere touching terrain outside the town square, starting Hidden.',
      },
      {
        roll: '3',
        name: 'Pails of Water',
        description:
          'Place well 3"-6" from square. Disruptors touching it pick up a pail (treasure token worth 0s); throw within 1" of pyre (unengaged) to reduce Burn Score by d3 (min 1).',
      },
      {
        roll: '4',
        name: 'The Curious Corpse',
        description:
          'Place 0s treasure token 12" in a random direction from centre. Warband claiming it at battle end rolls once on the Curiosity table.',
      },
      {
        roll: '5',
        name: 'Red Moon Rises',
        description: 'Add 1 to the Attacks value of all melee weapons this battle.',
      },
      {
        roll: '6',
        name: 'The Witch Speaks',
        description:
          'Round 3+: Disruptor rolls d6 at start of round; on 6, witch casts a random spell from a Disruptor faction lore (pyre is caster position).',
      },
    ],
  },
  {
    id: 'rumours_of_relics',
    number: 'IX',
    rollHint: '2d6: 11-12',
    name: 'Rumours of Relics',
    description:
      'Two vaults lie in the ruins; underdog rolls 3 Relics, discards 1 false rumour, and both warbands race to claim and open the vaults.',
    battleGroups: 2,
    reinforcementsRound: 'Round 2 (>12" from vaults)',
    victoryTitle: 'Claim & Open Vaults (10+ Victory Marks)',
    victoryRules: [
      'Round 2+, end of round: claim vault if you have more non-Beast fighters within 3" (warband claiming a vault skips Flee tests).',
      'Open claimed vault on d6 + friendly non-Beasts - enemy non-Beasts >= 6 (1-2 Empty, 3-4 1st Rumour, 5-6 2nd Rumour).',
      'Score 1 VM per unopened claimed vault, 3 VM per claimed vault with a relic. 10+ VM (not tied) wins.',
    ],
    bonusExperience: '+5 Opening a Vault (each fighter within 3" of a claimed vault when opened).',
    twistDie: 'd6',
    twists: [
      {
        roll: '1',
        name: 'Dead of Night',
        description: 'Max visibility is 9".',
      },
      {
        roll: '2',
        name: 'Arcane Wards',
        description: 'Each failed attempt to open a vault deals 1 damage to every fighter within 3" of it.',
      },
      {
        roll: '3',
        name: 'Vault Keys',
        description:
          'Each player places 1 key token (0s) within 6" of centre. Cannot attempt to open a vault unless a friendly fighter within 3" carries a key.',
      },
      {
        roll: '4',
        name: 'First to Arrive',
        description: 'During deployment, underdog sets up their battle group wholly within 12" of entry point instead of 6".',
      },
      {
        roll: '5',
        name: 'Eldritch Storm',
        description: '+1 to casting rolls this battle. Every miscast is automatically Arcane Explosion (do not roll on table).',
      },
      {
        roll: '6',
        name: 'Riches Galore',
        description: 'Each vault has 3 treasure tokens placed within 3" of it (players alternate placing, underdog first).',
      },
    ],
  },
];

export const HOLDINGS: HoldingTemplate[] = [
  {
    id: 'ruined_hovel',
    roll: '11-16',
    name: 'Ruined Hovel',
    description: 'A burnt out husk of a building with a few scraps of worth.',
    incomeFormula: 'd6 silver',
    isRansack: false,
  },
  {
    id: 'rat_catchers_shack',
    roll: '21-22',
    name: "Rat-catcher's Shack",
    description: 'Abandoned shack where rat-catchers hid their coin.',
    incomeFormula: '2d6+10 silver (Ransack)',
    isRansack: true,
  },
  {
    id: 'intact_town_house',
    roll: '23-24',
    name: 'Intact Town House',
    description: 'Windows and doors still barred with valuables inside.',
    incomeFormula: '3d6+10 silver (Ransack)',
    isRansack: true,
  },
  {
    id: 'dilapidated_guild_shoppe',
    roll: '25-26',
    name: 'Dilapidated Guild Shoppe',
    description: 'Hidden storeroom beneath a trap door.',
    incomeFormula: '2d6x5 silver + 1 Curiosity roll (Ransack)',
    isRansack: true,
  },
  {
    id: 'burnt_down_smithy',
    roll: '31-32',
    name: 'Burnt Down Smithy',
    description: 'Charred rubble hiding metal and weapons.',
    incomeFormula: '2d6x5 silver + d6 (1-2 d3 Daggers, 3-4 d3 Shields, 5-6 d3 Swords) (Ransack)',
    isRansack: true,
  },
  {
    id: 'old_tavern',
    roll: '33-34',
    name: 'Old Tavern',
    description: 'Stash of spirits and wines ready to be sold or drunk.',
    incomeFormula: '3d6+20 silver (Ransack)',
    isRansack: true,
    specialRule: {
      name: 'Drink Deep',
      description: 'When ransacked, every fighter in your warband earns +5 bonus XP.',
    },
  },
  {
    id: 'moneylenders_house',
    roll: '35',
    name: "Moneylender's House",
    description: 'Unopened coin chest inside the grim entrance.',
    incomeFormula: '3d6x5 silver (Ransack)',
    isRansack: true,
  },
  {
    id: 'jewelsmith',
    roll: '36',
    name: 'Jewelsmith',
    description: 'Trove of rare stones behind barricaded windows.',
    incomeFormula: '3d6x10 silver (Ransack)',
    isRansack: true,
  },
  {
    id: 'eel_farm',
    roll: '41',
    name: 'Eel-farm',
    description: 'Canal-side shack with cages of writhing eels.',
    incomeFormula: 'd6x5 silver',
    isRansack: false,
    specialRule: {
      name: 'Run Dry',
      description: 'If the income d6 roll is 1, after collecting, becomes a Ruined Hovel.',
    },
  },
  {
    id: 'tainted_well',
    roll: '42',
    name: 'Tainted Well',
    description: 'Brackish foul water for the desperate.',
    incomeFormula: '3d6 silver',
    isRansack: false,
    specialRule: {
      name: 'Drink Unclean Waters',
      description: 'Once in Step 6, a fighter can remove 1 temporary injury but gains 1 Black Rot.',
    },
  },
  {
    id: 'ruined_tower',
    roll: '43',
    name: 'Ruined Tower',
    description: 'High vantage point overlooking the City.',
    incomeFormula: 'None',
    isRansack: false,
    specialRule: {
      name: 'Spy the City',
      description: 'Grants 1 exploration re-roll when exploring the City.',
    },
  },
  {
    id: 'collapsed_mine',
    roll: '44',
    name: 'Collapsed Mine',
    description: 'Tunnels with veins of tin, copper and lead.',
    incomeFormula: 'd6x5 silver',
    isRansack: false,
    specialRule: {
      name: 'Depleted',
      description: 'If the income d6 roll is 1, after collecting, this holding is removed.',
    },
  },
  {
    id: 'leechmonger',
    roll: '45',
    name: 'Leechmonger',
    description: 'Canal peddler offering coin and jars of leeches for protection.',
    incomeFormula: '10 silver + 1 Jar of Canal Leeches',
    isRansack: false,
  },
  {
    id: 'drawbridge_crossing',
    roll: '46',
    name: 'Drawbridge Crossing',
    description: 'Toll bridge spanning one of the canals.',
    incomeFormula: 'd3x5 silver',
    isRansack: false,
  },
  {
    id: 'old_cemetery',
    roll: '51',
    name: 'Old Cemetery',
    description: 'Ancient graves safe to dig through.',
    incomeFormula: '3d6 silver',
    isRansack: false,
    specialRule: {
      name: 'Grave Digging',
      description: "If you roll one or more 6's on income dice, roll once on the Curiosity Table.",
    },
  },
  {
    id: 'herbalists_shoppe',
    roll: '52',
    name: "Herbalist's Shoppe",
    description: 'Cluttered apothecary supplying healing potions.',
    incomeFormula: '12 silver + 1 Healing Tonic',
    isRansack: false,
  },
  {
    id: 'salt_cellar',
    roll: '53',
    name: 'Salt Cellar',
    description: 'Storehouse lined with barrels of precious salt.',
    incomeFormula: 'd6x5 silver',
    isRansack: false,
  },
  {
    id: 'auction_house',
    roll: '54',
    name: 'Auction House',
    description: 'Outer district auctioneer fetching higher prices for treasures.',
    incomeFormula: 'd3x5 silver',
    isRansack: false,
    specialRule: {
      name: '"Going, Going, Gone"',
      description: 'When selling a Curiosity +d6 silver; when selling a Relic +2d6 silver.',
    },
  },
  {
    id: 'insidious_alchemist',
    roll: '55',
    name: 'Insidious Alchemist',
    description: 'Unscrupulous brewer of tonics and fire.',
    incomeFormula: '10 silver + d6 (1 nothing, 2 Speed, 3 Strength, 4 Fortitude, 5 Blinding Powder, 6 Alchemist Fire)',
    isRansack: false,
  },
  {
    id: 'catacombs_tunnel',
    roll: '56',
    name: 'Catacombs Tunnel',
    description: 'Mapped tunnel network beneath the streets.',
    incomeFormula: 'd6 silver',
    isRansack: false,
    specialRule: {
      name: 'Arrival by Tunnel',
      description: 'Once per battle on Outflank roll, set up anywhere on floor >6" from enemies.',
    },
  },
  {
    id: 'saints_well',
    roll: '61',
    name: "Saint's Well",
    description: 'Blessed spring watched by a Saint statue.',
    incomeFormula: '3d6+10 silver',
    isRansack: false,
    specialRule: {
      name: 'Drink Pure Waters / The Water Blackens',
      description:
        'Step 6: 1 fighter removes 1 temporary injury. If income 3d6 is a triple, becomes Tainted Well.',
    },
  },
  {
    id: 'blackdrop_widow',
    roll: '62',
    name: 'Blackdrop Widow',
    description: 'Venomous shop paying protection in coin and poison.',
    incomeFormula: '15 silver + d3 Vials of Poison',
    isRansack: false,
  },
  {
    id: 'merchants_warehouse',
    roll: '63',
    name: "Merchant's Warehouse",
    description: 'Canal storehouse packed with cloth and spices.',
    incomeFormula: '2d6x5 silver',
    isRansack: false,
    specialRule: {
      name: 'Discovered',
      description: 'If the 2d6 income roll is a double, after collecting, becomes a Ruined Hovel.',
    },
  },
  {
    id: 'ye_olde_curiosity_shoppe',
    roll: '64',
    name: 'Ye Olde Curiosity Shoppe',
    description: 'Dusty antiques shop with a blind proprietor.',
    incomeFormula: '20 silver + 1 Curiosity roll',
    isRansack: false,
  },
  {
    id: 'silver_mine',
    roll: '65',
    name: 'Silver Mine',
    description: 'Deep mountain mine requiring an initial investment for workers.',
    incomeFormula: '3d6x5 silver (requires 10s workers hired)',
    isRansack: false,
    specialRule: {
      name: 'Hiring Workers / Collapse',
      description:
        'Pay 10s once in Step 6 to activate income from next aftermath. Triple on 3d6 turns it into Collapsed Mine.',
    },
  },
  {
    id: 'wizards_tower',
    roll: '66',
    name: "Wizard's Tower",
    description: 'Arcane tower sealed by 3 powerful wards.',
    incomeFormula: 'None (Relic on clearing 3 wards)',
    isRansack: false,
    specialRule: {
      name: 'The Trials of the Tower',
      description:
        'Starts with 3 wards. Step 6: send Leader/Champion to test Willpower; pass removes 1 ward, fail = Injury roll. At 0 wards, roll on Relic table & becomes Ruined Tower.',
    },
  },
];

export const INJURY_TABLE: InjuryTemplate[] = [
  {
    id: 'killed',
    roll: '11-15',
    name: 'Killed',
    isInjuryFlag: false,
    description: 'The fighter is killed and removed from warband (wargear is lost).',
    statMod: { killed: true },
  },
  {
    id: 'gut_wound',
    roll: '16',
    name: 'Gut Wound',
    isInjuryFlag: true,
    description: "[Injury] Halve the fighter's Life value (rounding up).",
    statMod: { halveLife: true },
  },
  {
    id: 'blinded_in_one_eye',
    roll: '21',
    name: 'Blinded In One Eye',
    isInjuryFlag: true,
    description: "[Injury] The fighter's Bow value is reduced by 1 (e.g. 4+ becomes 5+).",
    statMod: { bowPenalty: 1 },
  },
  {
    id: 'fractured_arm',
    roll: '22',
    name: 'Fractured Arm',
    isInjuryFlag: true,
    description: "[Injury] The fighter's Blade value is reduced by 1 (e.g. 4+ becomes 5+).",
    statMod: { bladePenalty: 1 },
  },
  {
    id: 'broken_leg',
    roll: '23',
    name: 'Broken Leg',
    isInjuryFlag: true,
    description: "[Injury] Halve the fighter's Move value (rounding up).",
    statMod: { halveMove: true },
  },
  {
    id: 'head_injury',
    roll: '24',
    name: 'Head Injury',
    isInjuryFlag: true,
    description: "[Injury] Halve the fighter's Initiative value (rounding up).",
    statMod: { halveInitiative: true },
  },
  {
    id: 'frayed_nerves',
    roll: '25',
    name: 'Frayed Nerves',
    isInjuryFlag: true,
    description: "[Injury] Halve the fighter's Willpower value (rounding up).",
    statMod: { halveWillpower: true },
  },
  {
    id: 'chronic_black_rot',
    roll: '26',
    name: 'Chronic Black Rot',
    isInjuryFlag: false,
    description: 'The fighter gains 2 levels of Black Rot (4 levels = killed).',
    statMod: { blackRot: 2 },
  },
  {
    id: 'black_rot',
    roll: '31-46',
    name: 'Black Rot',
    isInjuryFlag: false,
    description: 'The fighter gains 1 level of Black Rot (4 levels = killed).',
    statMod: { blackRot: 1 },
  },
  {
    id: 'full_recovery',
    roll: '51-65',
    name: 'Full Recovery',
    isInjuryFlag: false,
    description: 'Unconscious with minor bruises. Makes a full recovery.',
  },
  {
    id: 'heroic_escape',
    roll: '66',
    name: 'Heroic Escape',
    isInjuryFlag: false,
    description: 'Full recovery + earns 10 bonus experience in Step Three.',
    statMod: { bonusExp: 10 },
  },
];

export const RANK_THRESHOLDS = [
  { rank: 1, min: 0, max: 6 },
  { rank: 2, min: 7, max: 12 },
  { rank: 3, min: 13, max: 19 },
  { rank: 4, min: 20, max: 29 },
  { rank: 5, min: 30, max: 39 },
  { rank: 6, min: 40, max: 49 },
  { rank: 7, min: 50, max: 59 },
  { rank: 8, min: 60, max: 79 },
  { rank: 9, min: 80, max: 99 },
  { rank: 10, min: 100, max: 119 },
  { rank: 11, min: 120, max: 139 },
  { rank: 12, min: 140, max: 159 },
  { rank: 13, min: 160, max: 179 },
  { rank: 14, min: 180, max: 199 },
  { rank: 15, min: 200, max: 239 },
  { rank: 16, min: 240, max: 279 },
  { rank: 17, min: 280, max: 319 },
  { rank: 18, min: 320, max: 359 },
  { rank: 19, min: 360, max: 399 },
  { rank: 20, min: 400, max: 99999 },
];

export const ADVANCEMENT_TABLE = [
  { roll: '1', name: 'Wits', description: 'Increase Initiative OR Willpower by 1.' },
  { roll: '2', name: 'Speed', description: 'Increase Move value by 1".' },
  { roll: '3-4', name: 'Constitution', description: 'Increase Life value by 1.' },
  {
    roll: '5',
    name: 'Combat Prowess',
    description: 'Increase Blade OR Bow value by 1 (max 2+).',
  },
  {
    roll: '6',
    name: 'Fated',
    description:
      'Pick 1: New Skill, OR Signature Spell (if Wizard/Priest), OR any other result on this table.',
  },
];

export const EXPLORATION_EVENTS = [
  {
    roll: '11-13',
    name: 'Danger Lies Ahead...',
    description:
      'Confront Head On (roll d6 per fighter, >=15 = +5 XP each; else 1-2 injury roll), Sneak Past (d6 >= party size = Curiosity; else 1 = injury), or Turn Back.',
  },
  {
    roll: '14',
    name: 'Dead-end',
    description: 'The trail goes cold. Return empty handed.',
  },
  {
    roll: '15-16',
    name: 'Crossroads',
    description:
      'Split scouting party into 2 equal groups and make a new exploration roll for each (ignore further Crossroads).',
  },
  {
    roll: '21-36',
    name: 'A Curious Find',
    description: 'Roll once on the Curiosity table.',
  },
  {
    roll: '41',
    name: 'Swarm of Rats',
    description:
      'Verminkin re-roll. Otherwise roll d6 per fighter: 1 Injury roll; 2-3 +1 Black Rot; 4+ +10 XP.',
  },
  {
    roll: '42-43',
    name: 'A Shallow Grave',
    description:
      'Exhume (+1 if Priest in party): 1-2 all +1 Black Rot; 3-5 d6x5s; 6+ 2d6x5s + Curiosity. Or Turn Back.',
  },
  {
    roll: '44',
    name: 'Quiet Night',
    description: 'Return empty handed.',
  },
  {
    roll: '45-46',
    name: 'Leech Pools',
    description:
      'Bathe (remove 1 Black Rot from each fighter in party) OR Harvest (d6 per non-Beast: 4+ = 1 Jar of Canal Leeches).',
  },
  {
    roll: '51-52',
    name: 'The Belfry',
    description:
      '1 non-Beast scales tower: roll d6 (1 = injury roll; 2+ add Initiative = Climbing Score): 6+ d6x2s; 8+ extra exploration roll; 10+ Curiosity roll.',
  },
  {
    roll: '53-54',
    name: 'A Hidden Stash',
    description: 'Find 2d6x5 silver + roll once on the Curiosity table.',
  },
  {
    roll: '55-56',
    name: 'Secluded Holding',
    description: 'Roll on Holdings Table (re-roll 11-16) and take control of that holding.',
  },
  {
    roll: '61',
    name: 'Hunted in Darkness...',
    description:
      'Order party and roll d6 one by one: on 1 that fighter is Killed (Lost in the Dark) and stop rolling.',
  },
  {
    roll: '62-64',
    name: 'A Treasure Hoard',
    description: 'Find d6x5 silver for each non-Beast fighter in the scouting party.',
  },
  {
    roll: '65',
    name: 'Hallowed Ground',
    description:
      'Roll d6: 1-2 6d6s; 3-5 2d6s + Curiosity; 6 d6x5s + Relic. Then: Take Sanctuary (Guild: 4+ cure 1 injury/Rot), Exhume Graves (Death Covens: 6 = free Skeleton/Zombie), or Desecrate (+10 XP Leader/Champ, +d6 XP others).',
  },
  {
    roll: '66',
    name: 'Into the Catacombs...',
    description:
      'Roll d6 repeatedly summing total until 1 or >=10 (Leader re-rolls first 1): 1 Ghouls (1-3 injury, 4+ +10 XP); 3 Water (1-3 +1 Black Rot); 4-5 Empty; 6-9 d6x5s + Curiosity; 10+ 2d6x5s + Relic.',
  },
];

export const CURIOSITIES_TABLE = [
  { roll: '11', id: 'st_spoon', name: 'Blackened Silver Spoon', value: 'd6s', kind: 'stash' as const },
  { roll: '12', id: 'st_pocketwatch', name: 'Broken Von Zikmund Pocketwatch', value: '2d6s', kind: 'stash' as const },
  { roll: '13', id: 'st_statuette', name: 'Bronze Saint Statuette', value: '3d6s', kind: 'stash' as const },
  { roll: '14', id: 'st_amber', name: 'Amber Pendant', value: 'd6x5s', kind: 'stash' as const },
  { roll: '15', id: 'st_tankard', name: 'Pewter Tankard with Silver Lid', value: '2d6x5s', kind: 'stash' as const },
  { roll: '16', id: 'st_locket', name: 'Silver Locket', value: '3d6x5s', kind: 'stash' as const },
  { roll: '21-26', id: 'st_leeches', name: 'Jar of Canal Leeches (units = qty)', value: 'd6s each', kind: 'leeches' as const },
  { roll: '31-36', id: 'cur_healing_tonic', name: 'Healing Tonic (units = qty)', value: 'd6s each', kind: 'item' as const },
  { roll: '41', id: 'cur_tonic_speed', name: 'Tonic of Speed', value: '2d6s', kind: 'item' as const },
  { roll: '42', id: 'cur_tonic_strength', name: 'Tonic of Strength', value: '2d6s', kind: 'item' as const },
  { roll: '43', id: 'cur_tonic_steady_aim', name: 'Tonic of Steady Aim', value: '2d6s', kind: 'item' as const },
  { roll: '44', id: 'cur_tonic_fortitude', name: 'Tonic of Fortitude', value: '2d6s', kind: 'item' as const },
  { roll: '45', id: 'cur_tonic_mind', name: 'Tonic of Mind', value: '2d6s', kind: 'item' as const },
  { roll: '46', id: 'cur_tonic_levitation', name: 'Tonic of Levitation', value: '2d6s', kind: 'item' as const },
  { roll: '51', id: 'cur_book_funeral_rites', name: 'Book of Funeral Rites', value: '2d6s', kind: 'item' as const },
  { roll: '52', id: 'cur_gunsmiths_kit', name: "Gunsmith's Kit", value: '2d6s', kind: 'item' as const },
  { roll: '53', id: 'st_physicians_kit', name: "Physician's Kit", value: '2d6s', kind: 'stash' as const },
  { roll: '54', id: 'cur_blinding_powder', name: 'Blinding Powder', value: '2d6s', kind: 'item' as const },
  { roll: '55', id: 'cur_vial_of_poison', name: 'Vial of Poison', value: 'd6s', kind: 'item' as const },
  { roll: '56', id: 'st_blackrose_balm', name: 'Blackrose Balm', value: '3d6s', kind: 'stash' as const },
  { roll: '61', id: 'cur_writ_of_sorcery', name: 'Writ of Sorcery', value: '3d6s', kind: 'item' as const },
  { roll: '62', id: 'cur_ivory_memento_mori', name: 'Ivory Memento Mori', value: '3d6s', kind: 'item' as const },
  { roll: '63', id: 'cur_alchemists_fire', name: "Alchemist's Fire", value: '3d6s', kind: 'item' as const },
  { roll: '64', id: 'st_treasure_map', name: 'Treasure Map', value: '2d6x5s', kind: 'stash' as const },
  { roll: '65', id: 'cur_dwarven_bomb', name: 'Dwarven Bomb', value: '4d6s', kind: 'item' as const },
  { roll: '66', id: 'cur_etched_silver_bullets', name: 'Etched Silver Bullets', value: 'd6s/bullet', kind: 'item' as const },
];

export const RELICS_TABLE = [
  { roll: '11-12', id: 'rel_saint_tricksters_charm', name: "Saint Trickster's Charm", cost: 15, kind: 'item' as const },
  { roll: '13-14', id: 'rel_enchanted_coin_purse', name: 'Enchanted Coin Purse', cost: 15, kind: 'item' as const },
  { roll: '15-16', id: 'rel_von_zikmund_pocketwatch', name: 'Von Zikmund Pocketwatch', cost: 20, kind: 'item' as const },
  { roll: '21-22', id: 'rel_ring_of_roses', name: 'Ring of Roses', cost: 25, kind: 'item' as const },
  { roll: '23-24', id: 'rel_pilgrims_eye', name: "Pilgrim's Eye", cost: 25, kind: 'item' as const },
  { roll: '25-26', id: 'rel_saint_restorias_charm', name: "Saint Restoria's Charm", cost: 25, kind: 'item' as const },
  { roll: '31-32', id: 'st_dwarven_whetstone', name: 'Dwarven Whetstone', cost: 30, kind: 'stash' as const },
  { roll: '33-34', id: 'st_blackrose_candle', name: 'Blackrose Candle', cost: 30, kind: 'stash' as const },
  { roll: '35-36', id: 'rel_peculiar_flask', name: 'Peculiar Flask', cost: 20, kind: 'item' as const },
  { roll: '41', id: 'rel_deepwood_boots', name: 'Deepwood Boots', cost: 15, kind: 'item' as const },
  { roll: '42', id: 'rel_saint_fortunas_charm', name: "Saint Fortuna's Charm", cost: 25, kind: 'item' as const },
  { roll: '43', id: 'rel_banner_lost_souls', name: 'Banner of Lost Souls', cost: 40, kind: 'item' as const },
  { roll: '44', id: 'rel_golden_newt', name: 'Golden Newt', cost: 35, kind: 'item' as const },
  { roll: '45', id: 'rel_shield_of_thorns', name: 'Shield of Thorns', cost: 20, kind: 'item' as const },
  { roll: '46', id: 'rel_iron_ward', name: 'Iron Ward', cost: 50, kind: 'item' as const },
  { roll: '51', id: 'relic_duelling_pistol', name: 'Heirloom Duelling Pistol', cost: 30, kind: 'ranged' as const },
  { roll: '52', id: 'relic_poison_quiver', name: 'Poison Quiver & Bow', cost: 35, kind: 'ranged' as const },
  { roll: '53', id: 'relic_repeater_crossbow', name: 'Repeater Crossbow', cost: 40, kind: 'ranged' as const },
  { roll: '54', id: 'relic_poison_needle', name: 'Poison Needle', cost: 25, kind: 'melee' as const },
  { roll: '55', id: 'relic_dwarven_axe', name: 'Dwarven Axe', cost: 30, kind: 'melee' as const },
  { roll: '56', id: 'relic_nobles_rapier', name: "Noble's Rapier (Relic)", cost: 40, kind: 'melee' as const },
  { roll: '61', id: 'relic_black_flail', name: 'Black Flail', cost: 45, kind: 'melee' as const },
  { roll: '62', id: 'relic_headsman_axe', name: "Headsman's Axe", cost: 60, kind: 'melee' as const },
  { roll: '63', id: 'relic_halberd_city', name: 'Halberd of the City', cost: 50, kind: 'melee' as const },
  { roll: '64-66', id: 'relic_legendary_blade', name: 'Legendary Blade', cost: 80, kind: 'melee' as const },
];

export const STASH_ITEM_DETAILS: Record<
  string,
  { name: string; costFormula: string; fixedCost?: number; rules: string; isRelic?: boolean }
> = {
  st_spoon: { name: 'Blackened Silver Spoon', costFormula: 'd6s', rules: 'Stash Item. No use except to be sold.' },
  st_pocketwatch: { name: 'Broken Von Zikmund Pocketwatch', costFormula: '2d6s', rules: 'Stash Item. No use except to be sold.' },
  st_statuette: { name: 'Bronze Saint Statuette', costFormula: '3d6s', rules: 'Stash Item. No use except to be sold.' },
  st_amber: { name: 'Amber Pendant', costFormula: 'd6x5s', rules: 'Stash Item. No use except to be sold.' },
  st_tankard: { name: 'Pewter Tankard with Silver Lid', costFormula: '2d6x5s', rules: 'Stash Item. No use except to be sold.' },
  st_locket: { name: 'Silver Locket', costFormula: '3d6x5s', rules: 'Stash Item. No use except to be sold.' },
  st_physicians_kit: {
    name: "Physician's Kit",
    costFormula: '2d6s',
    rules: 'Stash Item. Use after making an injury roll for a friendly fighter to re-roll it.',
  },
  st_blackrose_balm: {
    name: 'Blackrose Balm',
    costFormula: '3d6s',
    rules: 'Stash Item. Step 6: Pick a fighter with a temporary injury, roll d6: 2+ removes it.',
  },
  st_treasure_map: {
    name: 'Treasure Map',
    costFormula: '2d6x5s',
    rules: 'Stash Item. Use when exploring: roll d6 (1 forgery/nothing, 2+ 3d6x5s + 1 Relic roll).',
  },
  st_dwarven_whetstone: {
    name: 'Dwarven Whetstone',
    costFormula: '30s',
    fixedCost: 30,
    isRelic: true,
    rules: 'Relic Stash Item. Start of battle: pick 1 friendly melee weapon, roll d6 (1 wears out; 2+ +1 Rend for battle).',
  },
  st_blackrose_candle: {
    name: 'Blackrose Candle',
    costFormula: '30s',
    fixedCost: 30,
    isRelic: true,
    rules: 'Relic Stash Item. Step 6: Pick a fighter with ANY injury (even permanent), roll d6: 2+ removes it.',
  },
};

export const MISFIRE_TABLE = [
  { roll: '1', name: 'Backfire', description: 'Fighter suffers d3 damage. Weapon cannot be used again this battle.' },
  { roll: '2', name: 'Clogged', description: 'Weapon cannot be used again this battle.' },
  { roll: '3-6', name: 'Flash-in-the-Pan', description: 'Attack misses as normal.' },
];

export const MISCAST_TABLE = [
  {
    roll: '2',
    name: 'Inferno of Sorcery',
    description: 'Spell fails & caster immediately taken down. Centre Blast template on caster: all others suffer d6 damage.',
  },
  {
    roll: '3-5',
    name: 'Arcane Explosion',
    description: 'Spell fails. Centre Blast template on caster: all fighters within suffer d3 damage.',
  },
  {
    roll: '6-7',
    name: 'Drained Magic',
    description: 'Spell fails. Caster cannot use Arcane Actions for the rest of the battle.',
  },
  {
    roll: '8+',
    name: 'Uncontrolled Burst of Power',
    description: 'Caster suffers d3 damage; if not taken down, spell is critically cast!',
  },
];

export const UNDERDOG_BONUS_TABLE = [
  { roll: '1', name: 'On Your Own...', description: 'No bonus.' },
  { roll: '2', name: 'Whispers and Spies', description: 'Re-roll reinforcement rolls for friendly fighters this battle.' },
  { roll: '3', name: 'A Poison Package', description: 'Receive d3 Vials of Poison (equip immediately or place in stash).' },
  {
    roll: '4',
    name: 'A Tincture of Choice',
    description: 'Pick 1 Wondrous Tonic (Speed, Strength, Steady Aim, Fortitude, Mind, or Levitation).',
  },
  {
    roll: '5',
    name: 'Silver Bounty',
    description: 'Step 5: +d6s per enemy taken down, +25s per enemy killed in aftermath.',
  },
  {
    roll: '6',
    name: 'The Hidden Holding',
    description: 'Roll secret d66 Holding; if you win and pick Seize the Prize, claim this holding instead.',
  },
];
