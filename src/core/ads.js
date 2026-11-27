/* =========================================================================
   Advertising slots
   -------------------------------------------------------------------------
   Wiring for interstitial and rewarded slots: session caps, per-placement
   frequency, level gating and a portal bridge. With the shipped config
   (`enabled: false`) every call resolves immediately and nothing is shown.
   `?ads=1` forces a mock slot so the flow can be QA'd locally.
   ========================================================================= */

import { downloadBlob } from "./utils.js";

export class AdManager {
  constructor(cfg, sdk) {
    this.cfg = cfg;
    this.sdk = sdk;
    this.forced = /[?&]ads=1/.test(location.search);
    this.enabled = !!cfg.enabled || this.forced;
    this.provider = this.forced ? "mock" : cfg.provider || "none";
    this.sessionImpressions = 0;
    this.lastShownAt = 0;
    this.lastByPlacement = {};
    this.counts = {};
    this.levelCounter = 1;
    this.overlay = null;
    this.timer = 0;
    this.onStart = null;
    this.onEnd = null;
    this.pending = null;
  }

  noteLevel(levelId) {
    this.levelCounter = Math.max(1, Number(levelId) || 1);
  }

  placement(name) {
    return (this.cfg.placements || {})[name] || null;
  }

  canShow(name) {
    if (!this.enabled || this.provider === "none") return false;
    const p = this.placement(name);
    if (!p || !p.enabled) return false;
    if (this.sessionImpressions >= (this.cfg.session.maxImpressions || 8)) return false;
    const now = Date.now();
    if (now - this.lastShownAt < (this.cfg.session.minGapMs || 45000)) return false;
    if (now - (this.lastByPlacement[name] || 0) < (p.cooldownMs || 0)) return false;
    const every = Number(p.everyNLevels) || 1;
    if (every > 1 && (this.levelCounter - 1) % every !== 0) return false;
    return true;
  }

  async show(name, context) {
    if (!this.canShow(name)) {
      this.sdk.track("ad_skipped", { placement: name, reason: "frequency" });
      return { shown: false, rewarded: false };
    }
    this.sessionImpressions += 1;
    this.lastShownAt = Date.now();
    this.lastByPlacement[name] = Date.now();
    this.counts[name] = (this.counts[name] || 0) + 1;
    this.sdk.track("ad_request", { placement: name, provider: this.provider });
    if (this.onStart) this.onStart(name);
    this.sdk.audio.duck(true);
    let result = { shown: false, rewarded: false };
    try {
      if (this.provider === "site-bridge" && window.parent !== window) {
        result = await this.showBridge(name, context);
      } else {
        result = await this.showMock(name);
      }
    } finally {
      this.sdk.audio.duck(false);
      if (this.onEnd) this.onEnd(name);
    }
    this.sdk.track(result.rewarded ? "ad_completed" : "ad_shown", { placement: name, provider: this.provider });
    return result;
  }

  showBridge(name, context) {
    const bridge = this.cfg.providerConfig.siteBridge || {};
    return new Promise((resolve) => {
      let settled = false;
      const finish = (payload) => {
        if (settled) return;
        settled = true;
        window.removeEventListener("message", onMessage);
        clearTimeout(timeout);
        resolve({ shown: !!payload.shown, rewarded: !!payload.rewarded });
      };
      const onMessage = (event) => {
        const data = event.data || {};
        if (data.type !== bridge.resultEvent) return;
        finish(data);
      };
      const timeout = setTimeout(() => finish({ shown: false }), bridge.fillTimeoutMs || 9000);
      window.addEventListener("message", onMessage);
      try {
        window.parent.postMessage({
          type: bridge.requestEvent || "PIPY_AD_REQUEST",
          placement: name,
          format: this.placement(name).format,
          context: context || {},
        }, "*");
      } catch (err) {
        finish({ shown: false });
      }
    });
  }

  showMock(name) {
    return new Promise((resolve) => {
      const p = this.placement(name);
      const isRewarded = p.format === "rewarded";
      const root = document.createElement("div");
      root.className = "ad-layer";
      root.innerHTML = [
        '<div class="ad-card" role="dialog" aria-modal="true">',
        '  <div class="ad-card__scan" aria-hidden="true"></div>',
        '  <p class="ad-card__tag">' + this.sdk.t("ads.label") + "</p>",
        '  <div class="ad-card__art"><span>NEON VAULT</span></div>',
        '  <p class="ad-card__text">' + this.sdk.t("ads.loading") + "</p>",
        '  <button type="button" class="btn btn--ghost ad-card__skip" disabled></button>',
        "</div>",
      ].join("");
      document.body.appendChild(root);
      this.overlay = root;
      const skip = root.querySelector(".ad-card__skip");
      let left = 3;
      skip.textContent = this.sdk.t("ads.skip", { s: left });
      const close = (rewarded) => {
        clearInterval(this.timer);
        root.classList.add("is-leaving");
        setTimeout(() => root.remove(), 320);
        this.overlay = null;
        resolve({ shown: true, rewarded: rewarded || isRewarded });
      };
      skip.addEventListener("click", () => close(isRewarded));
      this.timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(this.timer);
          skip.disabled = false;
          skip.textContent = isRewarded ? this.sdk.t("ads.reward") : this.sdk.t("common.close");
          setTimeout(() => close(isRewarded), isRewarded ? 900 : 0);
        } else {
          skip.textContent = this.sdk.t("ads.skip", { s: left });
        }
      }, 1000);
      requestAnimationFrame(() => root.classList.add("is-visible"));
    });
  }

  async reward(name) {
    const res = await this.show(name, {});
    return !!res.rewarded;
  }

  /* Kept for parity with the shared SDK's ad surface. */
  canShowAd(name) {
    return this.canShow(name);
  }

  showInterstitial(name) {
    return this.show(name, {});
  }

  showRewarded(name) {
    return this.reward(name);
  }
}
