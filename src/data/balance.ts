/** All tunable numbers in one place. Change here, then run `npm test`. */
export const BALANCE = {
  spotsPerHouse: 10,
  /** How many spots the killer clears on an average night (before his habit). */
  clearCount: 7,
  /** Checks per night, nights 1..5: the longer the case drags on, the more thorough he gets. */
  clearByNight: [6, 7, 7, 8, 8] as const,
  /** His habit changes how many spots he checks: the pedant is thorough, the brawler rushes. */
  habitChecks: { pedant: 1, brawler: -1, sadist: 0, returner: 1, arson: -1 } as const,
  /** Random per-spot weight, 0..noiseMax, so the same traits don't give the same order. */
  noiseMax: 25,
  senseBonus: 50,
  /** Fear makes him leave a spot for last — not never. */
  phobiaPenalty: -40,
  toolBonus: 30,
  nearDoorCount: 3,

  maxNights: 5,
  /** Phase lengths, seconds: recon (quiet), the door (he comes up — hide). */
  reconSeconds: 12,
  hideSeconds: 10,
  /** When signs at the door are heard, seconds into the door phase. */
  rumorTimes: [0.4, 3, 5.5] as const,
  uvChargesPerNight: 1,
  suspectCount: 8,
  /**
   * Papers in the houses (Part 35), one per night: alibis (his double first), a hint at him and a
   * false lead. Plus a second find per house (Part 47): `fearNotes` notes that give away someone's fear.
   * `doubleChance`: someone on the board has his very senses, habits and fear.
   * `plainChance`: he comes without a robe — an amateur, and the hunt shows whether a man or a woman.
   */
  evidence: { alibis: 2, trueHints: 1, falseHints: 1, fearNotes: 5, doubleChance: 0.5, plainChance: 0.35 },
  /**
   * The day (Part 39): what an interrogation turns up. An innocent proves where he was
   * (a record with a time on it) with `provenChance`, tells a story nobody can check with
   * `storyChance`, otherwise has no alibi at all. The killer never proves it: he tells a story
   * with `killerStoryChance`, otherwise has no alibi — so neither "a story" nor "no alibi" is a tell.
   * A search of an innocent's place backs his story with `storyProofChance` (or, if he told none,
   * turns up papers with an alibi with `searchAlibiChance`); of the killer's — the weapon with `weaponChance`.
   */
  day: { provenChance: 0.4, storyChance: 0.35, killerStoryChance: 0.65, storyProofChance: 0.6, weaponChance: 0.8, searchAlibiChance: 0.3 },
  /**
   * Арчи and the archive (core/day.ts askArchive): quiet — paperwork never reaches him — but slow,
   * `perDive` requests between dives. How often a person turns out to have lived by a victim's house, and how
   * often an innocent's story the archive can't confirm turns out a lie too (people lie to the police for
   * their own reasons: an affair, debts, a night they're ashamed of).
   */
  archive: { perDive: 1, nearKiller: 0.6, nearOther: 0.25, innocentLie: 0.5 },
  /**
   * The old files' witness protocols (core/witness.ts): a murder has none (`none`), two (`two`) or one.
   * A sure witness is right `sure` of the time, an unsure one `unsure`. Under a hooded cloak a sure one
   * says he couldn't tell `cloakSure` of the time (else «a man»); an unsure one says «a man» `cloakMan`.
   * A limp: seen by a sure / unsure witness when he limps; made up by an unsure one `limpFalse`.
   */
  witness: {
    none: 0.3, two: 0.25, sure: 0.85, unsure: 0.45, cloakSure: 0.7, cloakMan: 0.7, limpSure: 0.6, limpUnsure: 0.35, limpFalse: 0.15,
    /** The photo line-up: [yes, like] for him / anyone else, by a sure / unsure witness; the rest is «no». */
    lineup: { killerSure: [0.6, 0.3], killerUnsure: [0.4, 0.35], otherSure: [0.05, 0.25], otherUnsure: [0.3, 0.4] } as Record<'killerSure' | 'killerUnsure' | 'otherSure' | 'otherUnsure', readonly [number, number]>,
  },
  /**
   * How much each day action alarms him, %: whoever it's about, it reaches him. Watching is the quietest
   * (only a fear to see), asking louder (a statement too), searching the loudest (the weapon).
   * With a perk each drops to its floor: 15 → 5, 25 → 15, 60 → 35.
   */
  noise: { watch: 15, ask: 25, search: 45, sample: 10, lineup: 5, quietWatch: 5, quietAsk: 15 },
  /** The lesson's day shows every step once: each costs this share of its noise there (core/day.ts noiseFor). */
  lessonNoise: 0.5,
  /** Alertness, %: words change at the thresholds; past `flee` he's gone at once. Panic and a returning killer start him higher. */
  alert: { thresholds: [40, 70] as const, flee: 100, perPanic: 10, revenge: 20 },
  /** Trust = stars = authority (Part 33): nights the bureau gives you for a case. Index = stars. */
  authority: [{ nights: 0 }, { nights: 4 }, { nights: 5 }, { nights: 5 }] as const,
  /** City panic 0..max: +1 per failure, -1 per proven arrest, -2 for a caught returning killer. */
  panic: { max: 5, muteFrom: 3 },
  /** A killer who got away returns this many closed cases later, nastier. */
  revenge: { dueMin: 1, dueMax: 2, reward: 1.5, extraChecks: 1 },
  /** A service (Part 34): cases in one run; finishing it pays shards. */
  service: { cases: 6, completeShards: 3 },
  /** Arrest reward by how many of his traits the evidence proves: 0, 1, 2+ (old saves, before the court). */
  proofReward: [0.3, 0.7, 1] as const,
  /**
   * «Знать ≠ доказать» (core/court.ts). How he works: gloves, how he gets in (key / pick / force).
   * The morning inspection sends `envelopes` pieces of furniture to the lab. The court's four questions
   * (core/court.ts courtOutcome): 4 — life, 3 — 15 years, 1–2 — a deal, 0 — acquitted, and he walks.
   * `reward`: the arrest's pay by answers, 0..4.
   */
  court: {
    modus: { gloves: 0.5, entry: [0.3, 0.4, 0.3] as const },
    envelopes: 2,
    /**
     * A mark re-checked years later still holds a trace (core/court.ts examine): taken by the police then
     * and kept in the store; on paper; under a lid; on a surface touched and wiped every day; on her small
     * things the family took and kept (core/lures.ts).
     */
    keepTrace: { stored: 0.85, paper: 0.8, inside: 0.6, surface: 0.35, family: 0.7 },
    /** The seized weapon keeps a victim's blood in its seams, per murder (a pedant washes it: `pedant`). */
    weaponBlood: { chance: 0.4, pedant: 0.1 },
    /**
     * The weight of the case (core/court.ts courtScore), as courts weigh evidence: what names one person
     * weighs most, what fits many weighs little. It pays the reward; for the sentence it only decides,
     * when no episode is proven, between a deal (from `plea`) and an acquittal.
     */
    weigh: { plea: 2 },
    /**
     * Every murder is an episode, proven on its own (core/court.ts episodes): one proven — 25 to life; from
     * `life` — life; from `noParole` — life with no parole. A trace alone proves nothing: it is a reason to question
     * and search; an episode needs the court's questions standing on hard proof in `corroborate` places at once.
     */
    episodes: { life: 2, noParole: 3, corroborate: 2 },
    /**
     * What each proven thing weighs. A second of the same kind (another scene, another thing of theirs)
     * adds `more`: it confirms, it doesn't name him anew.
     */
    weights: {
      alibi: 1,
      /** The archive refutes his story: he lied about where he was. */
      lie: 2,
      /** He lived or worked by a victim's house in those years. */
      near: 1,
      /** A witness of the old file picked him out of six photos, years later. */
      ident: 1,
      key: 3,
      pick: 2,
      force: 2,
      papers: 1,
      trophy: 3,
      slip: 2,
      /** A print tied to the night (core/court.ts LabResult.timed); `printSeen` — anywhere else: he has been in the house. */
      print: 4,
      printSeen: 2,
      saliva: 1,
      salivaRh: 2,
      fiber: 2,
      weapon: 3,
      /** A victim's blood on the seized weapon (her group in the old file). */
      blood: 2,
      more: 1,
    },
    /** The pay for the right arrest, and +`perWeight` of it for every point of weight. */
    pay: { base: 500, perSaved: 125, perWeight: 0.1 },
    /**
     * A warrant (core/warrant.ts) weighs its grounds, never counts them: a sample that matched a trace or a
     * slip of what only the man who was there knows signs alone; a paper needs something more; no alibi and
     * a trace from a scene only add; so do a lie the archive caught and the years he lived by a victim. `need` — the weight he signs at (`friendly` — a judge you know).
     * Without something that ties the person to the case he never signs. A refusal costs nothing.
     */
    warrant: { sample: 3, slip: 3, paper: 2, alibi: 1, lie: 2, near: 1, ident: 1, trace: 1, need: 3, friendly: 2 },
    /**
     * The interrogation room: an innocent lets you in without a warrant this often (he never does);
     * each paper shown costs `press`% (now he knows what you have), at most `shows` a visit; he lets
     * slip what only the man who was there knows with `slip`, `slipHard` when the paper is about him.
     */
    room: { consent: 0.5, press: 10, shows: 2, slip: 0.25, slipHard: 0.6 },
    /**
     * A search of his home (only in the day: the arrest takes the case as it stands) finds each thing he
     * kept with `keep - alert% × keepPerAlert`, never below `keepMin`: an alarmed man gets rid of the
     * weapon and the things first.
     */
    keep: 0.95,
    keepPerAlert: 0.005,
    keepMin: 0.3,
  },
  /** Signs heard at the door each night (Part 36): part of him, never the whole profile. */
  doorSigns: 2,
  /** Chance a sign at the door is heard right. */
  rumorTruth: 0.85,
  /** Observations after surviving the purge / after being killed in a spot (caught in the open: none). */
  observationsAlive: 5,
  observationsDead: 1,
  /** Chance a survivor notices his habit tonight. */
  habitObservationChance: 0.6,
  /**
   * He's inside (Part 37): the weapon in his hand, and his shape for sure, are seen only this close to
   * your spot (tiles from it) and only in light (core/sight.ts).
   */
  sightRange: 5,
  /** Traces found on the morning inspection (survivors only). */
  morningTraces: 2,
  /**
   * Things about the house that may catch his eye on his way (core/lures.ts): how many a house has, the chance
   * a picture hangs crooked / a chair stands pulled out, the chance he handles one of his own that lies on his
   * way (at most `touches` a night) and that he stops and only looks at any one (at most `looks`).
   */
  lures: { count: [6, 7] as const, askew: 0.5, touch: 0.75, touches: 2, look: 0.15, looks: 1 },
  /** Seconds to search one spot for evidence (the clock keeps running). */
  searchSeconds: 2.5,

  /**
   * The arsonist (fire.ts). Time is counted in ticks: one tick = one tile he walks.
   * Fire takes `step` ticks to catch the next tile, `door` to get through a doorway (stone walls
   * don't burn); he spends `ignite` ticks at each fire. You wait `wait` ticks after the door shuts,
   * then run one tile a tick; climbing out of a window takes `climb`. Firefighters put it out
   * `firemen` ticks after he leaves: whoever the fire hasn't reached by then lives.
   */
  fire: { step: 4, door: 12, ignite: 4, wait: 2, climb: 2, firemen: 30, maxFires: 2 },
  /**
   * He was in the house all along (intruder.ts): case 7 is the first; after it (`from` solved cases),
   * any case has this `chance` to be one. Searching near his hiding place turns up something odd.
   */
  inside: { from: 7, chance: 0.3 },

  /**
   * Fake-out stops: only at spots costing at most `maxExtra` extra steps on his way (or noisy ones).
   * The sadist stops more often (`sadist`): he plays with the house.
   */
  detour: { max: 2, chance: 0.35, sadist: 0.6, playerBias: 0.4, maxExtra: 6 },
  /** «Подозрение» (data/gait.ts SUSPICION): at most this many a night, and how far off he notices a spot (tiles). */
  suspect: { max: 3, creep: 3 },

  /**
   * The sadist's fit of rage, once a night: at most `max` spots in a row (the one he came for
   * and the nearest others in the same room), each no more than `reach` tiles of floor away.
   */
  rage: { max: 3, reach: 3 },
} as const;
