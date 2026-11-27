/* =========================================================================
   Screen controller
   -------------------------------------------------------------------------
   Owns the loader, lobby, floor, table HUD, result dialogs, settings, the
   Vee tutorial overlay, the share panel and every transition between them.
   Game rules stay in LevelSession; this file only listens, paints and
   translates intent into calls.
   ========================================================================= */

import { LEVELS, TOTAL_LEVELS, getLevel, levelNameKey, levelSubKey, roman } from "../../config/levels.js";
import { scenePath, PLATES, assetUrl, preloadImages } from "../core/assets.js";
import { formatClock, clamp, escapeHtml, wait } from "../core/utils.js";
import { LevelSession } from "../game/engine.js";
import { Tutorial } from "../game/tutorial.js";
import { BoardView } from "./board.js";
import { SharePanel } from "./share.js";
import { uiIcon } from "./icons.js";

const $ = (id) => document.getElementById(id);

const STAR_ICON = uiIcon("star");

export class UI {
  constructor(options) {
    this.sdk = options.sdk;
    this.effects = options.effects;
    this.ambient = options.ambient;
    this.session = null;
    this.currentLevel = null;
    this.screen = "menu";
    this.screenNames = ["menu", "levels", "game"];
    this.modalOpen = false;
    this.modalDismissible = false;
    this.modalOnClose = null;
    this.audioStarted = false;
    this.blackoutActive = false;
    this.blackoutTimer = 0;
    this.sharePausedGame = false;
    this.settingsPausedGame = false;
    this.autoPaused = false;
    this.previousBest = 0;
    this.lastResult = null;
    this.lastShareContext = null;
    this.messageTimer = 0;
    this.toastTimeout = 0;
    this.loaderDone = false;
    this.currentProgress = 0;
    this.heroPath = window.matchMedia("(max-width: 900px)").matches ? "assets/images/hero-960.webp" : PLATES.hero;
    this.cacheRefs();
    this.board = new BoardView(this.refs.board, this.sdk, (index) => this.handleFlip(index));
    this.tutorial = new Tutorial({
      sdk: this.sdk,
      board: this.board,
      effects: this.effects,
      root: this.refs.tutorial,
      onFinish: () => this.onTutorialDone(),
    });
    this.share = new SharePanel({
      sdk: this.sdk,
      root: this.refs.sharePanel,
      toast: (message, type) => this.toast(message, type),
      onClose: () => this.onShareClosed(),
    });
  }

  cacheRefs() {
    this.refs = {
      loader: $("loader"), loaderArt: $("loaderArt"), loaderDial: $("loaderDial"),
      loaderProgress: $("loaderProgress"), loaderPct: $("loaderPct"),
      loaderStatus: $("loaderStatus"), loaderSkip: $("loaderSkip"),
      domainScreen: $("domainScreen"), domainArt: $("domainArt"), domainCount: $("domainCount"),
      shell: $("shell"), menu: $("screenMenu"), levels: $("screenLevels"), game: $("screenGame"),
      navBack: $("navBack"), topTitle: $("topTitle"), btnMusic: $("btnMusic"), btnSound: $("btnSound"),
      btnShareTop: $("btnShareTop"), btnSettings: $("btnSettings"),
      menuArt: $("menuArt"), menuLogo: $("menuLogo"), menuBest: $("menuBest"),
      menuProgress: $("menuProgress"), btnContinue: $("btnContinue"), continueLabel: $("continueLabel"),
      continueMeta: $("continueMeta"), btnLevels: $("btnLevels"), btnHow: $("btnHow"),
      btnShareMenu: $("btnShareMenu"), menuTableCard: $("menuTableCard"), menuCardArt: $("menuCardArt"),
      menuCardName: $("menuCardName"), menuCardSub: $("menuCardSub"), menuCardMeta: $("menuCardMeta"),
      menuGuide: $("menuGuide"), menuGuideQuote: $("menuGuideQuote"), btnPipy: $("btnPipy"),
      levelsArt: $("levelsArt"), levelsProgress: $("levelsProgress"), levelsBar: $("levelsBar"),
      levelGrid: $("levelGrid"),
      gameScene: $("gameScene"), hudTableEyebrow: $("hudTableEyebrow"), hudTableName: $("hudTableName"),
      hudBank: $("hudBank"), hudClock: $("hudClock"), clockArc: $("clockArc"), clockHint: $("clockHint"),
      clockPanel: $("clockPanel"), hudTurns: $("hudTurns"), turnsHint: $("turnsHint"), turnsPanel: $("turnsPanel"),
      hudHeat: $("hudHeat"), heatPanel: $("heatPanel"), hudPairs: $("hudPairs"), hudPairsBar: $("hudPairsBar"),
      pairsLabel: $("pairsLabel"), hudHint: $("hudHint"), btnHint: $("btnHint"), btnPause: $("btnPause"),
      bossDock: $("bossDock"), bossPortrait: $("bossPortrait"), bossMeter: $("bossMeter"),
      bossPairs: $("bossPairs"), bossState: $("bossState"), bossTaunt: $("bossTaunt"),
      gameBadges: $("gameBadges"), gameMessage: $("gameMessage"), gameProgress: $("gameProgress"),
      gameProgressLabel: $("gameProgressLabel"), board: $("board"), blackout: $("blackout"),
      modalHost: $("modalHost"), modal: $("modal"), modalScrim: $("modalScrim"),
      toastRegion: $("toastRegion"), tutorial: $("tutorial"), sharePanel: $("sharePanel"),
      fx: $("fx"), ambient: $("ambient"),
    };
    this.screens = { menu: this.refs.menu, levels: this.refs.levels, game: this.refs.game };
  }

  async boot() {
    this.fillIcons();
    this.applyAssets();
    this.applySavedPreferences();
    this.sdk.i18n.apply(document);
    this.applyMeta();
    this.applyStaticCopy();
    if (!this.sdk.guard.allowed) {
      this.showDomain();
      return;
    }
    this.bind();
    this.refreshMenu();
    this.renderLevels();
    this.showScreen("menu", { instant: true });
    this.startLoader();
  }

  fillIcons() {
    document.querySelectorAll("[data-icon]").forEach((node) => {
      node.innerHTML = uiIcon(node.dataset.icon);
    });
  }

  applyAssets() {
    this.setBg(this.refs.loaderArt, this.heroPath);
    this.setBg(this.refs.menuArt, this.heroPath);
    this.setBg(this.refs.domainArt, this.heroPath);
    this.refs.menuLogo.src = assetUrl(PLATES.logo);
    this.refs.menuGuide.src = assetUrl(PLATES.guide);
    this.refs.bossPortrait.src = assetUrl(PLATES.boss);
    const current = getLevel(this.sdk.save.data.currentLevel);
    this.setBg(this.refs.menuCardArt, scenePath(current.scene));
    this.setBg(this.refs.levelsArt, scenePath(current.scene));
  }

  applySavedPreferences() {
    const settings = this.sdk.save.settings;
    document.documentElement.classList.toggle("reduce-motion", !!settings.reducedMotion);
    this.effects.setReduced(!!settings.reducedMotion);
    if (settings.reducedMotion) this.ambient.setHidden(true);
    this.updateAudioButtons();
  }

  applyMeta() {
    document.title = this.sdk.t("meta.title");
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", this.sdk.t("meta.description"));
  }

  applyStaticCopy() {
    this.refs.menuGuideQuote.textContent = this.sdk.t("tutorial.welcome");
    this.refs.pairsLabel.textContent = this.sdk.t("hud.pairsLabel");
    this.refs.levelsProgress.textContent = this.sdk.t("levels.progress", { done: 0, total: TOTAL_LEVELS });
  }

