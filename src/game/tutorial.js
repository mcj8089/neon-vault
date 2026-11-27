/* =========================================================================
   Vee's table tour
   -------------------------------------------------------------------------
   The dealer cat walks the player through the loop on table one: a real
   spotlit pair is flipped as a demo, the clock is held, then the felt is
   handed over. Any miss or an idle pause gets a contextual tip. Skipping
   is always one tap away.
   ========================================================================= */

import { assetUrl, PLATES } from "../core/assets.js";
import { prefersReducedMotion } from "../core/utils.js";

export class Tutorial {
  constructor(options) {
    this.sdk = options.sdk;
    this.board = options.board;
    this.effects = options.effects;
    this.onFinish = options.onFinish;
    this.root = options.root;
    this.session = null;
    this.level = null;
    this.step = 0;
    this.active = false;
    this.demoPair = [];
    this.timers = [];
    this.idleTimer = 0;
    this.idleUsed = false;
    this.misfireShown = false;
    this.finished = false;
    this.typing = 0;
    this.root.addEventListener("click", (event) => {
      const skip = event.target.closest("[data-tut='skip']");
      if (skip) {
        this.finish(true);
        return;
      }
      const next = event.target.closest("[data-tut='next']");
      if (next) {
        this.advance();
        return;
      }
      const idle = event.target.closest("[data-tut='idle']");
      if (idle) this.showIdle();
    });
  }

  maybeStart(level, session) {
    const cfg = this.sdk.game.tutorial;
    if (!cfg || !cfg.enabled) return false;
    if (cfg.firstLevelOnly && level.id !== 1) return false;
    if (this.sdk.save.data.tutorialDone) return false;
    return this.start(level, session);
  }

  start(level, session) {
    if (this.active) return true;
    this.level = level;
    this.session = session;
    this.active = true;
    this.finished = false;
    this.step = 0;
    this.idleUsed = false;
    this.misfireShown = false;
    this.demoPair = [];
    this.session.setClockPaused(true);
    this.session.setInputLocked(true);
    this.build();
    this.root.hidden = false;
    requestAnimationFrame(() => this.root.classList.add("is-open"));
    this.render(0);
    this.sdk.audio.playSfx("tutorial");
    this.sdk.track("tutorial_start", { level: level.id });
    return true;
  }

  build() {
    this.root.innerHTML =
      '<div class="tutorial__scrim"></div>' +
      '<div class="tutorial__guide">' +
      '  <img src="' + assetUrl(PLATES.guide) + '" alt="" aria-hidden="true">' +
      '  <span class="tutorial__tag">' + this.sdk.t("tutorial.role") + "</span>" +
      "</div>" +
      '<div class="tutorial__bubble" role="dialog" aria-live="polite" aria-label="' + this.sdk.t("tutorial.name") + '">' +
      '  <header class="tutorial__head"><span class="tutorial__name">' + this.sdk.t("tutorial.name") + "</span>" +
      '  <span class="tutorial__role">' + this.sdk.t("tutorial.role") + "</span></header>" +
      '  <p class="tutorial__text" id="tutText"></p>' +
      '  <div class="tutorial__dots" aria-hidden="true">' +
      '    <i></i><i></i><i></i><i></i>' +
      "  </div>" +
      '  <div class="tutorial__actions">' +
      '    <button type="button" class="btn btn--ghost btn--sm" data-tut="skip">' + this.sdk.t("tutorial.skip") + "</button>" +
      '    <button type="button" class="btn btn--gold btn--sm" data-tut="next" hidden></button>' +
      "  </div>" +
      "</div>";
    this.textEl = this.root.querySelector("#tutText");
    this.nextEl = this.root.querySelector("[data-tut='next']");
    this.dots = Array.prototype.slice.call(this.root.querySelectorAll(".tutorial__dots i"));
  }

  render(step) {
    this.step = step;
    this.nextEl.hidden = true;
    this.clearTimers();
    this.dots.forEach((dot, index) => dot.classList.toggle("is-on", index <= step));
    if (step === 0) {
      this.type(this.sdk.t("tutorial.welcome"));
      this.showNext(this.sdk.t("tutorial.got"), 700);
      return;
    }
    if (step === 1) {
      this.setText(
        '<span class="tutorial__line"><b>1</b>' + this.sdk.t("tutorial.w1") + "</span>" +
        '<span class="tutorial__line"><b>2</b>' + this.sdk.t("tutorial.w2") + "</span>" +
        '<span class="tutorial__line"><b>3</b>' + this.sdk.t("tutorial.w3") + "</span>"
      );
      this.showNext(this.sdk.t("tutorial.got"), 300);
      return;
    }
    if (step === 2) {
      this.type(this.sdk.t("tutorial.demo"));
      this.playDemo();
      return;
    }
    this.beginPlay();
  }

  advance() {
    if (!this.active) return;
    if (this.step === 0) this.render(1);
    else if (this.step === 1) this.render(2);
    else if (this.step === 2) this.render(3);
  }

  showNext(label, delay) {
    this.nextEl.textContent = label;
    this.nextEl.hidden = false;
    this.nextEl.style.animationDelay = (delay || 0) + "ms";
  }

  setText(html) {
    this.textEl.innerHTML = html;
  }

