/* =========================================================================
   Card table view
   -------------------------------------------------------------------------
   DOM cards with a real 3D flip, painted backs, vector A-to-K faces,
   peeks, bubble-pop removal and CSS blackout. The grid is measured against
   the felt so 56 cards still fit a phone without scrolling the table.
   ========================================================================= */

import { cardSvg } from "../art/cards.js";
import { assetUrl, PLATES } from "../core/assets.js";
import { clamp } from "../core/utils.js";

const CARD_RATIO = 286 / 200;

export class BoardView {
  constructor(root, sdk, onFlip) {
    this.root = root;
    this.sdk = sdk;
    this.onFlip = onFlip;
    this.cards = [];
    this.nodes = [];
    this.level = null;
    this.cols = 4;
    this.rows = 1;
    this.locked = false;
    this.backUrl = assetUrl(PLATES.cardBack);
    this.root.style.setProperty("--card-back", 'url("' + this.backUrl + '")');
    this.root.addEventListener("click", (event) => {
      const button = event.target.closest(".card");
      if (!button || !this.root.contains(button)) return;
      const index = Number(button.dataset.index);
      if (!Number.isFinite(index) || this.locked) return;
      if (this.onFlip) this.onFlip(index, button);
    });
    this.resize = this.resize.bind(this);
    window.addEventListener("resize", this.resize);
    if (window.ResizeObserver) {
      this.observer = new ResizeObserver(() => this.resize());
      if (root.parentElement) this.observer.observe(root.parentElement);
    }
  }

