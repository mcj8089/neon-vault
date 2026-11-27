/* =========================================================================
   Save store
   -------------------------------------------------------------------------
   A single namespaced record: unlocked tables, stars, best bankroll, audio
   and motion preferences, nickname and whether the tour was seen. Every
   write is defensive — private browsing or a full quota must never break
   the game.
   ========================================================================= */

const DEFAULT_SAVE = {
  version: 1,
  unlocked: 1,
  currentLevel: 1,
  stars: {},
  best: {},
  bestScore: 0,
  settings: { music: true, sfx: true, reducedMotion: false },
  nickname: "",
  tutorialDone: false,
  played: 0,
  wins: 0,
  shares: 0,
  createdAt: 0,
  updatedAt: 0,
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export class SaveStore {
  constructor(gameConfig) {
    this.key = gameConfig.saveKey || "neon-vault.save.v1";
    this.available = true;
    this.data = clone(DEFAULT_SAVE);
    this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) {
        this.data.createdAt = Date.now();
        return;
      }
      const parsed = JSON.parse(raw);
      this.data = Object.assign(clone(DEFAULT_SAVE), parsed);
      this.data.settings = Object.assign(clone(DEFAULT_SAVE.settings), parsed.settings || {});
      this.data.stars = Object.assign({}, parsed.stars || {});
      this.data.best = Object.assign({}, parsed.best || {});
      this.data.unlocked = Math.max(1, Math.min(12, Number(this.data.unlocked) || 1));
      this.data.currentLevel = Math.max(1, Math.min(this.data.unlocked, Number(this.data.currentLevel) || 1));
    } catch (err) {
      this.available = false;
    }
  }

  save() {
    this.data.updatedAt = Date.now();
    try {
      window.localStorage.setItem(this.key, JSON.stringify(this.data));
      this.available = true;
    } catch (err) {
      this.available = false;
    }
    return this.available;
  }

  patch(patch) {
    Object.assign(this.data, patch || {});
    return this.save();
  }

  patchSettings(patch) {
    this.data.settings = Object.assign({}, this.data.settings, patch || {});
    return this.save();
  }

  get settings() {
    return this.data.settings;
  }

  get stars() {
    return this.data.stars;
  }

  get unlocked() {
    return this.data.unlocked;
  }

  get bestScore() {
    return this.data.bestScore || 0;
  }

  totalStars() {
    return Object.keys(this.data.stars).reduce((sum, key) => sum + (Number(this.data.stars[key]) || 0), 0);
  }

  clearedCount() {
    return Object.keys(this.data.stars).filter((key) => this.data.stars[key] > 0).length;
  }

  setCurrent(levelId) {
    this.data.currentLevel = Math.max(1, Math.min(this.data.unlocked, levelId));
    this.save();
  }

  finishLevel(levelId, stars, score) {
    const prevStars = Number(this.data.stars[levelId]) || 0;
    if (stars > prevStars) this.data.stars[levelId] = stars;
    this.data.best[levelId] = Math.max(Number(this.data.best[levelId]) || 0, score);
    this.data.bestScore = Math.max(this.data.bestScore || 0, score);
    this.data.wins += 1;
    const next = Math.min(12, levelId + 1);
    this.data.unlocked = Math.max(this.data.unlocked, next);
    this.data.currentLevel = Math.max(this.data.currentLevel, next);
    this.save();
    return { prevStars, unlockedNext: next };
  }

  registerPlay() {
    this.data.played += 1;
    this.save();
  }

  registerShare() {
    this.data.shares += 1;
    this.save();
  }

  setTutorialDone() {
    this.data.tutorialDone = true;
    this.save();
  }

  reset() {
    const nickname = this.data.nickname;
    const settings = this.data.settings;
    this.data = clone(DEFAULT_SAVE);
    this.data.nickname = nickname;
    this.data.settings = settings;
    this.data.createdAt = Date.now();
    return this.save();
  }
}
