/* =========================================================================
   Neon Vault — game configuration
   -------------------------------------------------------------------------
   Everything tunable lives here or in levels.js / locales.js / domains /
   ads. The rules follow the reference casino card-memory loop: a countdown,
   a balance that moves with every pair, three peeks per level and a table
   that keeps growing. Three small original twists live in `scoring` and
   `boss`: a Heat multiplier for clean chains, a Golden Ace that refunds
   time, and a final table run by Madame Volt.
   ========================================================================= */

export const GAME_CONFIG = {
  id: "neon-vault",
  name: "Neon Vault",
  subtitle: "Casino Memory",
  brand: "Pipy Games",
  brandUrl: "https://pipygames.com",
  gameUrl: "https://pipygames.com/games/neon-vault/",
  version: "1.0.0",
  saveKey: "neon-vault.save.v1",
  levelCount: 12,

  locale: {
    default: "en",
    supported: ["en", "zh"],
    queryParam: "lang",
    /* Language is chosen at deploy time — there is no in-game switch. */
    allowSwitch: false,
  },

  audio: {
    music: 0.38,
    sfx: 0.82,
    fadeSeconds: 1.1,
    bgm: {
      floor: "assets/audio/bgm-floor.mp3",
      boss: "assets/audio/bgm-boss.mp3",
    },
    sfxBase: "assets/audio/sfx/",
  },

  scoring: {
    match: 100,
    /* A missed pair costs real money — the balance can move backwards. */
    missPenalty: 40,
    /* Heat: consecutive matches multiply the next payout. */
    streakMultipliers: [1, 1.5, 2, 3],
    /* The Golden Ace appears on flagged levels and pays time back. */
    goldBonusSeconds: 8,
    goldBonusCash: 300,
    goldRank: "A",
    goldSuit: "spades",
  },

  transitions: {
    dealStaggerMs: 26,
    matchHoldMs: 380,
    mismatchMs: 820,
    flipMs: 460,
    hintRevealMs: 1650,
  },

  hints: {
    perLevel: 3,
    cooldownMs: 900,
    penalty: 0,
  },

  tutorial: {
    enabled: true,
    firstLevelOnly: true,
    idleHintMs: 9000,
    misfireTipMs: 4200,
    demoDelayMs: 700,
    revealMs: 1700,
  },

  /* Madame Volt schedule. Times are relative to the level clock. */
  boss: {
    nameKey: "boss.name",
    startDelayMs: 21000,
    cycleMs: 27000,
    cycleEnragedMs: 17500,
    enrageAtRatio: 0.4,
    warnMs: 1300,
    blackoutMs: 5200,
    blackoutCoverage: 0.34,
    drainSeconds: 6,
    shuffleMs: 1200,
    powers: ["blackout", "drain", "shuffle"],
    tauntMs: 3800,
  },

  stars: {
    three: { timeRatio: 0.36, missRatio: 0.12 },
    two: { timeRatio: 0.16, missRatio: 0.42 },
  },

  share: {
    channels: [
      "facebook", "x", "reddit", "whatsapp", "telegram",
      "linkedin", "youtube", "tiktok", "instagram",
    ],
    cardWidth: 1080,
    cardHeight: 1350,
    hashtags: "#NeonVault #CasinoMemory #PipyGames",
  },

  analytics: {
    enabled: true,
    debug: false,
    endpoint: "",
    ga4MeasurementId: "",
    flushMs: 15000,
  },

  visuals: {
    dprCap: 2,
    ambient: true,
    cardCorners: 9,
    boardMaxCardWidth: 116,
  },
};
