/* =========================================================================
   Effects layer
   -------------------------------------------------------------------------
   An original neon-bubble pop language: matched cards dissolve into
   iridescent film bubbles that wobble, burst into droplets and concentric
   ripples, while chips arc into the bankroll. Also carries misses, gold
   rushes, boss lightning, screen flashes and floating numbers.
   ========================================================================= */

import { ParticleWorld } from "../game/physics.js";
import { clamp, easeOutCubic, easeOutBack, prefersReducedMotion } from "../core/utils.js";

const PALETTE = {
  gold: ["#fff3c9", "#f6cf7f", "#b8812f"],
  magenta: ["#ffd6e9", "#ff3e94", "#8c0f45"],
  cyan: ["#d8fbff", "#28e6ff", "#0c7d96"],
  red: ["#ffd7d7", "#ff4d63", "#8a1026"],
  green: ["#d8ffe9", "#31d68c", "#0d6b46"],
};

function colorsFor(key) {
  return PALETTE[key] || PALETTE.magenta;
}

export class EffectsLayer {
  constructor(canvas, gameStage) {
    this.canvas = canvas;
    this.stage = gameStage;
    this.ctx = canvas.getContext("2d");
    this.world = new ParticleWorld(700);
    this.reduced = prefersReducedMotion();
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.flashEl = null;
    this.running = false;
    this.last = 0;
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.loop = this.loop.bind(this);
    this.start();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = this.w + "px";
    this.canvas.style.height = this.h + "px";
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.world.update(dt);
    this.draw(dt);
    requestAnimationFrame(this.loop);
  }

  setReduced(reduced) {
    this.reduced = !!reduced;
  }

  clear() {
    this.world.clear();
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  /* ------------------------------------------------------------ spawning */
  ring(x, y, color, size, life) {
    this.world.add({ kind: "ring", x, y, color, size: size || 20, life: life || 0.55 });
  }

  floatText(x, y, text, kind) {
    const colors = colorsFor(kind || "gold");
    this.world.add({
      kind: "text", x, y, text, color: colors[1], glow: colors[0],
      vy: -48, life: 1.05, size: kind === "miss" ? 26 : 30, g: 18, drag: 0.97,
    });
  }

  bubble(x, y, key, size, delay) {
    const colors = colorsFor(key);
    this.world.add({
      kind: "bubble",
      x, y,
      vx: (Math.random() - 0.5) * 70,
      vy: -30 - Math.random() * 70,
      g: -20, drag: 0.985,
      size: size || 8 + Math.random() * 14,
      color: colors[1], light: colors[0], deep: colors[2],
      life: 0.85 + Math.random() * 0.5,
      wobble: 14 + Math.random() * 22,
      phase: Math.random() * Math.PI * 2,
      delay: delay || 0,
    });
  }

  droplet(x, y, key) {
    const colors = colorsFor(key);
    this.world.add({
      kind: "droplet", x, y,
      vx: (Math.random() - 0.5) * 190,
      vy: -40 - Math.random() * 160,
      g: 520, drag: 0.99,
      size: 1.6 + Math.random() * 3,
      color: colors[1], light: colors[0],
      life: 0.55 + Math.random() * 0.35,
    });
  }

  chip(x, y, target, delay) {
    const colors = colorsFor("gold");
    this.world.add({
      kind: "chaser", x, y,
      sx: x, sy: y, tx: target.x, ty: target.y,
      cx: (x + target.x) / 2 + (Math.random() - 0.5) * 120,
      cy: Math.min(y, target.y) - 60 - Math.random() * 90,
      age: -(delay || 0), life: 0.62 + Math.random() * 0.22,
      size: 10 + Math.random() * 7, rot: Math.random() * 6.28, spin: 6,
      color: colors[1], light: colors[0],
      onArrive: target.onArrive,
    });
  }

  matchPop(rect, key, target) {
    const colors = colorsFor(key);
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    this.ring(cx, cy, colors[1], Math.max(rect.width, rect.height) * 0.55, 0.6);
    this.ring(cx, cy, colors[0], Math.max(rect.width, rect.height) * 0.3, 0.42);
    const count = this.reduced ? 6 : 18;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = Math.random() * Math.min(rect.width, rect.height) * 0.42;
      this.bubble(cx + Math.cos(a) * r, cy + Math.sin(a) * r, key, 6 + Math.random() * 16, Math.random() * 0.12);
    }
    if (target) {
      if (!this.reduced) {
        for (let i = 0; i < 6; i++) this.chip(cx + (Math.random() - 0.5) * rect.width, cy + (Math.random() - 0.5) * rect.height, target, i * 0.045);
      } else if (target.onArrive) {
        target.onArrive();
      }
    }
    if (!this.reduced) this.shake(2.2);
  }