  /* ------------------------------------------------------------- loader */
  startLoader() {
    this.refs.loaderSkip.addEventListener("click", () => {
      this.setProgress(100);
      this.finishLoader(true);
    });
    this.setProgress(6);
    const started = performance.now();
    const scenes = [];
    for (let i = 1; i <= 12; i++) scenes.push(scenePath(i));
    const paths = [
      this.heroPath, PLATES.hero, PLATES.boss, PLATES.cardBack, PLATES.felt,
      PLATES.guide, PLATES.logo, PLATES.qr, PLATES.favicon || "assets/images/favicon.png",
    ].concat(scenes);
    const prepared = (async () => {
      try {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
      } catch (err) { /* fonts are optional */ }
      this.setProgress(15);
      await preloadImages(paths, (done, total) => {
        this.setProgress(15 + Math.round((done / total) * 74));
      });
      this.setProgress(92);
      await wait(Math.max(0, 1500 - (performance.now() - started)));
      this.setProgress(100);
      this.finishLoader(false);
    })();
    return prepared;
  }

  setProgress(value) {
    const pct = Math.round(clamp(value, 0, 100));
    this.currentProgress = pct;
    this.refs.loaderProgress.style.strokeDashoffset = String(100 - pct);
    this.refs.loaderPct.textContent = pct + "%";
    this.refs.loaderDial.style.setProperty("--p", String(pct));
    const line = pct < 30 ? "loader.line1" : pct < 58 ? "loader.line2" : pct < 86 ? "loader.line3" : pct < 100 ? "loader.line4" : "loader.ready";
    this.refs.loaderStatus.textContent = this.sdk.t(line);
    const thresholds = [15, 38, 62, 88];
    this.refs.loader.querySelectorAll(".loader__steps i").forEach((dot, index) => {
      dot.classList.toggle("is-on", pct >= thresholds[index]);
    });
    if (pct >= 100) this.refs.loader.classList.add("is-charged");
  }

  finishLoader(skipped) {
    if (this.loaderDone) return;
    this.loaderDone = true;
    this.setProgress(100);
    this.refs.shell.hidden = false;
    this.refs.loader.classList.add("is-ready");
    this.refs.loaderStatus.textContent = this.sdk.t("loader.ready");
    this.refs.shell.classList.add("is-live");
    const waitMs = skipped ? 80 : 480;
    setTimeout(() => this.refs.loader.classList.add("is-leaving"), waitMs);
    setTimeout(() => {
      this.refs.loader.hidden = true;
      this.refs.loader.setAttribute("aria-hidden", "true");
    }, waitMs + 1050);
  }

  showDomain() {
    this.refs.loader.hidden = true;
    this.refs.domainScreen.hidden = false;
    this.setBg(this.refs.domainArt, this.heroPath);
    this.sdk.i18n.apply(this.refs.domainScreen);
    this.refs.domainCount.textContent = this.sdk.t("domain.redirect", { s: 3 });
    document.body.classList.add("is-domain");
    this.sdk.guard.startRedirect((left) => {
      this.refs.domainCount.textContent = left > 0
        ? this.sdk.t("domain.redirect", { s: left })
        : this.sdk.t("app.loading");
    });
  }

  setBg(el, path) {
    if (!el) return;
    el.style.backgroundImage = 'url("' + assetUrl(path) + '")';
  }

  /* --------------------------------------------------------------- audio */
  ensureAudio() {
    if (this.audioStarted) return;
    this.audioStarted = true;
    const ready = this.sdk.audio.unlock();
    if (ready && ready.then) {
      ready.then(() => {
        if (!this.sdk.audio.currentTrack) {
          this.sdk.audio.playMusic(this.currentLevel && this.currentLevel.boss ? "boss" : "floor");
        }
      }).catch(() => {});
    }
  }

  updateAudioButtons() {
    const settings = this.sdk.save.settings;
    this.refs.btnMusic.innerHTML = uiIcon(settings.music ? "music" : "mute");
    this.refs.btnSound.innerHTML = uiIcon(settings.sfx ? "sound" : "mute");
    this.refs.btnMusic.classList.toggle("is-off", !settings.music);
    this.refs.btnSound.classList.toggle("is-off", !settings.sfx);
  }

  setMusic(on) {
    this.ensureAudio();
    this.sdk.setAudioSettings({ music: !!on });
    if (on) {
      this.sdk.audio.playMusic(this.screen === "game" && this.currentLevel && this.currentLevel.boss ? "boss" : "floor");
    } else {
      this.sdk.audio.pauseMusic();
    }
    this.updateAudioButtons();
    this.toast(this.sdk.t(on ? "toast.musicOn" : "toast.musicOff"));
  }

  setSfx(on) {
    this.ensureAudio();
    this.sdk.setAudioSettings({ sfx: !!on });
    this.updateAudioButtons();
    if (on) this.sdk.audio.playSfx("click");
    this.toast(this.sdk.t(on ? "toast.soundOn" : "toast.soundOff"));
  }

  setReducedMotion(on) {
    this.sdk.setReducedMotion(!!on);
    this.effects.setReduced(!!on);
    this.ambient.setHidden(!!on);
  }

  toggleMusic() {
    this.setMusic(!this.sdk.save.settings.music);
  }

  toggleSound() {
    this.setSfx(!this.sdk.save.settings.sfx);
  }

  /* ------------------------------------------------------------ bindings */
  bind() {
    const refs = this.refs;
    this.ensureAudio = this.ensureAudio.bind(this);

    document.addEventListener("pointerdown", () => this.ensureAudio(), { once: true, passive: true });
    document.addEventListener("keydown", () => this.ensureAudio(), { once: true });

    refs.btnContinue.addEventListener("click", () => this.continueRun());
    refs.menuTableCard.addEventListener("click", () => this.continueRun());
    refs.btnLevels.addEventListener("click", () => {
      this.sdk.audio.playSfx("click");
      this.sdk.audio.playMusic("floor");
      this.showScreen("levels");
    });
    refs.btnHow.addEventListener("click", () => this.openHelp());
    refs.btnShareMenu.addEventListener("click", () => this.openShare("menu"));
    refs.btnPipy.addEventListener("click", () => this.sdk.openExternal("https://pipygames.com"));

    refs.navBack.addEventListener("click", () => {
      if (this.screen === "game") this.openPause();
      else this.showScreen("menu");
    });
    refs.btnMusic.addEventListener("click", () => this.toggleMusic());
    refs.btnSound.addEventListener("click", () => this.toggleSound());
    refs.btnShareTop.addEventListener("click", () => this.openShare(this.screen === "game" ? "game" : "menu"));
    refs.btnSettings.addEventListener("click", () => this.openSettings());
    refs.btnHint.addEventListener("click", () => this.useHint());
    refs.btnPause.addEventListener("click", () => this.openPause());

    refs.levelGrid.addEventListener("click", (event) => {
      const card = event.target.closest("[data-level]");
      if (!card) return;
      const id = Number(card.dataset.level);
      if (id > this.sdk.save.unlocked) {
        this.toast(this.sdk.t("toast.locked"));
        return;
      }
      this.startLevel(id);
    });

    refs.modalScrim.addEventListener("click", () => {
      if (this.modalOpen && this.modalDismissible) this.closeModal(false);
    });

    document.addEventListener("keydown", (event) => this.handleKey(event));
    document.addEventListener("pointermove", (event) => this.moveBlackout(event), { passive: true });
    document.addEventListener("touchmove", (event) => {
      if (this.blackoutActive && event.touches[0]) this.moveBlackout(event.touches[0]);
    }, { passive: true });
    document.addEventListener("visibilitychange", () => this.onVisibility());
  }

