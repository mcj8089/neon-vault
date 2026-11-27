/* =========================================================================
   Analytics
   -------------------------------------------------------------------------
   Local-first event buffer (capped) with an optional endpoint. If the shared
   Pipy SDK is present its tracker is used as well, but a missing SDK or a
   blocked network never affects play.
   ========================================================================= */

const BUFFER_KEY = "neon-vault.events.v1";
const MAX_EVENTS = 200;

export class Analytics {
  constructor(gameConfig, i18n) {
    this.config = gameConfig.analytics || {};
    this.i18n = i18n;
    this.sessionId = "nv-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
    this.queue = this.read();
    this.debug = this.config.debug || /[?&]debug=1/.test(location.search);
    this.flushTimer = 0;
    this.startFlush();
  }

  read() {
    try {
      const raw = JSON.parse(localStorage.getItem(BUFFER_KEY) || "[]");
      return Array.isArray(raw) ? raw.slice(-MAX_EVENTS) : [];
    } catch (err) {
      return [];
    }
  }

  persist() {
    try {
      localStorage.setItem(BUFFER_KEY, JSON.stringify(this.queue.slice(-MAX_EVENTS)));
    } catch (err) { /* ignore */ }
  }

  startFlush() {
    if (!this.config.endpoint) return;
    this.flushTimer = setInterval(() => this.flush(), this.config.flushMs || 15000);
  }

  track(name, props) {
    if (!this.config.enabled) return;
    const event = {
      e: name,
      t: Date.now(),
      s: this.sessionId,
      lang: this.i18n ? this.i18n.locale : "en",
      v: 1,
      p: props || {},
    };
    this.queue.push(event);
    if (this.queue.length > MAX_EVENTS) this.queue.splice(0, this.queue.length - MAX_EVENTS);
    this.persist();
    if (this.debug) console.info("[NeonVault]", name, event.p);
    this.forward(event);
  }

  forward(event) {
    try {
      if (window.PipyGames && typeof window.PipyGames.track === "function") {
        window.PipyGames.track(event.e, event.p);
      } else if (window.GameSDK && window.GameSDK.tracking && typeof window.GameSDK.trackCustom === "function") {
        window.GameSDK.trackCustom(event.e, event.p);
      }
    } catch (err) { /* never break play */ }
  }

  flush() {
    if (!this.config.endpoint || !this.queue.length) return;
    const batch = this.queue.splice(0, this.queue.length);
    try {
      fetch(this.config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app: "neon-vault", events: batch }),
        keepalive: true,
      }).catch(() => {
        this.queue = batch.concat(this.queue).slice(-MAX_EVENTS);
        this.persist();
      });
    } catch (err) {
      this.queue = batch.concat(this.queue).slice(-MAX_EVENTS);
    }
  }

  summary() {
    return { buffered: this.queue.length, session: this.sessionId };
  }
}
