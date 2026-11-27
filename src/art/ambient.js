/* =========================================================================
   Ambient WebGL layer (three.js r160)
   -------------------------------------------------------------------------
   A slow drift of neon dust and bokeh behind the screens. It is decorative:
   if WebGL is unavailable the canvas stays hidden and the game runs on CSS
   and Canvas2D effects alone.
   ========================================================================= */

import * as THREE from "three";
import { clamp, prefersReducedMotion } from "../core/utils.js";

const SCENE_PALETTES = {
  menu: ["#ff2e88", "#22e6ff", "#f6cf7f"],
  levels: ["#22e6ff", "#7a5cff", "#f6cf7f"],
  game: ["#ff2e88", "#22e6ff", "#f6cf7f"],
  boss: ["#b026ff", "#ff2e88", "#22e6ff"],
};

function dotTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,.75)");
  grad.addColorStop(0.55, "rgba(255,255,255,.18)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AmbientLayer {
  constructor(canvas) {
    this.canvas = canvas;
    this.reduced = prefersReducedMotion();
    this.ok = false;
    this.renderer = null;
    this.pointer = { x: 0, y: 0 };
    this.cameraTarget = { x: 0, y: 0 };
    this.palette = SCENE_PALETTES.menu.slice();
    this.targetPalette = SCENE_PALETTES.menu.slice();
    this.intensity = 1;
    this.targetIntensity = 1;
    this.last = performance.now();
    this.raf = 0;
    try {
      this.init();
      this.ok = true;
    } catch (err) {
      this.ok = false;
      if (canvas) canvas.style.display = "none";
    }
  }

  init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
    this.camera.position.set(0, 0, 78);
    this.texture = dotTexture();

    this.groups = [];
    this.layers = [
      { color: this.palette[0], count: 220, size: 1.5, opacity: 0.62, spread: [95, 58, 60], speed: 0.012 },
      { color: this.palette[1], count: 160, size: 2.1, opacity: 0.42, spread: [110, 66, 45], speed: -0.008 },
      { color: this.palette[2], count: 70, size: 1.1, opacity: 0.55, spread: [80, 44, 30], speed: 0.017 },
    ];
    this.layers.forEach((layer, idx) => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(layer.count * 3);
      for (let i = 0; i < layer.count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * layer.spread[0];
        positions[i * 3 + 1] = (Math.random() - 0.5) * layer.spread[1];
        positions[i * 3 + 2] = (Math.random() - 0.5) * layer.spread[2];
      }
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        map: this.texture,
        color: new THREE.Color(layer.color),
        size: layer.size,
        transparent: true,
        opacity: layer.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });
      const points = new THREE.Points(geo, mat);
      points.userData.speed = layer.speed;
      points.userData.baseY = 0;
      this.scene.add(points);
      this.groups.push(points);
    });

    this.bokeh = [];
    const bokehColors = [this.palette[0], this.palette[1], this.palette[2]];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.texture,
        color: new THREE.Color(bokehColors[i % 3]),
        transparent: true,
        opacity: 0.055 + Math.random() * 0.075,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const size = 8 + Math.random() * 26;
      sprite.scale.set(size, size, 1);
      sprite.position.set((Math.random() - 0.5) * 130, (Math.random() - 0.5) * 70, -25 + Math.random() * 20);
      sprite.userData = { baseX: sprite.position.x, baseY: sprite.position.y, phase: Math.random() * 6.28, amp: 2 + Math.random() * 5 };
      this.scene.add(sprite);
      this.bokeh.push(sprite);
    }

    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pointermove", (event) => {
      this.pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      this.pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    if (this.reduced) {
      this.render(0);
    } else {
      this.loop = this.loop.bind(this);
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  resize() {
    if (!this.renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    if (this.reduced) this.render(0);
  }

  setPalette(name) {
    this.targetPalette = (SCENE_PALETTES[name] || SCENE_PALETTES.menu).slice();
    if (this.reduced) {
      this.palette = this.targetPalette.slice();
      this.applyPalette();
      this.render(0);
    }
  }

  setIntensity(value) {
    this.targetIntensity = clamp(value, 0.2, 1.4);
  }

  applyPalette() {
    if (!this.layers) return;
    this.layers.forEach((layer, i) => {
      this.groups[i].material.color.set(this.palette[i]);
    });
    this.bokeh.forEach((sprite, i) => {
      sprite.material.color.set(this.palette[i % 3]);
    });
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.render(dt);
    this.raf = requestAnimationFrame(this.loop);
  }

  update(dt) {
    const t = performance.now() / 1000;
    for (const group of this.groups) {
      group.rotation.z += group.userData.speed * dt;
      group.rotation.y += group.userData.speed * dt * 0.5;
      group.position.y = Math.sin(t * 0.12 + group.userData.speed * 40) * 2.4;
    }
    this.bokeh.forEach((sprite, i) => {
      const d = sprite.userData;
      sprite.position.x = d.baseX + Math.sin(t * 0.09 + d.phase) * d.amp;
      sprite.position.y = d.baseY + Math.cos(t * 0.07 + d.phase) * d.amp * 0.7;
      sprite.material.opacity = 0.05 + 0.045 * (0.5 + 0.5 * Math.sin(t * 0.4 + i));
    });
    this.cameraTarget.x = this.pointer.x * 4.2;
    this.cameraTarget.y = -this.pointer.y * 2.6;
    this.camera.position.x += (this.cameraTarget.x - this.camera.position.x) * 0.025;
    this.camera.position.y += (this.cameraTarget.y - this.camera.position.y) * 0.025;
    this.camera.lookAt(0, 0, 0);
    for (let i = 0; i < 3; i++) {
      this.palette[i] = this.lerpColor(this.palette[i], this.targetPalette[i], dt * 0.8);
    }
    this.intensity += (this.targetIntensity - this.intensity) * dt * 2.4;
    this.applyPalette();
    this.groups.forEach((group) => {
      group.material.opacity = this.layers[this.groups.indexOf(group)].opacity * this.intensity;
    });
  }

  lerpColor(a, b, t) {
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    ca.lerp(cb, clamp(t, 0, 1));
    return "#" + ca.getHexString();
  }

  render() {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  setHidden(hidden) {
    if (!this.renderer) return;
    if (hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else if (!this.raf && !this.reduced) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }
}