  missPuff(rect, key) {
    const colors = colorsFor(key || "red");
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    this.ring(cx, cy, colors[1], rect.width * 0.6, 0.45);
    for (let i = 0; i < (this.reduced ? 5 : 11); i++) {
      this.world.add({
        kind: "spark", x: cx + (Math.random() - 0.5) * rect.width, y: cy + (Math.random() - 0.5) * rect.height * 0.6,
        vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 180,
        g: 260, drag: 0.97, life: 0.35 + Math.random() * 0.3,
        size: 1.2 + Math.random() * 2, color: colors[1], light: colors[0],
      });
    }
    if (!this.reduced) this.shake(4.5);
  }

  goldRush(rect, target, text) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    this.ring(cx, cy, "#f6cf7f", rect.width * 0.95, 0.9);
    this.ring(cx, cy, "#fff3c9", rect.width * 0.5, 0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.world.add({
        kind: "spark", x: cx, y: cy,
        vx: Math.cos(a) * (180 + Math.random() * 130),
        vy: Math.sin(a) * (180 + Math.random() * 130),
        g: -20, drag: 0.94, life: 0.65,
        size: 2.4, color: "#ffe6a8", light: "#fff8de",
      });
    }
    if (target) {
      const chips = this.reduced ? 0 : 10;
      for (let i = 0; i < chips; i++) this.chip(cx + (Math.random() - 0.5) * rect.width, cy, target, i * 0.03);
    }
    this.floatText(cx, cy - 24, text || "+8s", "gold");
  }

  lightning(x1, y1, x2, y2, color) {
    const bolts = [];
    for (let b = 0; b < 3; b++) {
      const points = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const jitter = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 46;
        points.push([
          x1 + (x2 - x1) * t + jitter,
          y1 + (y2 - y1) * t + (Math.random() - 0.5) * 26,
        ]);
      }
      bolts.push(points);
    }
    this.world.add({ kind: "bolt", bolts, color: color || "#c77dff", life: 0.42, age: 0 });
  }

  shake(amount) {
    if (this.reduced || !this.stage || amount < 1) return;
    this.stage.style.setProperty("--shake-amount", amount + "px");
    this.stage.classList.remove("is-shaking");
    void this.stage.offsetWidth;
    this.stage.classList.add("is-shaking");
    clearTimeout(this._shakeTimer);
    this._shakeTimer = setTimeout(() => this.stage.classList.remove("is-shaking"), 320);
  }

  flash(color, alpha) {
    if (this.reduced) return;
    if (!this.flashEl) {
      this.flashEl = document.createElement("div");
      this.flashEl.className = "fx-flash";
      document.body.appendChild(this.flashEl);
    }
    this.flashEl.style.background = color || "rgba(255,255,255,.5)";
    this.flashEl.style.opacity = String(alpha == null ? 0.35 : alpha);
    this.flashEl.classList.remove("is-on");
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add("is-on");
  }

  confetti() {
    if (this.reduced) return;
    for (let i = 0; i < 70; i++) {
      this.world.add({
        kind: "confetti",
        x: this.w * (0.1 + Math.random() * 0.8),
        y: -20 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 80,
        vy: 120 + Math.random() * 180,
        g: 190, drag: 0.993,
        size: 4 + Math.random() * 6,
        rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 10,
        color: Math.random() < 0.5 ? "#f6cf7f" : (Math.random() < 0.5 ? "#ff3e94" : "#28e6ff"),
        life: 2.2 + Math.random() * 1.2,
      });
    }
  }

  /* ------------------------------------------------------------- drawing */
  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    this.world.each((p) => {
      if (p.age < 0) return;
      const t = clamp(p.age / p.life, 0, 1);
      const fade = 1 - t;
      switch (p.kind) {
        case "bubble": this.drawBubble(ctx, p, t, fade); break;
        case "droplet": this.drawDroplet(ctx, p, fade); break;
        case "ring": this.drawRing(ctx, p, t, fade); break;
        case "chaser": this.drawChaser(ctx, p, t); break;
        case "text": this.drawText(ctx, p, fade); break;
        case "spark": this.drawSpark(ctx, p, fade); break;
        case "confetti": this.drawConfetti(ctx, p, fade); break;
        case "bolt": this.drawBolt(ctx, p, t); break;
        default: break;
      }
    });
  }

  drawBubble(ctx, p, t, fade) {
    const wob = Math.sin(p.age * 9 + p.phase) * p.wobble * t;
    const x = p.x + wob;
    const popAt = 0.64;
    if (t >= popAt) {
      if (!p.popped) {
        p.popped = true;
        this.ring(x, p.y, p.color, p.size * 2.2, 0.32);
        for (let i = 0; i < 4; i++) this.droplet(x, p.y, "cyan");
      }
      return;
    }
    const grow = easeOutBack(Math.min(1, t / 0.28));
    const r = p.size * grow;
    const alpha = fade > 0.7 ? (1 - t) / 0.3 : 1;
    const grad = ctx.createRadialGradient(x - r * 0.35, p.y - r * 0.4, r * 0.1, x, p.y, r);
    grad.addColorStop(0, "rgba(255,255,255,.92)");
    grad.addColorStop(0.28, "rgba(255,255,255,.20)");
    grad.addColorStop(0.62, this.hexA(p.color, 0.26));
    grad.addColorStop(1, this.hexA(p.deep, 0.12));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = this.hexA(p.light, 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - r * 0.3, p.y - r * 0.32, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + r * 0.22, p.y + r * 0.18, r * 0.55, Math.PI * 0.15, Math.PI * 0.62);
    ctx.strokeStyle = this.hexA(p.color, 0.75);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  drawDroplet(ctx, p, fade) {
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = p.light;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawRing(ctx, p, t, fade) {
    const r = p.size * (0.25 + easeOutCubic(t) * 1.1);
    ctx.save();
    ctx.globalAlpha = fade * 0.85;
    ctx.lineWidth = 2.2 * fade + 0.4;
    ctx.strokeStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawChaser(ctx, p, t) {
    const e = easeOutCubic(t);
    const x = (1 - e) * (1 - e) * p.sx + 2 * (1 - e) * e * p.cx + e * e * p.tx;
    const y = (1 - e) * (1 - e) * p.sy + 2 * (1 - e) * e * p.cy + e * e * p.ty;
    const scale = 1 - 0.35 * e;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.rot);
    ctx.scale(scale, scale);
    this.drawChipShape(ctx, 0, 0, p.size, p.color, p.light);
    ctx.restore();
  }

  drawChipShape(ctx, x, y, r, color, light) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(20,10,40,.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72);
      ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.fill();
  }

  drawText(ctx, p, fade) {
    const rise = easeOutCubic(clamp(p.age / p.life, 0, 1)) * 18;
    ctx.save();
    ctx.globalAlpha = Math.min(1, fade * 2.2);
    ctx.font = "800 " + p.size + "px Orbitron, Rajdhani, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(8,4,24,.55)";
    ctx.strokeText(p.text, p.x, p.y - rise);
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y - rise);
    ctx.restore();
  }

  drawSpark(ctx, p, fade) {
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.size;
    ctx.lineCap = "round";
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
    ctx.stroke();
    ctx.restore();
  }

  drawConfetti(ctx, p, fade) {
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 5, p.size, p.size * 0.4);
    ctx.restore();
  }

  drawBolt(ctx, p, t) {
    const fade = 1 - t;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 22;
    for (const points of p.bolts) {
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();
  }

  hexA(hex, alpha) {
    const h = String(hex || "#ffffff").replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }
}
