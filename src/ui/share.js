/* =========================================================================
   Share surface
   -------------------------------------------------------------------------
   One styled panel for nine platforms. The card is rendered locally at
   1080x1350 with the run's table, score, logo, handle and QR code. Mobile
   uses the native share sheet where it exists; desktop opens each
   platform's official composer. YouTube, TikTok and Instagram get the
   image saved plus the caption copied, because none offer a web intent.
   ========================================================================= */

import { CARD_CHANNELS } from "../sdk/sdk.js";
import { PLATES, preloadImage, scenePath } from "../core/assets.js";
import { canvasToBlob, safeNickname } from "../core/utils.js";
import { socialIcon, uiIcon } from "./icons.js";

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function spaced(ctx, text, x, y, spacing) {
  const chars = String(text).split("");
  let offset = 0;
  chars.forEach((ch) => {
    ctx.fillText(ch, x + offset, y);
    offset += ctx.measureText(ch).width + spacing;
  });
  return offset;
}

function drawCorner(ctx, x, y, sx, sy, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 46);
  ctx.bezierCurveTo(0, 18, 18, 0, 46, 0);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(8, 52);
  ctx.bezierCurveTo(8, 28, 28, 8, 52, 8);
  ctx.stroke();
  ctx.restore();
}

export class SharePanel {
  constructor(options) {
    this.sdk = options.sdk;
    this.root = options.root;
    this.toast = options.toast;
    this.onClose = options.onClose;
    this.context = { kind: "menu", score: 0, levelId: 1, roman: "I" };
    this.blob = null;
    this.building = null;
    this.nickname = this.sdk.save.data.nickname || "";
    this.build();
    this.bind();
  }

