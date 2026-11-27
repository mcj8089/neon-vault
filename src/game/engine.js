/* =========================================================================
   Level session
   -------------------------------------------------------------------------
   The reference loop, intact: a growing board of A-to-K pairs, a countdown,
   a hard turn budget, three peeks and a balance that moves both ways.
   Original additions: Heat multipliers, the Golden Ace and Madame Volt.
   ========================================================================= */

import { buildDeck, deckSeed } from "../art/cards.js";
import { shuffle, clamp } from "../core/utils.js";
import { BossDirector } from "./boss-ai.js";

const TICK_MS = 100;

export class LevelSession {
  constructor(options) {
    this.sdk = options.sdk;
    this.level = options.level;
    this.hooks = options.hooks || {};
    this.seed = deckSeed(this.level.id, options.runToken);
    this.cards = buildDeck(this.level, this.seed);
    this.timeLeft = this.level.time;
    this.turnsLeft = this.level.turns;
    this.hintsLeft = this.sdk.game.hints.perLevel;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.matched = new Set();
    this.flipped = [];
    this.locked = false;
    this.inputLocked = false;
    this.clockPaused = false;
    this.running = false;
    this.paused = false;
    this.finished = false;
    this.attempts = 0;
    this.misses = 0;
    this.goldFound = false;
    this.startedAt = 0;
    this.timer = 0;
    this.transitions = [];
    this.timeExpired = false;
    this.boss = null;

    if (this.level.boss) {
      this.boss = new BossDirector(this.level, this.sdk, {
        onWarn: (power) => this.emit("onBossWarn", power),
        onPower: (power) => this.applyBossPower(power),
        onTaunt: (index) => this.emit("onBossTaunt", index),
        onEnrage: () => this.emit("onBossEnrage"),
      });
    }
  }

  emit(name) {
    if (typeof this.hooks[name] !== "function") return;
    const args = Array.prototype.slice.call(arguments, 1);
    this.hooks[name].apply(null, args);
  }

  get totalPairs() {
    return this.level.pairs;
  }

  get matchedPairs() {
    return this.matched.size / 2;
  }

  get attemptsLeft() {
    return this.turnsLeft;
  }

  get state() {
    return {
      score: this.score,
      timeLeft: this.timeLeft,
      turnsLeft: this.turnsLeft,
      hintsLeft: this.hintsLeft,
      streak: this.streak,
      matched: this.matchedPairs,
      total: this.totalPairs,
      paused: this.paused,
    };
  }

  begin() {
    if (this.running) return;
    this.running = true;
    this.startedAt = performance.now();
    this.sdk.save.registerPlay();
    this.emit("onBegin", this.cards);
    this.emit("onStats", this.state);
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  tick() {
    if (!this.running || this.paused || this.clockPaused || this.finished) return;
    const dt = TICK_MS / 1000;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.boss) {
      this.boss.update(dt, { canAct: !this.locked });
      this.boss.setGrip(this.totalPairs - this.matchedPairs, this.totalPairs);
    }
    this.emit("onClock", this.timeLeft);
    if (this.timeLeft <= 0) {
      if (this.locked) this.timeExpired = true;
      else this.lose("time");
    }
  }

  setPaused(paused) {
    if (this.finished) return;
    this.paused = !!paused;
    if (this.sdk.audio) {
      if (paused) this.sdk.audio.pauseMusic();
      else this.sdk.audio.resumeMusic();
    }
    this.emit("onPause", this.paused);
  }

  setClockPaused(paused) {
    this.clockPaused = !!paused;
  }

  setInputLocked(locked) {
    this.inputLocked = !!locked;
  }

  flip(index) {
    if (!this.running || this.paused || this.finished || this.inputLocked) return false;
    if (this.locked || this.flipped.length >= 2) return false;
    const card = this.cards[index];
    if (!card || this.matched.has(card.uid) || this.flipped.indexOf(index) >= 0) return false;
    this.flipped.push(index);
    this.sdk.audio.playSfx("flip", { rate: 0.97 + Math.random() * 0.08 });
    this.emit("onFlip", card, index, this.flipped.length);
    if (this.flipped.length === 2) {
      this.locked = true;
      this.turnsLeft = Math.max(0, this.turnsLeft - 1);
      this.attempts += 1;
      this.emit("onTurns", this.turnsLeft);
      this.emit("onStats", this.state);
      this.resolvePair(this.flipped[0], this.flipped[1]);
    }
    return true;
  }