  type(text) {
    const reduced = prefersReducedMotion();
    clearInterval(this.typing);
    if (reduced) {
      this.textEl.textContent = text;
      return;
    }
    this.textEl.textContent = "";
    let index = 0;
    this.typing = setInterval(() => {
      index += 2;
      this.textEl.textContent = text.slice(0, index);
      if (index >= text.length) clearInterval(this.typing);
    }, 18);
  }

  findDemoPair() {
    const seen = new Map();
    for (let i = 0; i < this.board.cards.length; i++) {
      const card = this.board.cards[i];
      if (!card || card.gold) continue;
      if (!seen.has(card.pairId)) seen.set(card.pairId, []);
      seen.get(card.pairId).push(i);
    }
    for (const pair of seen.values()) {
      if (pair.length >= 2) return pair.slice(0, 2);
    }
    return [];
  }

  playDemo() {
    this.demoPair = this.findDemoPair();
    if (!this.demoPair.length) {
      this.showNext(this.sdk.t("tutorial.got"), 400);
      return;
    }
    const cfg = this.sdk.game.tutorial;
    this.board.spotlight(this.demoPair, true);
    this.later(() => {
      this.board.reveal(this.demoPair[0]);
      this.sdk.audio.playSfx("flip");
    }, cfg.demoDelayMs);
    this.later(() => {
      this.board.reveal(this.demoPair[1]);
      this.sdk.audio.playSfx("flip", { rate: 1.03 });
    }, cfg.demoDelayMs + 380);
    this.later(() => {
      this.sdk.audio.playSfx("match");
      this.demoPair.forEach((index) => {
        const rect = this.board.rect(index);
        if (!rect) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        this.effects.ring(cx, cy, "#f6cf7f", rect.width * 0.8, 0.65);
        for (let i = 0; i < 7; i++) this.effects.bubble(cx, cy, "gold", 5 + Math.random() * 10, i * 0.03);
      });
    }, cfg.demoDelayMs + 900);
    this.later(() => {
      this.demoPair.forEach((index) => this.board.conceal(index));
      this.board.clearSpotlight();
      this.showNext(this.sdk.t("tutorial.got"), 100);
    }, cfg.demoDelayMs + cfg.revealMs);
  }

  beginPlay() {
    this.type(this.sdk.t("tutorial.turn"));
    this.session.setInputLocked(false);
    this.session.setClockPaused(false);
    this.board.clearSpotlight();
    this.startIdle();
    this.sdk.track("tutorial_play", { level: this.level.id });
  }

  startIdle() {
    clearTimeout(this.idleTimer);
    if (this.idleUsed) return;
    this.idleTimer = setTimeout(() => {
      if (!this.active || this.step !== 3 || this.finished) return;
      this.idleUsed = true;
      this.setText(this.sdk.t("tutorial.idle") + ' <button type="button" class="tutorial__inline" data-tut="idle">?</button>');
    }, this.sdk.game.tutorial.idleHintMs);
  }

  showIdle() {
    this.setText(this.sdk.t("tutorial.hint"));
    this.later(() => {
      if (this.active && this.step === 3) this.setText(this.sdk.t("tutorial.turn"));
    }, 4200);
  }

  onFlip() {
    clearTimeout(this.idleTimer);
  }

  onMatch(payload) {
    if (!this.active || this.step !== 3 || this.finished) return;
    if (payload && payload.gold) {
      this.setText(this.sdk.t("tutorial.gold"));
      this.later(() => this.finish(), 2200);
      return;
    }
    if (!this.misfireShown) {
      this.setText(this.sdk.t("tutorial.done"));
      this.later(() => this.finish(), 2300);
      return;
    }
    this.finish();
  }

  onMiss() {
    if (!this.active || this.step !== 3 || this.finished) return;
    if (this.misfireShown) return;
    this.misfireShown = true;
    this.setText(this.sdk.t("tutorial.misfire"));
    this.later(() => {
      if (this.active && this.step === 3) {
        this.setText(this.sdk.t("tutorial.turn"));
        this.startIdle();
      }
    }, this.sdk.game.tutorial.misfireTipMs);
  }

  later(fn, ms) {
    const id = setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  clearTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers = [];
    clearInterval(this.typing);
    clearTimeout(this.idleTimer);
  }

  finish(skipped) {
    if (!this.active || this.finished) return;
    this.finished = true;
    clearInterval(this.typing);
    this.clearTimers();
    this.board.clearSpotlight();
    if (this.session) {
      this.session.setInputLocked(false);
      this.session.setClockPaused(false);
    }
    this.root.classList.remove("is-open");
    this.root.classList.add("is-leaving");
    setTimeout(() => {
      this.root.hidden = true;
      this.root.classList.remove("is-leaving");
      this.root.innerHTML = "";
    }, 360);
    this.active = false;
    this.sdk.save.setTutorialDone();
    this.sdk.track("tutorial_end", { skipped: !!skipped, level: this.level ? this.level.id : 1 });
    if (this.onFinish) this.onFinish();
  }

  abort() {
    if (!this.active) return;
    this.finished = true;
    this.clearTimers();
    this.board.clearSpotlight();
    this.root.classList.remove("is-open");
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.active = false;
  }
}