  build(cards, level) {
    this.cards = cards;
    this.level = level;
    this.nodes = [];
    this.root.innerHTML = "";
    this.root.classList.remove("is-paused", "is-blackout");
    cards.forEach((card, index) => {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "card";
      node.dataset.index = String(index);
      node.dataset.uid = card.uid;
      node.style.setProperty("--deal-i", String(Math.min(index, 50)));
      node.setAttribute("aria-label", this.sdk.t("aria.cardDown", { n: index + 1 }));
      node.setAttribute("aria-pressed", "false");
      node.innerHTML =
        '<span class="card__inner">' +
        '<span class="card__face card__face--back" aria-hidden="true"></span>' +
        '<span class="card__face card__face--front" aria-hidden="true">' + cardSvg(card) + "</span>" +
        "</span>" +
        (card.gold ? '<span class="card__gold" aria-hidden="true"><span></span></span>' : "");
      this.root.appendChild(node);
      this.nodes.push(node);
    });
    this.resize();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.root.classList.add("is-dealt");
        this.nodes.forEach((node, index) => {
          setTimeout(() => node.classList.add("is-dealt"), Math.min(index * 26, 820));
        });
      });
    });
  }

  resize() {
    if (!this.level) return;
    const level = this.level;
    const narrow = window.innerWidth < 760;
    const cols = narrow ? level.mobileCols || level.cols : level.cols;
    const rows = Math.ceil(this.cards.length / cols);
    const host = this.root.parentElement;
    let availW = 320;
    let availH = 420;
    if (host) {
      const style = window.getComputedStyle(host);
      const padX = parseFloat(style.paddingLeft || 0) + parseFloat(style.paddingRight || 0);
      const padY = parseFloat(style.paddingTop || 0) + parseFloat(style.paddingBottom || 0);
      availW = Math.max(220, host.clientWidth - padX - 10);
      availH = Math.max(240, host.clientHeight - padY - 10);
    }
    const gap = narrow ? 5 : clamp(Math.round(availW / 130), 6, 12);
    const byWidth = (availW - gap * (cols - 1)) / cols;
    const byHeight = (availH - gap * (rows - 1)) / rows / CARD_RATIO;
    const cardW = clamp(Math.floor(Math.min(byWidth, byHeight, 168)), 26, 168);
    this.cols = cols;
    this.rows = rows;
    this.root.style.setProperty("--cols", String(cols));
    this.root.style.setProperty("--rows", String(rows));
    this.root.style.setProperty("--card-w", cardW + "px");
    this.root.style.setProperty("--card-gap", gap + "px");
  }

  setLocked(locked) {
    this.locked = !!locked;
    this.root.classList.toggle("is-locked", !!locked);
  }

  node(index) {
    return this.nodes[index] || null;
  }

  rect(index) {
    const node = this.nodes[index];
    return node ? node.getBoundingClientRect() : null;
  }

  reveal(index) {
    const node = this.nodes[index];
    if (!node) return;
    node.classList.add("is-flipped");
    node.setAttribute("aria-pressed", "true");
    const card = this.cards[index];
    const suit = this.sdk.t("suit." + card.suit);
    node.setAttribute("aria-label", this.sdk.t("aria.cardUp", { rank: card.rank, suit: suit }));
  }

  conceal(index) {
    const node = this.nodes[index];
    if (!node) return;
    node.classList.remove("is-flipped", "is-wrong", "is-peek");
    node.setAttribute("aria-pressed", "false");
    const card = this.cards[index];
    node.setAttribute("aria-label", this.sdk.t("aria.cardDown", { n: index + 1 }));
    if (card) node.setAttribute("data-uid", card.uid);
  }

  wrong(indices) {
    indices.forEach((index) => {
      const node = this.nodes[index];
      if (node) node.classList.add("is-wrong");
    });
  }

  matched(indices) {
    indices.forEach((index) => {
      const node = this.nodes[index];
      if (!node) return;
      node.classList.add("is-matched");
      node.setAttribute("aria-pressed", "false");
      const card = this.cards[index];
      node.setAttribute("aria-label", this.sdk.t("aria.matched", {
        rank: card.rank,
        suit: this.sdk.t("suit." + card.suit),
      }));
      setTimeout(() => node.classList.add("is-cleared"), 520);
    });
  }

  peek(indices, ms) {
    indices.forEach((index) => {
      const node = this.nodes[index];
      if (!node) return;
      node.classList.add("is-peek", "is-flipped");
      this.reveal(index);
    });
    setTimeout(() => {
      indices.forEach((index) => {
        const node = this.nodes[index];
        if (!node || node.classList.contains("is-matched")) return;
        node.classList.remove("is-peek");
        this.conceal(index);
      });
    }, ms || 1600);
  }

  spotlight(indices, on) {
    indices.forEach((index) => {
      const node = this.nodes[index];
      if (node) node.classList.toggle("is-spotlight", !!on);
    });
  }

  clearSpotlight() {
    this.nodes.forEach((node) => node.classList.remove("is-spotlight"));
  }

  reshuffle(cards, onDone) {
    this.root.classList.add("is-shuffling");
    this.nodes.forEach((node) => {
      if (node.classList.contains("is-cleared")) return;
      node.classList.remove("is-flipped", "is-wrong", "is-peek");
      node.setAttribute("aria-pressed", "false");
    });
    setTimeout(() => {
      this.cards = cards;
      this.nodes.forEach((node, index) => {
        if (node.classList.contains("is-cleared")) return;
        this.updateFace(index, cards[index]);
      });
      this.root.classList.remove("is-shuffling");
      this.root.classList.add("is-reshuffled");
      this.nodes.forEach((node, index) => {
        if (node.classList.contains("is-cleared")) return;
        node.style.setProperty("--deal-i", String(Math.min(index, 50)));
        node.classList.remove("is-dealt");
      });
      void this.root.offsetWidth;
      this.nodes.forEach((node, index) => {
        if (node.classList.contains("is-cleared")) return;
        setTimeout(() => node.classList.add("is-dealt"), Math.min(index * 18, 520));
      });
      setTimeout(() => this.root.classList.remove("is-reshuffled"), 650);
      if (onDone) onDone();
    }, 280);
  }

  updateFace(index, card) {
    const node = this.nodes[index];
    if (!node || !card) return;
    const front = node.querySelector(".card__face--front");
    if (front) front.innerHTML = cardSvg(card);
    node.dataset.uid = card.uid;
    node.classList.toggle("has-gold", !!card.gold);
    node.setAttribute("aria-label", this.sdk.t("aria.cardDown", { n: index + 1 }));
  }

  setPaused(paused) {
    this.root.classList.toggle("is-paused", !!paused);
  }

  setBlackout(active) {
    this.root.classList.toggle("is-blackout", !!active);
    if (active) this.root.style.setProperty("--spot-x", "50%");
  }

  updateSpotlight(x, y) {
    this.root.style.setProperty("--spot-x", x + "px");
    this.root.style.setProperty("--spot-y", y + "px");
  }

  getCard(index) {
    return this.cards[index] || null;
  }

  indexOfUid(uid) {
    return this.cards.findIndex((card) => card && card.uid === uid);
  }

  destroy() {
    this.root.innerHTML = "";
    this.cards = [];
    this.nodes = [];
  }
}