  handleKey(event) {
    const tag = (event.target && event.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || (event.target && event.target.isContentEditable)) return;
    if (!this.refs.sharePanel.hidden) return;
    if (!this.refs.domainScreen.hidden) return;
    if (this.modalOpen) {
      if (event.key === "Escape" && this.modalDismissible) {
        event.preventDefault();
        this.closeModal(false);
      }
      return;
    }
    if (this.tutorial.active) return;
    if (this.screen === "game") {
      if (event.key === "Escape" || event.key === "p" || event.key === "P") {
        event.preventDefault();
        this.openPause();
        return;
      }
      if (event.key === "h" || event.key === "H") {
        event.preventDefault();
        this.useHint();
        return;
      }
      if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        this.toggleMusic();
        return;
      }
      if (event.key.indexOf("Arrow") === 0) {
        this.navigateBoard(event);
        return;
      }
    } else if (this.screen === "levels" && event.key === "Escape") {
      this.showScreen("menu");
    }
  }

  navigateBoard(event) {
    const nodes = this.board.nodes;
    if (!nodes.length) return;
    let index = nodes.indexOf(document.activeElement);
    if (index < 0) index = 0;
    const cols = this.board.cols;
    const rows = this.board.rows;
    const row = Math.floor(index / cols);
    const col = index % cols;
    if (event.key === "ArrowRight") index = row * cols + Math.min(cols - 1, col + 1);
    if (event.key === "ArrowLeft") index = row * cols + Math.max(0, col - 1);
    if (event.key === "ArrowUp") index = Math.max(0, (row - 1) * cols + col);
    if (event.key === "ArrowDown") index = Math.min(nodes.length - 1, Math.min(rows - 1, row + 1) * cols + col);
    if (event.key === "Home") index = 0;
    if (event.key === "End") index = nodes.length - 1;
    event.preventDefault();
    nodes[index].focus();
  }

  onVisibility() {
    if (document.hidden) {
      if (this.screen === "game" && this.session && !this.session.finished && !this.session.paused) {
        this.session.setPaused(true);
        this.board.setPaused(true);
        this.autoPaused = true;
      }
    } else if (this.autoPaused) {
      this.autoPaused = false;
      this.openPause();
    }
  }

  moveBlackout(event) {
    if (!this.blackoutActive) return;
    const rect = this.refs.blackout.getBoundingClientRect();
    this.refs.blackout.style.setProperty("--sx", (event.clientX - rect.left) + "px");
    this.refs.blackout.style.setProperty("--sy", (event.clientY - rect.top) + "px");
  }

  /* ------------------------------------------------------------ screens */
  showScreen(name, options) {
    const opts = options || {};
    if (this.screen === name && !opts.instant) {
      if (name === "menu") this.refreshMenu();
      if (name === "levels") this.renderLevels();
      return;
    }
    this.screenNames.forEach((key) => {
      const el = this.screens[key];
      if (key === name) {
        el.hidden = false;
        el.classList.remove("is-active");
        if (opts.instant) el.classList.add("is-active");
        else requestAnimationFrame(() => el.classList.add("is-active"));
      } else {
        el.classList.remove("is-active");
        el.hidden = true;
      }
    });
    this.screen = name;
    this.refs.navBack.hidden = name === "menu";
    this.refs.shell.classList.toggle("is-playing", name === "game");
    this.ambient.setPalette(name === "game" && this.currentLevel && this.currentLevel.boss ? "boss" : name);
    if (name === "menu") {
      this.refs.topTitle.textContent = "NEON VAULT";
      this.refreshMenu();
    } else if (name === "levels") {
      this.refs.topTitle.textContent = this.sdk.t("levels.title");
      this.renderLevels();
    } else if (name === "game") {
      this.refs.topTitle.textContent = this.currentLevel ? this.sdk.t(levelNameKey(this.currentLevel.id)) : "";
    }
  }

  continueRun() {
    this.ensureAudio();
    const id = Math.min(this.sdk.save.unlocked, this.sdk.save.data.currentLevel || 1);
    this.startLevel(id || 1);
  }

  refreshMenu() {
    const save = this.sdk.save.data;
    const level = getLevel(clamp(save.currentLevel || 1, 1, TOTAL_LEVELS));
    this.currentLevel = this.currentLevel || level;
    this.refs.menuBest.textContent = "$" + this.sdk.money(save.bestScore || 0);
    this.refs.menuProgress.textContent = this.sdk.save.clearedCount() + " / " + TOTAL_LEVELS;
    this.refs.continueLabel.textContent = this.sdk.t(save.currentLevel > 1 ? "menu.resumeAt" : "menu.startAt", { roman: roman(level.id) });
    this.refs.continueMeta.textContent = this.sdk.t(levelNameKey(level.id)) + " · " + this.sdk.t("levels.pairs", { n: level.pairs });
    this.setBg(this.refs.menuCardArt, scenePath(level.scene));
    this.setBg(this.refs.levelsArt, scenePath(level.scene));
    this.refs.menuCardName.textContent = this.sdk.t(levelNameKey(level.id));
    this.refs.menuCardSub.textContent = this.sdk.t(levelSubKey(level.id));
    this.refs.menuCardMeta.innerHTML =
      "<span>" + this.sdk.t("levels.pairs", { n: level.pairs }) + "</span>" +
      "<span>" + this.sdk.t("levels.time", { n: level.time }) + "</span>" +
      "<span>" + this.sdk.t("levels.turns", { n: level.turns }) + "</span>";
    this.refs.menuGuideQuote.textContent = this.sdk.t("tutorial.welcome");
    this.refs.menuTableCard.classList.toggle("is-boss", !!level.boss);
  }

  renderLevels() {
    const save = this.sdk.save.data;
    const best = save.best || {};
    const stars = save.stars || {};
    this.refs.levelGrid.innerHTML = LEVELS.map((level) => {
      const unlocked = level.id <= save.unlocked;
      const earned = Number(stars[level.id]) || 0;
      const levelBest = Number(best[level.id]) || 0;
      const isCurrent = level.id === save.currentLevel;
      const cls = [
        "level-card",
        unlocked ? "is-unlocked" : "is-locked",
        earned ? "is-cleared" : "",
        level.boss ? "is-boss" : "",
        level.gold ? "has-gold" : "",
        isCurrent ? "is-current" : "",
      ].filter(Boolean).join(" ");
      const starMarkup = [0, 1, 2].map((i) => '<i class="' + (i < earned ? "is-on" : "") + '">' + STAR_ICON + "</i>").join("");
      const tags = [
        level.gold ? '<span class="level-card__tag level-card__tag--gold">' + uiIcon("spark") + this.sdk.t("levels.gold") + "</span>" : "",
        level.boss ? '<span class="level-card__tag level-card__tag--boss">' + uiIcon("trophy") + this.sdk.t("levels.boss") + "</span>" : "",
      ].join("");
      return (
        '<button type="button" class="' + cls + '" data-level="' + level.id + '"' + (unlocked ? "" : ' aria-disabled="true"') + ">" +
        '  <span class="level-card__art" style="background-image:url(\'' + assetUrl(scenePath(level.scene)) + '\')">' +
        '    <span class="level-card__shade"></span>' +
        '    <span class="level-card__roman">' + roman(level.id) + "</span>" +
        '    <span class="level-card__diff">' + this.sdk.t("difficulty." + level.difficulty) + "</span>" +
        "  </span>" +
        '  <span class="level-card__body">' +
        '    <span class="level-card__top"><strong>' + escapeHtml(this.sdk.t(levelNameKey(level.id))) + "</strong>" +
        '    <span class="level-card__stars">' + starMarkup + "</span></span>" +
        '    <span class="level-card__sub">' + escapeHtml(this.sdk.t(levelSubKey(level.id))) + "</span>" +
        '    <span class="level-card__meta">' +
        '      <span>' + uiIcon("cards") + this.sdk.t("levels.pairs", { n: level.pairs }) + "</span>" +
        '      <span>' + uiIcon("clock") + this.sdk.t("levels.time", { n: level.time }) + "</span>" +
        '      <span>' + uiIcon("flame") + this.sdk.t("levels.turns", { n: level.turns }) + "</span>" +
        "    </span>" +
        '    <span class="level-card__foot">' +
        '      <span class="level-card__best">' + (earned ? this.sdk.t("levels.best", { score: this.sdk.money(levelBest) }) : this.sdk.t("levels.notPlayed")) + "</span>" +
        '      <span class="level-card__tags">' + tags + "</span>" +
        "    </span>" +
        "  </span>" +
        (unlocked ? "" : '<span class="level-card__lock">' + uiIcon("lock") + "<span>" + this.sdk.t("levels.locked") + "</span></span>") +
        "</button>"
      );
    }).join("");
    const done = this.sdk.save.clearedCount();
    this.refs.levelsProgress.textContent = this.sdk.t("levels.progress", { done: done, total: TOTAL_LEVELS });
    this.refs.levelsBar.style.width = (done / TOTAL_LEVELS) * 100 + "%";
    const level = getLevel(save.currentLevel || 1);
    this.setBg(this.refs.levelsArt, scenePath(level.scene));
  }

  /* --------------------------------------------------------------- level */
  startLevel(id) {
    if (!this.sdk.guard.allowed) return;
    const level = getLevel(Number(id) || 1);
    if (level.id > this.sdk.save.unlocked) {
      this.toast(this.sdk.t("toast.locked"));
      return;
    }
    this.ensureAudio();
    if (this.tutorial.active) this.tutorial.abort();
    this.closeModal(true);
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
    this.setBlackout(false);
    this.board.setPaused(false);
    this.board.setLocked(false);
    this.currentLevel = level;
    this.previousBest = Number(this.sdk.save.data.best[level.id]) || 0;
    this.lastResult = null;
    this.lastShareContext = null;
    this.sdk.save.setCurrent(level.id);
    this.sdk.ads.noteLevel(level.id);
    this.applyLevelArt(level);
    this.showScreen("game");
    this.refs.game.classList.remove("is-lost", "is-blackout");
    this.refs.game.classList.toggle("is-final", !!level.boss);
    this.refs.game.classList.add("is-dealing");
    setTimeout(() => this.refs.game.classList.remove("is-dealing"), 1000);
    this.setHudTable(level);
    this.setBadges(level);
    this.resetBoss(level);
    this.updateAudioButtons();
    const session = new LevelSession({
      sdk: this.sdk,
      level: level,
      runToken: Date.now(),
      hooks: this.createHooks(),
    });
    this.session = session;
    this.board.build(session.cards, level);
    this.updateHud(session.state);
    this.updateHeat(0, 1);
    this.updateClock(session.timeLeft);
    this.setMessage(this.sdk.t("game.dealing"), "calm", 900);
    this.sdk.audio.playSfx("deal");
    this.sdk.audio.playMusic(level.boss ? "boss" : "floor");
    this.ambient.setIntensity(level.boss ? 1.3 : 1.05);
    this.tutorial.maybeStart(level, session);
    session.begin();
    this.sdk.track("level_start", { level: level.id });
    setTimeout(() => {
      if (this.session === session && !session.finished && !this.tutorial.active) {
        this.setMessage(this.sdk.t("game.yourTurn"), "calm", 1500);
      }
    }, 900);
  }

  applyLevelArt(level) {
    this.setBg(this.refs.gameScene, scenePath(level.scene));
    this.setBg(this.refs.levelsArt, scenePath(level.scene));
    this.setBg(this.refs.menuCardArt, scenePath(level.scene));
    this.refs.game.classList.toggle("is-boss-table", !!level.boss);
  }

  setHudTable(level) {
    this.refs.hudTableEyebrow.textContent = this.sdk.t("game.tableOf", { roman: roman(level.id), total: TOTAL_LEVELS });
    this.refs.hudTableName.textContent = this.sdk.t(levelNameKey(level.id));
  }

  setBadges(level) {
    const badges = [];
    if (level.gold) {
      badges.push('<span class="badge badge--gold">' + uiIcon("spark") + this.sdk.t("game.goldBadge") + "</span>");
    }
    if (level.boss) {
      badges.push('<span class="badge badge--boss">' + uiIcon("trophy") + this.sdk.t("game.bossBadge") + "</span>");
    }
    this.refs.gameBadges.innerHTML = badges.join("");
  }

  resetBoss(level) {
    const dock = this.refs.bossDock;
    dock.hidden = !level.boss;
    dock.classList.remove("is-enraged", "is-warning", "is-defeated");
    this.refs.bossTaunt.hidden = true;
    if (!level.boss) return;
    this.refs.bossMeter.style.width = "100%";
    this.refs.bossPairs.textContent = this.sdk.t("boss.pairsLeft", { n: level.pairs });
    this.refs.bossState.textContent = this.sdk.t("hud.boss");
  }

  createHooks() {
    return {
      onBegin: () => {},
      onFlip: (card, index) => {
        this.board.reveal(index);
        this.tutorial.onFlip();
      },
      onTurns: () => {},
      onStats: (state) => this.updateHud(state),
      onClock: (time) => this.updateClock(time),
      onPause: (paused) => this.board.setPaused(paused),
      onMatch: (payload) => this.handleMatch(payload),
      onGold: (payload) => this.handleGold(payload),
      onMiss: (payload) => this.handleMiss(payload),
      onStreak: (streak, mult) => this.updateHeat(streak, mult),
      onHint: (pair, ms) => this.handleHint(pair, ms),
      onReshuffle: (cards) => this.handleReshuffle(cards),
      onBossWarn: (power) => this.handleBossWarn(power),
      onBossPower: (power, data) => this.handleBossPower(power, data),
      onBossTaunt: (index) => this.handleBossTaunt(index),
      onBossEnrage: () => this.handleBossEnrage(),
      onBossHealth: (remaining, total) => this.handleBossHealth(remaining, total),
      onWin: (result) => this.handleWin(result),
      onLose: (result) => this.handleLose(result),
    };
  }

  handleFlip(index) {
    if (!this.session) return;
    this.ensureAudio();
    this.session.flip(index);
  }

  useHint() {
    if (!this.session || this.session.finished || this.session.paused) return;
    if (this.tutorial.active && this.tutorial.step < 3) return;
    this.ensureAudio();
    this.session.useHint();
  }

  /* ---------------------------------------------------------------- HUD */
  updateHud(state) {
    if (!state) return;
    this.refs.hudBank.textContent = "$" + this.sdk.money(state.score);
    this.refs.hudTurns.textContent = String(state.turnsLeft);
    this.refs.hudHint.textContent = String(state.hintsLeft);
    this.refs.hudPairs.textContent = this.sdk.t("hud.pairs", { done: state.matched, total: state.total });
    this.refs.hudPairsBar.style.width = (state.total ? (state.matched / state.total) * 100 : 0) + "%";
    this.refs.gameProgress.style.width = (state.total ? (state.matched / state.total) * 100 : 0) + "%";
    this.refs.gameProgressLabel.textContent = state.matched + " / " + state.total;
    const lowTurns = state.turnsLeft <= 3;
    this.refs.turnsPanel.classList.toggle("is-low", lowTurns);
    this.refs.turnsHint.textContent = lowTurns ? this.sdk.t("hud.noTurns") : this.sdk.t("hud.turnUnit", { n: state.turnsLeft });
    this.refs.btnHint.disabled = state.hintsLeft <= 0;
    this.updateHeat(state.streak, this.multiplierFor(state.streak));
  }

  updateClock(time) {
    if (!this.session) return;
    const total = this.session.level.time;
    const ratio = clamp(time / total, 0, 1);
    this.refs.hudClock.textContent = formatClock(time);
    this.refs.clockArc.style.strokeDashoffset = String(100 - ratio * 100);
    const warn = ratio <= 0.25;
    this.refs.clockPanel.classList.toggle("is-warn", warn);
    this.refs.clockPanel.classList.toggle("is-critical", time <= 10);
    this.refs.clockHint.textContent = warn ? this.sdk.t("hud.clockWarn") : "";
  }

  multiplierFor(streak) {
    const table = this.sdk.game.scoring.streakMultipliers;
    return table[Math.min(streak, table.length - 1)];
  }

  updateHeat(streak, mult) {
    const value = mult || this.multiplierFor(streak);
    this.refs.hudHeat.textContent = "x" + value;
    this.refs.heatPanel.classList.toggle("is-hot", streak > 0);
    this.refs.heatPanel.dataset.level = String(streak || 0);
  }

  bumpBank() {
    const bank = this.refs.hudBank;
    bank.classList.remove("is-bumped");
    void bank.offsetWidth;
    bank.classList.add("is-bumped");
    setTimeout(() => bank.classList.remove("is-bumped"), 420);
  }

  setMessage(text, tone, ms) {
    clearTimeout(this.messageTimer);
    const el = this.refs.gameMessage;
    el.textContent = text || "";
    el.className = "game__message is-" + (tone || "calm");
    el.classList.remove("is-in");
    void el.offsetWidth;
    if (text) el.classList.add("is-in");
    if (ms) {
      this.messageTimer = setTimeout(() => {
        el.classList.remove("is-in");
      }, ms);
    }
  }

  cardIndex(card) {
    const index = this.board.indexOfUid(card.uid);
    return index >= 0 ? index : card.index;
  }

  /* -------------------------------------------------------------- effects */
  handleMatch(payload) {
    const aIndex = this.cardIndex(payload.a);
    const bIndex = this.cardIndex(payload.b);
    const rectA = this.board.rect(aIndex);
    const rectB = this.board.rect(bIndex);
    const key = payload.gold ? "gold" : (payload.a.suit === "hearts" || payload.a.suit === "diamonds" ? "magenta" : "cyan");
    const bankRect = this.refs.hudBank.getBoundingClientRect();
    const target = {
      x: bankRect.left + bankRect.width / 2,
      y: bankRect.top + bankRect.height / 2,
      onArrive: () => {
        this.bumpBank();
        this.sdk.audio.playSfx("chip", { throttle: 90, volume: 0.55 });
      },
    };
    if (rectA) this.effects.matchPop(rectA, key, target);
    if (rectB) this.effects.matchPop(rectB, key, target);
    const anchor = rectA || rectB;
    if (anchor) {
      const cx = rectA && rectB ? (rectA.left + rectB.left + rectB.width) / 2 : anchor.left + anchor.width / 2;
      const cy = Math.min(rectA ? rectA.top : anchor.top, rectB ? rectB.top : anchor.top);
      this.effects.floatText(cx, cy - 4, "+$" + this.sdk.money(payload.payout), payload.gold ? "gold" : "cyan");
    }
    this.board.matched([aIndex, bIndex]);
    const streakText = payload.streak >= 2
      ? this.sdk.t("game.streak", { mult: payload.multiplier })
      : this.sdk.t("game.match");
    this.setMessage(streakText + "  +$" + this.sdk.money(payload.payout), payload.gold ? "gold" : "good", 1500);
    this.tutorial.onMatch(payload);
    this.sdk.audio.playSfx("click", { volume: 0.4 });
  }

  handleGold(payload) {
    const index = this.cardIndex(payload.a);
    const rect = this.board.rect(index);
    const bankRect = this.refs.hudBank.getBoundingClientRect();
    if (rect) {
      this.effects.goldRush(rect, {
        x: bankRect.left + bankRect.width / 2,
        y: bankRect.top + bankRect.height / 2,
      }, this.sdk.t("game.goldSub"));
    }
    this.effects.flash("rgba(255,214,120,.36)", 0.3);
    this.refs.game.classList.add("is-gold-rush");
    setTimeout(() => this.refs.game.classList.remove("is-gold-rush"), 900);
    this.setMessage(this.sdk.t("game.gold") + "  " + this.sdk.t("game.goldSub"), "gold", 2400);
    this.toast(this.sdk.t("game.gold") + " · " + this.sdk.t("game.goldSub"), "gold");
  }

  handleMiss(payload) {
    const aIndex = this.cardIndex(payload.a);
    const bIndex = this.cardIndex(payload.b);
    const rectA = this.board.rect(aIndex);
    const rectB = this.board.rect(bIndex);
    this.board.wrong([aIndex, bIndex]);
    if (rectA) this.effects.missPuff(rectA, "red");
    if (rectB) this.effects.missPuff(rectB, "red");
    const anchor = rectA || rectB;
    if (anchor) this.effects.floatText(anchor.left + anchor.width / 2, anchor.top, "-$" + this.sdk.money(payload.penalty), "red");
    this.setMessage(this.sdk.t("game.miss") + "  -$" + this.sdk.money(payload.penalty), "bad", 1600);
    this.tutorial.onMiss();
    const session = this.session;
    this.board.setLocked(true);
    if (session) session.setInputLocked(true);
    setTimeout(() => {
      if (session !== this.session) return;
      this.board.conceal(aIndex);
      this.board.conceal(bIndex);
      this.board.setLocked(false);
      if (session && !session.finished) session.setInputLocked(false);
    }, 420);
  }

  handleHint(pair, ms) {
    const session = this.session;
    if (!session) return;
    const clockWasPaused = session.clockPaused;
    session.setClockPaused(true);
    session.setInputLocked(true);
    this.board.setLocked(true);
    this.board.peek(pair, ms);
    pair.forEach((index) => {
      const rect = this.board.rect(index);
      if (rect) this.effects.ring(rect.left + rect.width / 2, rect.top + rect.height / 2, "#28e6ff", rect.width * 0.8, 0.7);
    });
    this.setMessage(this.sdk.t("game.hintUsed"), "calm", ms);
    setTimeout(() => {
      if (session !== this.session || session.finished) return;
      session.setClockPaused(clockWasPaused);
      session.setInputLocked(false);
      this.board.setLocked(false);
    }, ms + 120);
    this.sdk.audio.playSfx("hint");
  }

  handleReshuffle(cards) {
    this.board.reshuffle(cards);
    this.setMessage(this.sdk.t("game.reshuffled"), "bad", 2600);
    this.effects.flash("rgba(120,30,255,.22)", 0.24);
  }

  /* ---------------------------------------------------------------- boss */
  handleBossWarn(power) {
    this.refs.bossDock.classList.add("is-warning");
    setTimeout(() => this.refs.bossDock.classList.remove("is-warning"), 1400);
    this.sdk.audio.playSfx("warn");
    const bossRect = this.refs.bossDock.getBoundingClientRect();
    const boardRect = this.refs.board.getBoundingClientRect();
    this.effects.lightning(
      bossRect.left + bossRect.width / 2,
      bossRect.top + bossRect.height / 2,
      boardRect.left + boardRect.width / 2,
      boardRect.top + boardRect.height / 2,
      "#c77dff"
    );
    this.setMessage(this.sdk.t("boss.warn") + " " + this.sdk.t("boss." + power), "boss", 1800);
  }

  handleBossPower(power, data) {
    this.refs.bossDock.classList.remove("is-warning");
    if (power === "blackout") {
      this.setBlackout(true, data && data.duration ? data.duration : this.sdk.game.boss.blackoutMs);
      this.effects.flash("rgba(255,255,255,.18)", 0.22);
      this.setMessage(this.sdk.t("boss.blackout") + " · " + this.sdk.t("boss.blackoutDesc"), "boss", 3200);
    } else if (power === "drain") {
      this.effects.flash("rgba(255,40,90,.28)", 0.3);
      this.refs.clockPanel.classList.add("is-drained");
      setTimeout(() => this.refs.clockPanel.classList.remove("is-drained"), 700);
      this.effects.shake(5);
      this.setMessage(this.sdk.t("boss.drain") + " · −" + (data && data.seconds ? data.seconds : 6) + "s", "bad", 2400);
    } else if (power === "shuffle") {
      this.setMessage(this.sdk.t("boss.shuffle") + " · " + this.sdk.t("boss.shuffleDesc"), "boss", 2800);
    }
  }

  setBlackout(active, duration) {
    clearTimeout(this.blackoutTimer);
    this.blackoutActive = !!active;
    this.refs.game.classList.toggle("is-blackout", this.blackoutActive);
    this.board.setBlackout(this.blackoutActive);
    if (!this.blackoutActive) return;
    const felt = this.refs.blackout.parentElement;
    if (felt) {
      this.refs.blackout.style.setProperty("--sx", felt.clientWidth / 2 + "px");
      this.refs.blackout.style.setProperty("--sy", felt.clientHeight / 2 + "px");
    }
    this.blackoutTimer = setTimeout(() => this.setBlackout(false), duration || 5200);
  }

  handleBossTaunt(index) {
    const key = "boss.taunt" + ((index % 4) + 1);
    this.refs.bossTaunt.textContent = this.sdk.t(key);
    this.refs.bossTaunt.hidden = false;
    this.refs.bossTaunt.classList.add("is-on");
    clearTimeout(this._tauntTimer);
    this._tauntTimer = setTimeout(() => {
      this.refs.bossTaunt.classList.remove("is-on");
      this._tauntTimer = setTimeout(() => { this.refs.bossTaunt.hidden = true; }, 320);
    }, this.sdk.game.boss.tauntMs);
    this.sdk.audio.playSfx("boss", { volume: 0.45 });
  }

  handleBossEnrage() {
    this.refs.bossDock.classList.add("is-enraged");
    this.refs.bossState.textContent = this.sdk.t("boss.enraged");
    this.effects.flash("rgba(255,46,136,.24)", 0.32);
    this.effects.shake(7);
    this.setMessage(this.sdk.t("boss.enraged"), "boss", 2400);
    this.sdk.audio.playSfx("boss");
  }

  handleBossHealth(remaining, total) {
    const ratio = total ? remaining / total : 0;
    this.refs.bossMeter.style.width = clamp(ratio * 100, 0, 100) + "%";
    this.refs.bossPairs.textContent = this.sdk.t("boss.pairsLeft", { n: remaining });
    this.refs.bossDock.classList.toggle("is-low", ratio <= this.sdk.game.boss.enrageAtRatio);
  }

  /* --------------------------------------------------------------- result */
  handleWin(result) {
    this.board.setLocked(true);
    this.effects.confetti();
    this.setMessage(result.isFinal ? this.sdk.t("boss.defeat") : this.sdk.t("game.winTitle"), "gold", 2600);
    if (result.isFinal) {
      this.refs.bossDock.classList.add("is-defeated");
      this.refs.bossState.textContent = this.sdk.t("game.finalTitle");
      this.effects.lightning(
        this.refs.bossDock.getBoundingClientRect().left + 80,
        180,
        window.innerWidth / 2,
        window.innerHeight / 2,
        "#f6cf7f"
      );
    }
    const delay = result.isFinal ? 1700 : 950;
    this.lastResult = result;
    this.lastShareContext = {
      kind: result.isFinal ? "victory" : "level",
      levelId: result.levelId,
      score: result.score,
      stars: result.stars,
      accuracy: result.accuracy,
      roman: roman(result.levelId),
    };
    setTimeout(() => {
      if (!this.session || this.session.level.id !== result.levelId || !this.session.finished) return;
      this.showWinDialog(result);
    }, delay);
  }

  handleLose(result) {
    this.board.setLocked(true);
    this.refs.game.classList.add("is-lost");
    this.effects.shake(8);
    this.effects.flash("rgba(255,20,60,.22)", 0.3);
    this.setMessage(this.sdk.t("end.reason." + (result.reason || "turns")), "bad", 2000);
    this.lastResult = result;
    setTimeout(() => {
      if (!this.session || this.session.level.id !== result.levelId) return;
      this.showLoseDialog(result);
    }, 720);
  }

  starsMarkup(stars) {
    return [1, 2, 3].map((value) =>
      '<span class="result-star ' + (value <= stars ? "is-on" : "") + '" style="--d:' + (value * 140) + 'ms">' + STAR_ICON + "</span>"
    ).join("");
  }

  showWinDialog(result) {
    const money = (value) => this.sdk.money(value);
    const nextId = Math.min(TOTAL_LEVELS, result.levelId + 1);
    const newBest = result.score > this.previousBest;
    const body =
      '<div class="result-hero">' +
      '  <div class="result-stars">' + this.starsMarkup(result.stars) + "</div>" +
      '  <div class="result-score"><span>$</span><strong>' + money(result.score) + "</strong></div>" +
      '  <p class="result-best">' + (newBest ? this.sdk.t("game.newBest") : this.sdk.t("game.best", { score: money(this.sdk.save.data.best[result.levelId] || result.score) })) + "</p>" +
      "</div>" +
      '<div class="result-stats">' +
      '  <div><span>' + this.sdk.t("game.timeLeft") + "</span><strong>" + formatClock(result.timeLeft) + "</strong></div>" +
      '  <div><span>' + this.sdk.t("game.turnsLeft") + "</span><strong>" + result.turnsLeft + "</strong></div>" +
      '  <div><span>' + this.sdk.t("game.accuracy") + "</span><strong>" + Math.round(result.accuracy * 100) + "%</strong></div>" +
      "</div>" +
      '<p class="result-flavor">' + (result.isFinal ? this.sdk.t("end.finalUnlocked") : this.sdk.t("end.nextUnlocked", { roman: roman(nextId) })) + "</p>";
    const actions = result.isFinal
      ? [
          { label: this.sdk.t("game.playAgain"), variant: "gold", icon: "play", onClick: () => this.playAgain() },
          { label: this.sdk.t("end.shareWin"), variant: "ghost", icon: "share", onClick: () => this.openShare("result") },
          { label: this.sdk.t("end.viewFloor"), variant: "ghost", icon: "cards", onClick: () => this.toFloor() },
        ]
      : [
          { label: this.sdk.t("game.next"), variant: "gold", icon: "arrow", onClick: () => this.nextLevel(result.levelId, nextId) },
          { label: this.sdk.t("game.shareResult"), variant: "ghost", icon: "share", onClick: () => this.openShare("result") },
          { label: this.sdk.t("end.viewFloor"), variant: "ghost", icon: "cards", onClick: () => this.toFloor() },
        ];
    this.openModal({
      kind: "win" + (result.isFinal ? " final" : ""),
      eyebrow: this.sdk.t(result.isFinal ? "game.lastTable" : "game.tableOf", { roman: roman(result.levelId), total: TOTAL_LEVELS }),
      title: result.isFinal ? this.sdk.t("game.finalTitle") : this.sdk.t("game.winTitle"),
      subtitle: result.isFinal ? this.sdk.t("game.finalSub", { score: money(result.score) }) : this.sdk.t("game.winSub", { score: money(result.score) }),
      body: body,
      actions: actions,
      dismissible: false,
    });
  }

  showLoseDialog(result) {
    const reasonKey = result.reason === "time" ? "end.reason.time" : result.reason === "quit" ? "end.reason.quit" : "end.reason.turns";
    const body =
      '<div class="result-hero result-hero--lose">' +
      '  <div class="result-reason">' + uiIcon("clock") + "<span>" + this.sdk.t(reasonKey) + "</span></div>" +
      '  <p class="result-flavor">' + this.sdk.t("end.playAgainHint") + "</p>" +
      "</div>" +
      '<div class="result-stats">' +
      '  <div><span>' + this.sdk.t("hud.pairsLabel") + "</span><strong>" + (result.matched || 0) + " / " + result.pairs + "</strong></div>" +
      '  <div><span>' + this.sdk.t("game.turnsLeft") + "</span><strong>" + result.turnsLeft + "</strong></div>" +
      '  <div><span>' + this.sdk.t("game.accuracy") + "</span><strong>" + Math.round(result.accuracy * 100) + "%</strong></div>" +
      "</div>";
    this.openModal({
      kind: "lose",
      eyebrow: this.sdk.t("game.tableOf", { roman: roman(result.levelId), total: TOTAL_LEVELS }),
      title: this.sdk.t("game.loseTitle"),
      subtitle: this.sdk.t("game.reason"),
      body: body,
      dismissible: false,
      actions: [
        { label: this.sdk.t("game.retry"), variant: "gold", icon: "cards", onClick: () => this.retryLevel(result.levelId) },
        { label: this.sdk.t("end.viewFloor"), variant: "ghost", icon: "levels", onClick: () => this.toFloor() },
      ],
    });
  }

  nextLevel(currentId, nextId) {
    this.closeModal(true);
    this.maybeAd("stageClear").then(() => this.startLevel(nextId));
  }

  retryLevel(levelId) {
    this.closeModal(true);
    this.maybeAd("gameOver").then(() => this.startLevel(levelId));
  }

  async maybeAd(name) {
    try {
      if (this.sdk.ads.canShow(name)) await this.sdk.ads.show(name);
    } catch (err) { /* ads never block the game */ }
  }

  playAgain() {
    this.closeModal(true);
    this.startLevel(1);
  }

  toFloor() {
    this.closeModal(true);
    this.leaveGame();
  }

  leaveGame() {
    if (this.tutorial.active) this.tutorial.abort();
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
    this.setBlackout(false);
    this.board.setPaused(false);
    this.board.setLocked(false);
    this.refs.game.classList.remove("is-lost", "is-final", "is-boss-table");
    this.refs.bossDock.hidden = true;
    this.sdk.audio.playMusic("floor");
    this.ambient.setIntensity(1);
    this.showScreen("levels");
  }

  onTutorialDone() {
    if (this.session && !this.session.finished) {
      this.setMessage(this.sdk.t("game.yourTurn"), "calm", 1500);
    }
  }

  /* ---------------------------------------------------------------- pause */
  openPause() {
    if (!this.session || this.session.finished || this.modalOpen) return;
    if (this.tutorial.active) return;
    this.session.setPaused(true);
    this.board.setPaused(true);
    const body =
      '<div class="pause-mark">' + uiIcon("pause") + "</div>" +
      '<div class="pause-stats">' +
      '  <div><span>' + this.sdk.t("common.level") + "</span><strong>" + roman(this.currentLevel.id) + "</strong></div>" +
      '  <div><span>' + this.sdk.t("hud.pairsLabel") + "</span><strong>" + this.session.matchedPairs + " / " + this.session.totalPairs + "</strong></div>" +
      '  <div><span>' + this.sdk.t("hud.time") + "</span><strong>" + formatClock(this.session.timeLeft) + "</strong></div>" +
      "</div>";
    this.openModal({
      kind: "pause",
      eyebrow: this.sdk.t("game.tableOf", { roman: roman(this.currentLevel.id), total: TOTAL_LEVELS }),
      title: this.sdk.t("game.pauseTitle"),
      subtitle: this.sdk.t("game.pauseSub"),
      body: body,
      dismissible: true,
      onClose: () => this.resumeGame(),
      actions: [
        { label: this.sdk.t("game.resume"), variant: "gold", icon: "play", onClick: () => { this.closeModal(true); this.resumeGame(); } },
        { label: this.sdk.t("game.restart"), variant: "ghost", icon: "cards", onClick: () => { this.closeModal(true); this.startLevel(this.currentLevel.id); } },
        { label: this.sdk.t("game.quit"), variant: "ghost", icon: "back", onClick: () => this.toFloor() },
      ],
    });
  }

  resumeGame() {
    if (this.session && !this.session.finished) {
      this.session.setPaused(false);
      this.board.setPaused(false);
      this.board.setLocked(false);
    }
  }

  /* --------------------------------------------------------------- panels */
  openHelp() {
    this.sdk.audio.playSfx("click");
    const steps = [
      ["help.s1Title", "help.s1"], ["help.s2Title", "help.s2"], ["help.s3Title", "help.s3"],
      ["help.s4Title", "help.s4"], ["help.s5Title", "help.s5"], ["help.s6Title", "help.s6"],
    ];
    const body =
      '<div class="help-grid">' + steps.map(([title, text], index) =>
        '<div class="help-step"><span class="help-step__num">' + (index + 1) + "</span>" +
        "<div><h3>" + this.sdk.t(title) + "</h3><p>" + this.sdk.t(text) + "</p></div></div>"
      ).join("") + "</div>" +
      '<div class="help-tips"><h3>' + this.sdk.t("help.tipTitle") + "</h3><ul>" +
      "<li>" + this.sdk.t("help.tip1") + "</li><li>" + this.sdk.t("help.tip2") + "</li><li>" + this.sdk.t("help.tip3") + "</li></ul></div>" +
      '<div class="help-foot"><div><span>' + this.sdk.t("help.controls") + "</span><p>" + this.sdk.t("help.controlsText") + "</p></div></div>";
    this.openModal({
      kind: "help",
      eyebrow: this.sdk.t("app.brand"),
      title: this.sdk.t("help.title"),
      subtitle: this.sdk.t("help.lead"),
      body: body,
      dismissible: true,
      actions: [{ label: this.sdk.t("common.close"), variant: "gold", icon: "check", onClick: () => this.closeModal(false) }],
    });
  }

  openSettings() {
    const settings = this.sdk.save.settings;
    if (this.screen === "game" && this.session && !this.session.finished && !this.session.paused) {
      this.session.setPaused(true);
      this.board.setPaused(true);
      this.settingsPausedGame = true;
    }
    const body =
      '<div class="settings-list">' +
      this.toggleRow("setMusic", "settings.music", "music", settings.music) +
      this.toggleRow("setSfx", "settings.sfx", "sound", settings.sfx) +
      this.toggleRow("setMotion", "settings.motion", "spark", settings.reducedMotion, "settings.motionHint") +
      "</div>" +
      '<div class="settings-lang"><span>' + this.sdk.t("settings.language") + "</span>" +
      "<strong>" + this.sdk.t("settings.languageValue") + "</strong><p>" + this.sdk.t("settings.languageHint") + "</p></div>" +
      '<div class="settings-about"><span>' + this.sdk.t("settings.about") + "</span><p>" + this.sdk.t("settings.aboutText") + "</p>" +
      "<small>" + this.sdk.t("settings.version", { v: this.sdk.game.version }) + " · " + this.sdk.t("settings.credits") + "</small></div>" +
      '<button type="button" class="text-link text-link--danger" data-settings="reset">' + this.sdk.t("settings.reset") + "</button>";
    this.openModal({
      kind: "settings",
      eyebrow: this.sdk.t("app.brand"),
      title: this.sdk.t("settings.title"),
      subtitle: this.sdk.t("app.tagline"),
      body: body,
      dismissible: true,
      onClose: () => this.resumeAfterSettings(),
      actions: [{ label: this.sdk.t("common.close"), variant: "gold", icon: "check", onClick: () => this.closeModal(false) }],
      onMount: (modal) => {
        modal.querySelector("#setMusic").addEventListener("change", (event) => this.setMusic(event.target.checked));
        modal.querySelector("#setSfx").addEventListener("change", (event) => this.setSfx(event.target.checked));
        modal.querySelector("#setMotion").addEventListener("change", (event) => this.setReducedMotion(event.target.checked));
        modal.querySelector("[data-settings='reset']").addEventListener("click", () => this.confirmReset());
      },
    });
  }

  toggleRow(id, labelKey, icon, checked, hintKey) {
    return (
      '<label class="switch-row"><span class="switch-row__icon">' + uiIcon(icon) + "</span>" +
      '<span class="switch-row__copy"><strong>' + this.sdk.t(labelKey) + "</strong>" +
      (hintKey ? "<small>" + this.sdk.t(hintKey) + "</small>" : "") + "</span>" +
      '<input type="checkbox" id="' + id + '" ' + (checked ? "checked" : "") + ">" +
      '<span class="switch" aria-hidden="true"><i></i></span></label>'
    );
  }

  resumeAfterSettings() {
    if (this.settingsPausedGame) {
      this.settingsPausedGame = false;
      this.resumeGame();
    }
  }

  confirmReset() {
    this.openModal({
      kind: "confirm",
      eyebrow: this.sdk.t("settings.title"),
      title: this.sdk.t("settings.reset"),
      subtitle: this.sdk.t("settings.resetConfirm"),
      body: '<div class="confirm-mark">' + uiIcon("spark") + "</div>",
      dismissible: true,
      onClose: () => this.resumeAfterSettings(),
      onMount: () => {},
      actions: [
        { label: this.sdk.t("settings.resetNo"), variant: "ghost", icon: "back", onClick: () => this.closeModal(false) },
        { label: this.sdk.t("settings.resetYes"), variant: "danger", icon: "close", onClick: () => this.doReset() },
      ],
    });
  }

  doReset() {
    this.sdk.save.reset();
    this.tutorial.abort();
    if (this.screen === "game") this.leaveGame();
    this.settingsPausedGame = false;
    this.currentLevel = null;
    this.refreshMenu();
    this.renderLevels();
    this.closeModal(true);
    this.toast(this.sdk.t("toast.reset"));
    this.sdk.audio.playSfx("unlock");
  }

  openShare(kind) {
    if (this.tutorial.active || this.modalOpen && kind !== "result") return;
    if (this.screen === "game" && this.session && !this.session.finished && !this.session.paused) {
      this.session.setPaused(true);
      this.board.setPaused(true);
      this.sharePausedGame = true;
    }
    const context = this.shareContext(kind);
    if (!context) return;
    this.share.open(context);
  }

  shareContext(kind) {
    if (kind === "menu") return { kind: "menu" };
    if (kind === "result" && this.lastShareContext) return this.lastShareContext;
    if (this.screen === "game" && this.session && this.currentLevel) {
      return {
        kind: "level",
        levelId: this.currentLevel.id,
        roman: roman(this.currentLevel.id),
        score: this.session.score,
        stars: 0,
        accuracy: this.session.result(false).accuracy,
      };
    }
    const level = this.currentLevel || getLevel(this.sdk.save.data.currentLevel || 1);
    return {
      kind: "level",
      levelId: level.id,
      roman: roman(level.id),
      score: Number(this.sdk.save.data.best[level.id]) || 0,
      stars: Number(this.sdk.save.data.stars[level.id]) || 0,
      accuracy: 0,
    };
  }

  onShareClosed() {
    if (this.sharePausedGame) {
      this.sharePausedGame = false;
      this.resumeGame();
    }
    if (this.modalOpen) document.documentElement.classList.add("has-overlay");
  }

  /* ---------------------------------------------------------------- modal */
  openModal(options) {
    this.modalOpen = true;
    this.modalDismissible = !!options.dismissible;
    this.modalOnClose = options.onClose || null;
    const modal = this.refs.modal;
    modal.className = "modal modal--" + (options.kind || "default") + (options.wide ? " modal--wide" : "");
    const actions = options.actions || [];
    const actionsHtml = actions.map((action, index) =>
      '<button type="button" class="btn btn--' + (action.variant || "ghost") + '" data-modal-action="' + index + '">' +
      (action.icon ? uiIcon(action.icon) : "") + "<span>" + action.label + "</span></button>"
    ).join("");
    modal.innerHTML =
      '<span class="modal__glow" aria-hidden="true"></span>' +
      '<header class="modal__head">' +
      '<div><p class="eyebrow">' + (options.eyebrow || this.sdk.t("app.brand")) + "</p>" +
      "<h2>" + options.title + "</h2>" +
      (options.subtitle ? '<p class="modal__sub">' + options.subtitle + "</p>" : "") +
      "</div>" +
      (options.dismissible ? '<button type="button" class="icon-btn modal__close" aria-label="' + this.sdk.t("aria.close") + '">' + uiIcon("close") + "</button>" : "") +
      "</header>" +
      '<div class="modal__body">' + (options.body || "") + "</div>" +
      (actions.length ? '<div class="modal__actions count-' + actions.length + '">' + actionsHtml + "</div>" : "");
    this.refs.modalHost.hidden = false;
    document.documentElement.classList.add("has-overlay");
    requestAnimationFrame(() => this.refs.modalHost.classList.add("is-open"));
    modal.querySelectorAll("[data-modal-action]").forEach((button) => {
      button.addEventListener("click", () => {
        this.sdk.audio.playSfx("click");
        const action = actions[Number(button.dataset.modalAction)];
        if (action && action.onClick) action.onClick();
      });
    });
    const close = modal.querySelector(".modal__close");
    if (close) close.addEventListener("click", () => this.closeModal(false));
    if (options.onMount) options.onMount(modal);
    setTimeout(() => {
      const primary = modal.querySelector(".btn--gold, .btn--ghost");
      if (primary) primary.focus({ preventScroll: true });
    }, 80);
  }

  closeModal(skipCallback) {
    if (!this.modalOpen) return;
    this.modalOpen = false;
    this.refs.modalHost.classList.remove("is-open");
    if (!this.refs.sharePanel.hidden) document.documentElement.classList.add("has-overlay");
    else document.documentElement.classList.remove("has-overlay");
    setTimeout(() => {
      if (!this.modalOpen) this.refs.modalHost.hidden = true;
    }, 300);
    const callback = this.modalOnClose;
    this.modalOnClose = null;
    if (!skipCallback && callback) callback();
  }

  /* ---------------------------------------------------------------- toast */
  toast(message, type) {
    if (!message) return;
    const region = this.refs.toastRegion;
    while (region.children.length >= 3) region.removeChild(region.firstChild);
    const el = document.createElement("div");
    el.className = "toast toast--" + (type || "info");
    el.innerHTML = uiIcon(type === "gold" ? "spark" : type === "bad" ? "clock" : "check") + "<span>" + escapeHtml(message) + "</span>";
    region.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-on"));
    setTimeout(() => {
      el.classList.remove("is-on");
      setTimeout(() => el.remove(), 320);
    }, 2800);
  }
}
