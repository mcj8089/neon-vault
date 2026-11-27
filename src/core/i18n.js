/* =========================================================================
   i18n
   -------------------------------------------------------------------------
   One locale is active per build. There is no in-game switch: config drives
   it, and ?lang= is only a QA hook. Placeholders use {name}.
   ========================================================================= */

import { LOCALES } from "../../config/locales.js";

export class I18n {
  constructor(gameConfig) {
    this.config = gameConfig.locale;
    this.supported = gameConfig.locale.supported || ["en"];
    this.locale = this.resolve();
    this.bundle = LOCALES[this.locale] || LOCALES.en;
    this.fallback = LOCALES.en;
    this.listeners = [];
    document.documentElement.lang = this.locale === "zh" ? "zh-CN" : "en";
  }

  resolve() {
    let wanted = this.config.default || "en";
    try {
      const param = new URLSearchParams(window.location.search).get(this.config.queryParam || "lang");
      if (param && this.supported.indexOf(param) >= 0) wanted = param;
    } catch (err) { /* ignore */ }
    if (this.supported.indexOf(wanted) < 0) wanted = "en";
    return wanted;
  }

  t(key, vars) {
    let text = this.bundle[key];
    if (text == null) text = this.fallback[key];
    if (text == null) return key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] != null ? String(vars[name]) : match));
    }
    return text;
  }

  has(key) {
    return this.bundle[key] != null || this.fallback[key] != null;
  }

  onChange(fn) {
    this.listeners.push(fn);
  }

  setLocale(locale) {
    if (this.supported.indexOf(locale) < 0) return;
    this.locale = locale;
    this.bundle = LOCALES[locale] || LOCALES.en;
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    this.listeners.forEach((fn) => fn(locale));
  }

  /* Fills every [data-i18n] node, plus aria-label / title variants. */
  apply(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = this.t(el.getAttribute("data-i18n"));
    });
    scope.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", this.t(el.getAttribute("data-i18n-aria")));
    });
    scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.setAttribute("title", this.t(el.getAttribute("data-i18n-title")));
    });
    scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", this.t(el.getAttribute("data-i18n-placeholder")));
    });
  }
}
