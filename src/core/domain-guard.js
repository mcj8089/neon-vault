/* =========================================================================
   Domain lock
   -------------------------------------------------------------------------
   Allowed: localhost, 127.0.0.1, pipygames.com and its subdomains, plus
   file:// so the offline single-file build runs. Any other host gets a
   three-second notice and is sent to the official floor.
   ========================================================================= */

export class DomainGuard {
  constructor(cfg) {
    this.cfg = cfg;
    this.host = (window.location.hostname || "").toLowerCase().replace(/\.$/, "");
    this.protocol = window.location.protocol;
    this.state = this.check();
    this.redirectStarted = false;
    this.timer = 0;
  }

  matchesHost(host) {
    if (!host) return false;
    if ((this.cfg.allowedHosts || []).indexOf(host) >= 0) return true;
    const subdomains = this.cfg.allowSubdomainsOf || [];
    return subdomains.some((base) => host === base || host.endsWith("." + base));
  }

  check() {
    if (!this.cfg.enabled) return { allowed: true, reason: "disabled" };
    if (this.protocol === "file:" && this.cfg.allowFileProtocol) {
      return { allowed: true, reason: "file" };
    }
    if ((this.cfg.allowedProtocols || []).indexOf(this.protocol) < 0) {
      return { allowed: false, reason: "protocol" };
    }
    if (this.matchesHost(this.host)) return { allowed: true, reason: "host" };
    return { allowed: false, reason: "host" };
  }

  get allowed() {
    return this.state.allowed;
  }

  /* Calls onTick(left, total) once per second, then navigates. */
  startRedirect(onTick) {
    if (this.allowed || this.redirectStarted) return;
    this.redirectStarted = true;
    const delay = Math.max(500, Number(this.cfg.redirectDelay) || 3000);
    const total = Math.ceil(delay / 1000);
    let left = total;
    if (onTick) onTick(left, total);
    this.timer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(this.timer);
        if (onTick) onTick(0, total);
        try {
          window.location.replace(this.cfg.redirectUrl);
        } catch (err) { /* stay on the notice if navigation is blocked */ }
        return;
      }
      if (onTick) onTick(left, total);
    }, 1000);
  }

  stop() {
    clearInterval(this.timer);
  }
}