  build() {
    const channels = this.sdk.game.share.channels;
    const channelButtons = channels.map((channel) => {
      const isCard = CARD_CHANNELS[channel];
      return (
        '<button type="button" class="share-channel" data-channel="' + channel + '" aria-label="' +
        this.sdk.t("share.channel." + channel) + '">' +
        '<span class="share-channel__icon">' + socialIcon(channel) + "</span>" +
        '<span class="share-channel__name">' + this.sdk.t("share.channel." + channel) + "</span>" +
        (isCard ? '<span class="share-channel__badge">' + uiIcon("download") + "</span>" : "") +
        "</button>"
      );
    }).join("");

    this.root.innerHTML =
      '<div class="share-panel__scrim" data-close="1"></div>' +
      '<div class="share-panel__shell" role="dialog" aria-modal="true" aria-label="' + this.sdk.t("share.title") + '">' +
      '  <div class="share-panel__glow" aria-hidden="true"></div>' +
      '  <header class="share-panel__head">' +
      '    <div><p class="eyebrow">' + this.sdk.t("app.brand") + '</p><h2 class="share-panel__title">' + this.sdk.t("share.title") + "</h2>" +
      '    <p class="share-panel__sub">' + this.sdk.t("share.subtitle") + "</p></div>" +
      '    <button type="button" class="icon-btn icon-btn--close" data-close="1" aria-label="' + this.sdk.t("aria.close") + '">' + uiIcon("close") + "</button>" +
      "  </header>" +
      '  <div class="share-panel__body">' +
      '    <div class="share-preview">' +
      '      <div class="share-card-frame"><canvas id="shareCard" width="1080" height="1350"></canvas>' +
      '        <span class="share-card-frame__shine" aria-hidden="true"></span>' +
      "      </div>" +
      '      <p class="share-preview__hint">' + this.sdk.t("share.cardHint") + "</p>" +
      '      <div class="share-preview__actions">' +
      '        <button type="button" class="btn btn--ghost btn--sm" data-act="copy">' + uiIcon("link") + "<span>" + this.sdk.t("share.copy") + "</span></button>" +
      '        <button type="button" class="btn btn--ghost btn--sm" data-act="download">' + uiIcon("download") + "<span>" + this.sdk.t("share.download") + "</span></button>" +
      "      </div>" +
      "    </div>" +
      '    <div class="share-form">' +
      '      <label class="field"><span>' + this.sdk.t("share.nickname") + '</span>' +
      '        <input id="shareName" type="text" maxlength="20" autocomplete="nickname" placeholder="' + this.sdk.t("share.nicknamePh") + '" value="' + this.nickname.replace(/"/g, "&quot;") + '">' +
      "      </label>" +
      '      <label class="field"><span>' + this.sdk.t("share.caption") + '</span>' +
      '        <textarea id="shareCaption" rows="3" maxlength="280"></textarea>' +
      "      </label>" +
      '      <div class="share-form__primary">' +
      '        <button type="button" class="btn btn--gold" data-act="native">' + uiIcon("share") + "<span>" + this.sdk.t("share.native") + "</span></button>" +
      '        <button type="button" class="btn btn--ghost" data-act="copyCaption">' + uiIcon("link") + "<span>" + this.sdk.t("share.copyCaption") + "</span></button>" +
      "      </div>" +
      '      <p class="share-form__label">' + this.sdk.t("share.platform") + "</p>" +
      '      <div class="share-grid">' + channelButtons + "</div>" +
      '      <p class="share-form__note">' + uiIcon("spark") + "<span>" + this.sdk.t("share.note") + "</span></p>" +
      "    </div>" +
      "  </div>" +
      "</div>";

    this.canvas = this.root.querySelector("#shareCard");
    this.ctx = this.canvas.getContext("2d");
    this.nameInput = this.root.querySelector("#shareName");
    this.captionInput = this.root.querySelector("#shareCaption");
    this.nativeBtn = this.root.querySelector("[data-act='native']");
    this.downloadBtn = this.root.querySelector("[data-act='download']");
    this.nativeBtn.hidden = !this.sdk.canNativeShare();
  }

  bind() {
    this.root.addEventListener("click", (event) => {
      if (event.target.closest("[data-close]")) {
        this.close();
        return;
      }
      const act = event.target.closest("[data-act]");
      if (act) {
        const name = act.dataset.act;
        if (name === "copy") this.copyLink();
        if (name === "download") this.downloadCard();
        if (name === "native") this.native();
        if (name === "copyCaption") this.copyCaption();
        return;
      }
      const channel = event.target.closest("[data-channel]");
      if (channel) this.send(channel.dataset.channel);
    });
    this.nameInput.addEventListener("input", () => {
      const clean = safeNickname(this.nameInput.value);
      this.nickname = clean;
      this.sdk.save.patch({ nickname: clean });
      this.scheduleCard();
    });
    this.nameInput.addEventListener("blur", () => {
      const clean = safeNickname(this.nameInput.value);
      if (clean !== this.nameInput.value) {
        this.nameInput.value = clean;
        this.toast(this.sdk.t("share.nicknameSafe"));
      }
    });
    this.captionInput.addEventListener("input", () => {
      this.caption = this.captionInput.value;
      this.blob = null;
      clearTimeout(this._captionTimer);
      this._captionTimer = setTimeout(() => this.buildCard(), 400);
    });
    document.addEventListener("keydown", (event) => {
      if (this.root.hidden) return;
      if (event.key === "Escape") this.close();
    });
  }

  open(context) {
    this.context = Object.assign({ kind: "menu", score: 0, levelId: 1, roman: "I" }, context || {});
    this.caption = this.sdk.shareCaption(this.context);
    this.captionInput.value = this.caption;
    this.nameInput.value = this.nickname;
    this.root.hidden = false;
    requestAnimationFrame(() => this.root.classList.add("is-open"));
    document.documentElement.classList.add("has-overlay");
    this.sdk.audio.playSfx("share");
    this.sdk.track("share_open", { kind: this.context.kind, level: this.context.levelId });
    this.blob = null;
    this.buildCard();
  }

  close() {
    if (this.root.hidden) return;
    this.root.classList.remove("is-open");
    document.documentElement.classList.remove("has-overlay");
    setTimeout(() => {
      this.root.hidden = true;
    }, 320);
    if (this.onClose) this.onClose();
  }

  buildCard() {
    const task = this.rebuildCard();
    this.building = task;
    const done = () => { if (this.building === task) this.building = null; };
    task.then(done, done);
    return task;
  }

  scheduleCard() {
    clearTimeout(this._cardTimer);
    this.blob = null;
    this._cardTimer = setTimeout(() => this.buildCard(), 220);
  }

  shareUrl() {
    const base = this.sdk.game.gameUrl;
    return base + (base.indexOf("?") >= 0 ? "&" : "?") + "utm_source=share&utm_medium=social&utm_campaign=" + this.sdk.game.id;
  }

  async rebuildCard() {
    const token = (this._token || 0) + 1;
    this._token = token;
    try {
      await this.draw();
      if (token !== this._token) return;
      this.blob = await canvasToBlob(this.canvas, "image/png", 1);
    } catch (err) {
      this.blob = null;
    }
  }

  cardCopy() {
    const c = this.context;
    if (c.kind === "menu") return { eyebrow: this.sdk.t("app.brand"), title: "NEON VAULT", kicker: this.sdk.t("app.subtitle"), line: this.sdk.t("app.tagline") };
    if (c.kind === "gold") return { eyebrow: this.sdk.t("game.gold"), title: "GOLDEN ACE", kicker: "+8s · +$300", line: this.sdk.t("share.textGold") };
    if (c.kind === "victory") return { eyebrow: this.sdk.t("game.finalTitle"), title: this.sdk.t("game.finalTitle").toUpperCase(), kicker: this.sdk.t("game.finalSub", { score: this.sdk.money(c.score || 0) }), line: this.sdk.t("share.textWin", { roman: c.roman || "XII", score: this.sdk.money(c.score || 0) }) };
    return { eyebrow: this.sdk.t("game.tableOf", { roman: c.roman || "I", total: this.sdk.levels.length }), title: this.sdk.t("game.winTitle"), kicker: this.sdk.t("game.winSub", { score: this.sdk.money(c.score || 0) }), line: this.sdk.t("share.textLevel", { roman: c.roman || "I", score: this.sdk.money(c.score || 0) }) };
  }

  async draw() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const c = this.context;
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (err) { /* ignore */ }
    }
    const bgPath = c.kind === "menu" || c.kind === "gold" ? PLATES.hero : scenePath(c.levelId || 1);
    const portraitPath = c.kind === "victory" ? PLATES.boss : PLATES.guide;
    const [bg, logo, qr, portrait] = await Promise.all([
      preloadImage(bgPath).catch(() => null),
      preloadImage(PLATES.logo).catch(() => null),
      preloadImage(PLATES.qr).catch(() => null),
      preloadImage(portraitPath).catch(() => null),
    ]);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#05030f";
    ctx.fillRect(0, 0, W, H);
    if (bg) cover(ctx, bg, 0, 0, W, H);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(4,2,16,.72)");
    shade.addColorStop(0.42, "rgba(5,3,20,.36)");
    shade.addColorStop(0.72, "rgba(5,3,20,.7)");
    shade.addColorStop(1, "rgba(3,2,12,.96)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.82, H * 0.18, 20, W * 0.82, H * 0.18, 460);
    glow.addColorStop(0, "rgba(255,46,136,.32)");
    glow.addColorStop(0.5, "rgba(120,40,255,.12)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const gold = ctx.createLinearGradient(0, 60, 0, H - 60);
    gold.addColorStop(0, "#fbe8b0");
    gold.addColorStop(0.4, "#c79b4a");
    gold.addColorStop(0.7, "#8a5f22");
    gold.addColorStop(1, "#f2d99a");
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.strokeRect(58, 58, W - 116, H - 116);
    ctx.globalAlpha = 1;
    drawCorner(ctx, 72, 72, 1, 1, "#e8c87f");
    drawCorner(ctx, W - 72, 72, -1, 1, "#e8c87f");
    drawCorner(ctx, 72, H - 72, 1, -1, "#e8c87f");
    drawCorner(ctx, W - 72, H - 72, -1, -1, "#e8c87f");

    ctx.textAlign = "center";
    ctx.fillStyle = "#f4dca0";
    ctx.font = '600 26px "Rajdhani","Microsoft YaHei",sans-serif';
    ctx.globalAlpha = 0.9;
    spaced(ctx, this.sdk.t("app.brand").toUpperCase(), W / 2 - 92, 122, 4);
    ctx.globalAlpha = 1;

    if (logo) {
      const lw = 580;
      const lh = lw * (logo.height / logo.width);
      ctx.drawImage(logo, (W - lw) / 2, 156, lw, lh);
    }

    if (portrait) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W - 152, 300, 78, 0, Math.PI * 2);
      ctx.clip();
      cover(ctx, portrait, W - 230, 222, 156, 156);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(W - 152, 300, 80, 0, Math.PI * 2);
      ctx.strokeStyle = "#f0cb7d";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const copy = this.cardCopy();
    ctx.textAlign = "left";
    ctx.fillStyle = "#ff5aa4";
    ctx.font = '600 25px "Rajdhani","Microsoft YaHei",sans-serif';
    spaced(ctx, String(copy.eyebrow).toUpperCase(), 104, 610, 3);
    ctx.fillStyle = "#fff5dc";
    ctx.font = '800 76px "Orbitron","Microsoft YaHei",Arial,sans-serif';
    this.wrapText(ctx, copy.title, 104, 700, W - 260, 84, 2);
    ctx.fillStyle = "#f6cf7f";
    ctx.font = '600 34px "Rajdhani","Microsoft YaHei",sans-serif';
    this.wrapText(ctx, copy.kicker, 104, 812, W - 300, 42, 2);

    if (c.kind !== "menu" && c.kind !== "gold") {
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 108px "Orbitron","Microsoft YaHei",Arial,sans-serif';
      ctx.fillText("$" + this.sdk.money(c.score || 0), 104, 968);
      const stars = Math.max(1, Math.min(3, c.stars || 1));
      const stats = [
        [this.sdk.t("common.level"), c.roman || "I"],
        [this.sdk.t("game.starsEarned"), "\u2605".repeat(stars) + " " + stars],
        [this.sdk.t("game.accuracy"), Math.round((c.accuracy || 0) * 100) + "%"],
      ];
      stats.forEach(([label, value], i) => {
        const x = 104 + i * 242;
        ctx.fillStyle = "rgba(255,255,255,.06)";
        roundRect(ctx, x, 1012, 222, 112, 14);
        ctx.fill();
        ctx.strokeStyle = "rgba(246,207,127,.34)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#9fb3d9";
        ctx.font = '600 20px "Rajdhani","Microsoft YaHei",sans-serif';
        spaced(ctx, String(label).toUpperCase(), x + 20, 1048, 2);
        ctx.fillStyle = "#fff3c9";
        ctx.font = '800 38px "Orbitron","Microsoft YaHei",sans-serif';
        ctx.fillText(value, x + 20, 1094);
      });
    } else {
      ctx.fillStyle = "#f6cf7f";
      ctx.font = '600 32px "Rajdhani","Microsoft YaHei",sans-serif';
      this.wrapText(ctx, copy.line, 104, 930, W - 208, 42, 3);
    }

    if (this.nickname) {
      ctx.fillStyle = "rgba(255,255,255,.09)";
      roundRect(ctx, 104, 1138, 320, 58, 29);
      ctx.fill();
      ctx.strokeStyle = "rgba(246,207,127,.45)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#ffe9b0";
      ctx.font = '600 29px "Rajdhani","Microsoft YaHei",sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("@" + this.nickname, 264, 1178);
      ctx.textAlign = "left";
    }

    if (qr) {
      ctx.fillStyle = "rgba(255,255,255,.94)";
      roundRect(ctx, 830, 1104, 178, 178, 14);
      ctx.fill();
      ctx.drawImage(qr, 842, 1116, 154, 154);
    }
    ctx.fillStyle = "#f4dca0";
    ctx.font = '800 31px "Orbitron","Microsoft YaHei",sans-serif';
    ctx.fillText("pipygames.com", 104, 1246);
    ctx.fillStyle = "#9fb3d9";
    ctx.font = '600 22px "Rajdhani","Microsoft YaHei",sans-serif';
    spaced(ctx, (this.sdk.t("app.subtitle") + " · FREE IN BROWSER").toUpperCase(), 104, 1282, 2);

    ctx.fillStyle = "#ff8dc0";
    ctx.font = '600 21px "Rajdhani","Microsoft YaHei",sans-serif';
    ctx.textAlign = "right";
    ctx.fillText(this.sdk.game.share.hashtags, 810, 1246);
    ctx.textAlign = "left";

    const scan = ctx.createLinearGradient(0, 0, 0, H);
    scan.addColorStop(0, "rgba(255,255,255,0)");
    scan.addColorStop(0.5, "rgba(255,255,255,.018)");
    scan.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = scan;
    ctx.fillRect(0, 0, W, H);
  }

  wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text).split(/\s+/);
    let line = "";
    let lines = 0;
    const flush = () => {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = "";
    };
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line && lines < maxLines - 1) flush();
      else line = test;
    }
    if (line && lines < maxLines) flush();
    return y + lines * lineHeight;
  }

  async ensureBlob() {
    if (this.blob) return this.blob;
    if (!this.building) this.buildCard();
    await this.building;
    return this.blob;
  }

  async saveCard() {
    const blob = await this.ensureBlob();
    if (!blob) return false;
    const saved = this.sdk.download(blob, this.cardFileName());
    if (saved) {
      this.sdk.save.registerShare();
      this.sdk.trackShare("download", "saved", this.context);
    }
    return saved;
  }

  async downloadCard() {
    const saved = await this.saveCard();
    if (!saved) this.toast(this.sdk.t("share.downloadError"));
    else this.toast(this.sdk.t("share.savedToast", { file: this.cardFileName() }));
    return saved;
  }

  cardFileName() {
    return "neon-vault-" + (this.context.kind === "menu" ? "invite" : "table-" + (this.context.roman || "I")) + ".png";
  }

  shareText() {
    const caption = this.captionInput.value.trim() || this.sdk.shareCaption(this.context);
    return caption + " " + this.shareUrl() + " " + this.sdk.game.share.hashtags;
  }

  async copyLink() {
    const ok = await this.sdk.copy(this.shareUrl());
    this.toast(ok ? this.sdk.t("share.copied") : this.sdk.t("toast.copyFailed"));
    this.sdk.trackShare("copy", ok ? "copied" : "failed", this.context);
  }

  async copyCaption() {
    const text = this.captionInput.value + "\n" + this.shareUrl();
    const ok = await this.sdk.copy(text);
    this.toast(ok ? this.sdk.t("share.captionCopied") : this.sdk.t("toast.copyFailed"));
    this.sdk.trackShare("caption", ok ? "copied" : "failed", this.context);
  }

  async native() {
    const blob = await this.ensureBlob();
    const withFile = !!blob && this.sdk.canNativeShareFiles(blob);
    const payload = {
      title: this.sdk.t("meta.title"),
      text: withFile ? this.shareText() : this.captionInput.value,
      url: withFile ? undefined : this.shareUrl(),
    };
    if (withFile) payload.files = [this.sdk.shareFile(blob, this.cardFileName())];
    const result = await this.sdk.nativeShare(payload);
    if (result.ok) {
      this.toast(this.sdk.t("share.posted"));
      this.sdk.save.registerShare();
      this.sdk.trackShare("native", payload.files ? "shared+card" : "shared", this.context);
    } else if (result.reason !== "cancelled") {
      this.toast(this.sdk.t("share.noNative"));
    }
  }

  async send(channel) {
    const url = this.shareUrl();
    const caption = this.captionInput.value.trim() || this.sdk.shareCaption(this.context);
    const label = this.sdk.t("share.channel." + channel);
    const text = this.shareText();
    const blob = await this.ensureBlob();

    /* Mobile: the system sheet is the only place that can carry an image
       into another app, so share the rendered card as a file. */
    if (blob && this.sdk.canNativeShareFiles(blob)) {
      const result = await this.sdk.nativeShare({
        title: this.sdk.t("meta.title"),
        text: text,
        files: [this.sdk.shareFile(blob, this.cardFileName())],
      });
      if (result.ok) {
        this.toast(this.sdk.t("share.posted"));
        this.sdk.save.registerShare();
        this.sdk.trackShare(channel, "native+card", this.context);
        return;
      }
      if (result.reason === "cancelled") {
        this.sdk.trackShare(channel, "cancelled", this.context);
        return;
      }
    }

    /* Desktop: intents cannot upload files. Put the card and caption on the
       clipboard, save a copy, then open the composer for a single paste. */
    const copied = blob ? await this.sdk.copyImage(blob, text) : false;
    const saved = blob ? await this.saveCard() : false;
    const target = CARD_CHANNELS[channel] ? this.sdk.uploadTarget(channel) : this.sdk.shareUrlFor(channel, caption, url);
    const opened = target ? this.sdk.openExternal(target) : false;

    if (copied) {
      this.toast(this.sdk.t("share.cardCopied", { app: label }));
      this.sdk.trackShare(channel, opened ? "opened+card-copied" : "card-copied", this.context);
    } else if (saved) {
      this.toast(this.sdk.t("share.downloaded", { app: label }));
      this.sdk.trackShare(channel, opened ? "opened+card-saved" : "card-saved", this.context);
    } else if (opened) {
      this.toast(this.sdk.t("share.posted"));
      this.sdk.trackShare(channel, "opened", this.context);
    } else {
      this.toast(this.sdk.t("share.popupBlocked"));
      this.sdk.trackShare(channel, "blocked", this.context);
    }
  }
}
