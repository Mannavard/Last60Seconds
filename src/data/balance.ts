/** All tunable numbers in one place. Change here, then run `npm test`. */
export const BALANCE = {
  spotsPerHouse: 10,
  /** How many spots the killer clears on an average night (before his habit). */
  clearCount: 7,
  /** Checks per night, nights 1..5: the longer the case drags on, the more thorough he gets. */
  clearByNight: [6, 7, 7, 8, 8] as const,
  /** His habit changes how many spots he checks: the pedant is thorough, the brawler rushes. */
  habitChecks: { pedant: 1, brawler: -1, sadist: 0, returner: 1 } as const,
  /** Random per-spot weight, 0..noiseMax, so the same traits don't give the same order. */
  noiseMax: 25,
  senseBonus: 50,
  /** Fear makes him leave a spot for last — not never. */
  phobiaPenalty: -40,
  toolBonus: 30,
  nearDoorCount: 3,

  maxNights: 5,
  /** Phase lengths, seconds. */
  reconSeconds: 12,
  hideSeconds: 10,
  /** When rumours arrive during recon, seconds. */
  rumorTimes: [1.5, 4.5, 7.5] as const,
  uvChargesPerNight: 1,
  suspectCount: 8,
  /** Evidence against people (Part 30): facts per bundle of papers, facts proving the killer, true-but-useless facts. */
  evidence: { factsPerCard: 3, killerFacts: 2, redHerrings: 2 },
  /** Arrest reward by how many of his traits the evidence proves: 0, 1, 2+. */
  proofReward: [0.3, 0.7, 1] as const,
  rumorsPerNight: 2,
  /** Rumours per night, nights 1..5: the trail goes cold. */
  rumorsByNight: [3, 2, 2, 1, 1] as const,
  /** Chance a rumour describes the real killer. */
  rumorTruth: 0.75,
  /** Observations after surviving the purge / after being killed in a spot (caught in the open: none). */
  observationsAlive: 5,
  observationsDead: 1,
  /** Chance a survivor notices his habit tonight. */
  habitObservationChance: 0.6,
  /** Recon actions (radio, light, window, water): how many per night and how much recon time each eats. */
  actionsPerNight: 2,
  actionSeconds: 3,
  /** Seconds to search one spot for evidence (the clock keeps running). */
  searchSeconds: 2.5,

  /** Fake-out stops: only at spots costing at most `maxExtra` extra steps on his way (or noisy ones). */
  detour: { max: 2, chance: 0.35, playerBias: 0.55, maxExtra: 6 },
} as const;
