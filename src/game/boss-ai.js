/* =========================================================================
   Madame Volt — enemy AI
   -------------------------------------------------------------------------
   A paced power rotation rather than random chaos: every cycle she warns,
   then dims the lights, siphons clock time or reshuffles the felt. At 40%
   grip she speeds up and starts taunting. Pausing the table pauses her.
   ========================================================================= */

export class BossDirector {
  constructor(level, sdk, hooks) {
    this.level = level;
    this.sdk = sdk;
    this.hooks = hooks;
    this.config = sdk.game.boss;
    this.time = 0;
    this.nextAt = this.config.startDelayMs / 1000;
    this.warning = null;
    this.warnLeft = 0;
    this.sequence = 0;
    this.enraged = false;
    this.finished = false;
    this.tauntAt = 9;
    this.tauntIndex = 0;
    this.triggered = 0;
  }

  update(dt, context) {
    if (this.finished) return;
    this.time += dt;
    const ctx = context || {};
    if (this.warning) {
      this.warnLeft -= dt;
      if (this.warnLeft <= 0) {
        const power = this.warning;
        this.warning = null;
        this.nextAt = this.time + (this.enraged ? this.config.cycleEnragedMs : this.config.cycleMs) / 1000;
        this.triggered += 1;
        if (this.hooks.onPower) this.hooks.onPower(power);
      }
      return;
    }
    if (this.time >= this.tauntAt) {
      this.tauntAt = this.time + 13;
      if (this.hooks.onTaunt) this.hooks.onTaunt(this.tauntIndex++);
    }
    if (this.time >= this.nextAt) {
      if (ctx.canAct === false) {
        this.nextAt = this.time + 1.6;
        return;
      }
      const power = this.config.powers[this.sequence % this.config.powers.length];
      this.sequence += 1;
      this.warning = power;
      this.warnLeft = this.config.warnMs / 1000;
      if (this.hooks.onWarn) this.hooks.onWarn(power);
    }
  }

  setGrip(remainingPairs, totalPairs) {
    if (this.finished) return;
    const ratio = totalPairs ? remainingPairs / totalPairs : 0;
    if (!this.enraged && ratio <= this.config.enrageAtRatio) {
      this.enraged = true;
      if (this.hooks.onEnrage) this.hooks.onEnrage();
    }
  }

  stop() {
    this.finished = true;
    this.warning = null;
  }
}
