/** All tunable numbers in one place. Change here, then run `npm test`. */
export const BALANCE = {
  spotsPerHouse: 10,
  /** How many spots the killer clears each night. */
  clearCount: 7,
  /** Random per-spot weight, 0..noiseMax, so the same traits don't give the same order. */
  noiseMax: 25,
  senseBonus: 50,
  phobiaPenalty: -100,
  toolBonus: 30,
  nearDoorBonus: 25,
  nearDoorCount: 3,

  maxNights: 5,
  /** Phase lengths, seconds. */
  reconSeconds: 12,
  hideSeconds: 10,
  /** When rumours arrive during recon, seconds. */
  rumorTimes: [1.5, 5.5, 9] as const,
  uvChargesPerNight: 1,
  suspectCount: 8,
  rumorsPerNight: 2,
  /** Chance a rumour describes the real killer. */
  rumorTruth: 0.75,
  /** Observations after surviving the purge / after being killed in a spot (caught in the open: none). */
  observationsAlive: 5,
  observationsDead: 1,
  /** Chance a survivor notices his habit tonight. */
  habitObservationChance: 0.6,
  /** Evidence lands at this 0-based danger rank range (inclusive): risky but not certain death. */
  evidenceRank: [4, 7] as const,

  detour: { max: 2, chance: 0.35, playerBias: 0.55 },
} as const;