  schedule(fn, ms) {
    const id = setTimeout(() => {
      const at = this.transitions.indexOf(id);
      if (at >= 0) this.transitions.splice(at, 1);
      if (!this.finished) fn();
    }, ms);
    this.transitions.push(id);
    return id;
  }

  resolvePair(indexA, indexB) {
    const a = this.cards[indexA];
    const b = this.cards[indexB];
    const isMatch = a.pairId === b.pairId;
    const hold = isMatch ? this.sdk.game.transitions.matchHoldMs : this.sdk.game.transitions.mismatchMs;

    this.schedule(() => {
      if (isMatch) this.finalizeMatch(a, b);
      else this.finalizeMiss(a, b);
    }, hold);
  }

  finalizeMatch(a, b) {
    const multipliers = this.sdk.game.scoring.streakMultipliers;
    const mult = multipliers[Math.min(this.streak, multipliers.length - 1)];
    let payout = Math.round(this.sdk.game.scoring.match * mult);
    let goldBonus = 0;
    let timeBonus = 0;
    if (a.gold) {
      goldBonus = this.sdk.game.scoring.goldBonusCash;
      timeBonus = this.sdk.game.scoring.goldBonusSeconds;
      payout += goldBonus;
      this.timeLeft = Math.min(this.level.time + 30, this.timeLeft + timeBonus);
      this.goldFound = true;
    }
    this.score += payout;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.matched.add(a.uid);
    this.matched.add(b.uid);
    this.flipped = [];

    this.sdk.audio.playSfx(a.gold ? "gold" : "match", { throttle: 80 });
    if (this.streak >= 2 && !a.gold) {
      this.sdk.audio.playSfx("combo", { throttle: 600, volume: 0.7 });
    }
    this.emit("onMatch", {
      a, b, payout, multiplier: mult, gold: !!a.gold, goldBonus, timeBonus,
      streak: this.streak, score: this.score, matched: this.matchedPairs, total: this.totalPairs,
    });
    if (a.gold) this.emit("onGold", { a, b, timeBonus, goldBonus });
    this.emit("onStats", this.state);
    this.emit("onStreak", this.streak, mult);
    if (this.boss) {
      this.boss.setGrip(this.totalPairs - this.matchedPairs, this.totalPairs);
      this.emit("onBossHealth", this.totalPairs - this.matchedPairs, this.totalPairs);
    }
    this.sdk.track("pair_match", {
      level: this.level.id, streak: this.streak, multiplier: mult, gold: !!a.gold,
    });

    this.locked = false;
    if (this.matchedPairs >= this.totalPairs) {
      this.win();
      return;
    }
    if (this.timeExpired || this.timeLeft <= 0) {
      this.lose("time");
      return;
    }
    if (this.turnsLeft <= 0) {
      this.lose("turns");
    }
  }

  finalizeMiss(a, b) {
    this.streak = 0;
    this.misses += 1;
    const penalty = Math.min(this.score, this.sdk.game.scoring.missPenalty);
    this.score -= penalty;
    this.flipped = [];
    this.sdk.audio.playSfx("miss", { throttle: 120 });
    this.emit("onMiss", { a, b, penalty, score: this.score, streak: 0 });
    this.emit("onStats", this.state);
    this.emit("onStreak", 0, 1);
    this.sdk.track("pair_miss", { level: this.level.id, penalty });
    this.locked = false;
    if (this.timeExpired || this.timeLeft <= 0) {
      this.lose("time");
      return;
    }
    if (this.turnsLeft <= 0) {
      this.lose("turns");
    }
  }

  useHint() {
    if (!this.running || this.paused || this.finished || this.locked || this.inputLocked) return false;
    if (this.hintsLeft <= 0) {
      this.sdk.audio.playSfx("miss", { volume: 0.3 });
      return false;
    }
    const groups = new Map();
    this.cards.forEach((card, index) => {
      if (this.matched.has(card.uid)) return;
      if (!groups.has(card.pairId)) groups.set(card.pairId, []);
      groups.get(card.pairId).push(index);
    });
    let chosen = null;
    for (const pair of groups.values()) {
      if (pair.length === 2 && pair.every((idx) => this.flipped.indexOf(idx) < 0)) {
        chosen = pair;
        break;
      }
    }
    if (!chosen) {
      for (const pair of groups.values()) {
        if (pair.length === 2) { chosen = pair; break; }
      }
    }
    if (!chosen) return false;
    this.hintsLeft -= 1;
    this.sdk.audio.playSfx("hint");
    this.emit("onHint", chosen, this.sdk.game.transitions.hintRevealMs);
    this.emit("onStats", this.state);
    this.sdk.track("hint_used", { level: this.level.id, left: this.hintsLeft });
    return true;
  }

  applyBossPower(power) {
    if (!this.boss || this.finished) return;
    this.sdk.track("boss_power", { level: this.level.id, power });
    if (power === "drain") {
      const seconds = this.sdk.game.boss.drainSeconds;
      this.timeLeft = Math.max(0, this.timeLeft - seconds);
      this.sdk.audio.playSfx("drain");
      this.emit("onBossPower", "drain", { seconds, timeLeft: this.timeLeft });
      this.emit("onClock", this.timeLeft);
      if (this.timeLeft <= 0) {
        if (this.locked) this.timeExpired = true;
        else this.lose("time");
      }
      return;
    }
    if (power === "shuffle") {
      this.reshuffle();
      this.sdk.audio.playSfx("shuffle", { volume: 0.9 });
      this.emit("onBossPower", "shuffle", {});
      return;
    }
    this.sdk.audio.playSfx("blackout");
    this.emit("onBossPower", "blackout", { duration: this.sdk.game.boss.blackoutMs });
  }

  reshuffle() {
    const unmatched = [];
    this.cards.forEach((card, index) => {
      if (!this.matched.has(card.uid)) unmatched.push({ card, index });
    });
    const payload = unmatched.map((entry) => entry.card);
    shuffle(payload);
    unmatched.forEach((entry, i) => {
      const next = Object.assign({}, payload[i], { index: entry.index });
      this.cards[entry.index] = next;
    });
    this.flipped = [];
    this.locked = false;
    this.emit("onReshuffle", this.cards);
  }

  win() {
    if (this.finished) return;
    this.finished = true;
    this.running = false;
    this.stopTimers();
    if (this.boss) this.boss.stop();
    const result = this.result(true);
    this.sdk.save.finishLevel(this.level.id, result.stars, this.score);
    this.sdk.audio.playSfx(result.isFinal ? "win" : "levelup");
    this.sdk.track("level_win", {
      level: this.level.id, score: this.score, stars: result.stars,
      time_left: Math.round(this.timeLeft), turns_left: this.turnsLeft, misses: this.misses,
    });
    this.emit("onWin", result);
  }

  lose(reason) {
    if (this.finished) return;
    this.finished = true;
    this.running = false;
    this.stopTimers();
    if (this.boss) this.boss.stop();
    const result = this.result(false);
    result.reason = reason;
    this.sdk.audio.playSfx("lose");
    this.sdk.track("level_lose", {
      level: this.level.id, reason: reason, score: this.score,
      matched: this.matchedPairs, total: this.totalPairs, turns_left: this.turnsLeft,
    });
    this.emit("onLose", result);
  }

  result(won) {
    const stars = won ? this.rate() : 0;
    return {
      won: !!won,
      isFinal: !!this.level.boss,
      levelId: this.level.id,
      score: this.score,
      stars: stars,
      timeLeft: Math.max(0, this.timeLeft),
      turnsLeft: Math.max(0, this.turnsLeft),
      attempts: this.attempts,
      misses: this.misses,
      matched: this.matchedPairs,
      pairs: this.totalPairs,
      accuracy: this.attempts ? clamp(this.totalPairs / this.attempts, 0, 1) : 0,
      bestStreak: this.bestStreak,
      gold: this.goldFound,
      reason: "",
    };
  }

  rate() {
    const cfg = this.sdk.game.stars;
    const timeRatio = this.timeLeft / this.level.time;
    const missRatio = this.misses / this.totalPairs;
    if (timeRatio >= cfg.three.timeRatio && missRatio <= cfg.three.missRatio) return 3;
    if (timeRatio >= cfg.two.timeRatio && missRatio <= cfg.two.missRatio) return 2;
    return 1;
  }

  stopTimers() {
    clearInterval(this.timer);
    this.timer = 0;
    this.transitions.forEach((id) => clearTimeout(id));
    this.transitions = [];
  }

  dispose() {
    this.finished = true;
    this.running = false;
    this.stopTimers();
    if (this.boss) this.boss.stop();
  }
}
