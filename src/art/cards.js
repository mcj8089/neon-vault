/* =========================================================================
   Card art
   -------------------------------------------------------------------------
   A-to-K faces are drawn as vectors: ivory stock, engraved gold frame,
   art-deco corner flourishes, classic pip layouts and a neon suit emblem.
   The back is a painted vault-dial plate. Deck order is deterministic per
   run seed, while shuffling is genuine.
   ========================================================================= */

import { mulberry32, shuffle } from "../core/utils.js";

export const SUITS = [
  { id: "spades", glyph: "♠", ink: "#12203f", accent: "#18c7de", deep: "#0b4f63", nameKey: "suit.spades" },
  { id: "hearts", glyph: "♥", ink: "#5c0f24", accent: "#e0245e", deep: "#8a1236", nameKey: "suit.hearts" },
  { id: "diamonds", glyph: "♦", ink: "#6b2412", accent: "#f05a3c", deep: "#a8301d", nameKey: "suit.diamonds" },
  { id: "clubs", glyph: "♣", ink: "#0d3327", accent: "#1d9b74", deep: "#0c5d47", nameKey: "suit.clubs" },
];

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export const SUIT_PATHS = {
  spades:
    "M50 3 C 62 24 82 37 82 57 C 82 71 71 81 58 81 C 53 81 50 78 50 73 C 50 78 47 81 42 81 C 29 81 18 71 18 57 C 18 37 38 24 50 3 Z M 42 74 C 38 86 33 93 26 101 L 74 101 C 67 93 62 86 58 74 Z",
  hearts:
    "M50 97 C 19 73 5 55 5 34 C 5 18 17 8 31 8 C 41 8 47 13 50 20 C 53 13 59 8 69 8 C 83 8 95 18 95 34 C 95 55 81 73 50 97 Z",
  diamonds:
    "M50 1 L 93 50 L 50 99 L 7 50 Z M50 16 L 79 50 L 50 84 L 21 50 Z",
  clubs:
    "M50 3 C 61 3 70 12 70 23 C 70 27 69 31 67 34 C 76 30 85 32 91 38 C 99 46 96 59 87 65 C 79 70 69 68 64 63 C 68 73 74 84 81 95 L 19 95 C 26 84 32 73 36 63 C 31 68 21 70 13 65 C 4 59 1 46 9 38 C 15 32 24 30 33 34 C 31 31 30 27 30 23 C 30 12 39 3 50 3 Z",
};

const PIP_LAYOUTS = {
  "2": [[0.5, 0.24], [0.5, 0.76]],
  "3": [[0.5, 0.24], [0.5, 0.5], [0.5, 0.76]],
  "4": [[0.30, 0.24], [0.70, 0.24], [0.30, 0.76], [0.70, 0.76]],
  "5": [[0.30, 0.24], [0.70, 0.24], [0.5, 0.5], [0.30, 0.76], [0.70, 0.76]],
  "6": [[0.30, 0.22], [0.70, 0.22], [0.30, 0.5], [0.70, 0.5], [0.30, 0.78], [0.70, 0.78]],
  "7": [[0.30, 0.22], [0.70, 0.22], [0.5, 0.36], [0.30, 0.5], [0.70, 0.5], [0.30, 0.78], [0.70, 0.78]],
  "8": [[0.30, 0.22], [0.70, 0.22], [0.5, 0.36], [0.30, 0.5], [0.70, 0.5], [0.5, 0.64], [0.30, 0.78], [0.70, 0.78]],
  "9": [[0.30, 0.2], [0.70, 0.2], [0.30, 0.4], [0.70, 0.4], [0.5, 0.5], [0.30, 0.6], [0.70, 0.6], [0.30, 0.8], [0.70, 0.8]],
  "10": [[0.30, 0.2], [0.70, 0.2], [0.5, 0.3], [0.30, 0.4], [0.70, 0.4], [0.30, 0.6], [0.70, 0.6], [0.5, 0.7], [0.30, 0.8], [0.70, 0.8]],
};

const FACE_W = 200;
const FACE_H = 286;

function cornerFlourish(x, y, flipX, flipY, color) {
  return (
    '<g transform="translate(' + x + " " + y + ") scale(" + flipX + " " + flipY + ')" fill="none" stroke="' + color + '" stroke-width="1.1" opacity=".72">' +
    '<path d="M0 26 C 0 10 10 0 26 0"/>' +
    '<path d="M4 30 C 4 16 16 4 30 4" opacity=".55"/>' +
    '<path d="M10 10 C 15 10 18 13 18 18 C 18 22 15 24 12 22 C 9 20 10 16 14 16" stroke-width=".9"/>' +
    '<circle cx="30" cy="8" r="1.6" fill="' + color + '" stroke="none"/>' +
    '<path d="M22 2 L 28 2 L 27 8 L 23 8 Z" fill="' + color + '" stroke="none" opacity=".7"/>' +
    "</g>"
  );
}

function pipMarkup(x, y, size, suit, uid, opacity, rotation) {
  return (
    '<g transform="translate(' + x + " " + y + ") rotate(" + (rotation || 0) + ") scale(" + (size / 100) + ')" opacity="' + opacity + '">' +
    '<path d="' + SUIT_PATHS[suit.id] + '" fill="' + suit.accent + '"/>' +
    '<path d="' + SUIT_PATHS[suit.id] + '" fill="none" stroke="' + suit.deep + '" stroke-width="1.4" opacity=".55"/>' +
    "</g>"
  );
}

function rankGlyph(rank, x, y, size, suit, uid, rotation) {
  const rankKey = "rank." + rank;
  return (
    '<g transform="translate(' + x + " " + y + ") rotate(" + (rotation || 0) + ')">' +
    '<text x="0" y="0" text-anchor="middle" font-family="Orbitron, Rajdhani, Arial Black, sans-serif" font-weight="800" font-size="' + size + '" fill="' + suit.ink + '" letter-spacing="-.5">' + rank + "</text>" +
    '<text x="0" y="' + (size * 0.62) + '" text-anchor="middle" font-size="' + (size * 0.52) + '" fill="' + suit.accent + '">' + suit.glyph + "</text>" +
    "</g>"
  );
}

export function cardSvg(card) {
  const suit = SUITS.find((s) => s.id === card.suit) || SUITS[0];
  const uid = "c" + card.uid;
  const isCourt = card.rank === "J" || card.rank === "Q" || card.rank === "K";
  const isAce = card.rank === "A";
  const gold = card.gold;

  let body = "";
  if (isAce) {
    body +=
      '<circle cx="100" cy="143" r="66" fill="url(#halo' + uid + ')" opacity=".85"/>' +
      '<g transform="translate(100 143)" opacity=".98">' +
      '<circle cx="0" cy="0" r="58" fill="none" stroke="' + suit.accent + '" stroke-width=".8" opacity=".45" stroke-dasharray="1 4"/>' +
      '<circle cx="0" cy="0" r="50" fill="none" stroke="' + suit.accent + '" stroke-width=".6" opacity=".25"/>' +
      pipMarkup(0, 0, 104, suit, uid, 1, 0) +
      "</g>" +
      '<g fill="none" stroke="' + suit.accent + '" stroke-width=".8" opacity=".35">' +
      '<path d="M100 64 L 100 42"/><path d="M100 222 L 100 244"/><path d="M38 143 L 22 143"/><path d="M162 143 L 178 143"/>' +
      '<path d="M56 99 L 45 88"/><path d="M144 99 L 155 88"/><path d="M56 187 L 45 198"/><path d="M144 187 L 155 198"/>' +
      "</g>";
  } else if (isCourt) {
    const crownTop = card.rank === "K" ? "M-28 -70 L-22 -92 L-8 -78 L0 -98 L8 -78 L22 -92 L28 -70 Z" : "M-24 -70 L-18 -88 L-7 -77 L0 -93 L7 -77 L18 -88 L24 -70 Z";
    body +=
      '<circle cx="100" cy="146" r="60" fill="url(#halo' + uid + ')" opacity=".7"/>' +
      '<g transform="translate(100 154)">' +
      '<circle cx="0" cy="0" r="54" fill="none" stroke="' + suit.accent + '" stroke-width="1" opacity=".5"/>' +
      '<circle cx="0" cy="0" r="47" fill="none" stroke="' + suit.accent + '" stroke-width=".6" opacity=".3" stroke-dasharray="2 3"/>' +
      pipMarkup(0, 4, 72, suit, uid, 1, 0) +
      '<path d="' + crownTop + '" fill="' + (gold ? "#f3cf76" : suit.accent) + '" stroke="' + suit.deep + '" stroke-width="1" opacity=".95"/>' +
      '<circle cx="0" cy="-88" r="3.2" fill="' + suit.accent + '"/>' +
      '<path d="M-38 52 C -14 60 14 60 38 52" fill="none" stroke="' + suit.accent + '" stroke-width="1.1" opacity=".7"/>' +
      '<text x="0" y="76" text-anchor="middle" font-family="Orbitron, Arial Black, sans-serif" font-weight="800" font-size="11" letter-spacing="5" fill="' + suit.ink + '" opacity=".7">' + card.rank + "</text>" +
      "</g>";
  } else {
    const pips = PIP_LAYOUTS[card.rank] || [];
    body +=
      '<g transform="translate(0 0)">' +
      pipMarkup(100, 146, 120, suit, uid, 0.05, 0) +
      "</g>";
    pips.forEach(([px, py], i) => {
      const x = 30 + px * 140;
      const y = 58 + py * 200;
      const flip = py > 0.52 ? 180 : 0;
      const size = card.rank === "10" ? 21 : 25;
      body += pipMarkup(x, y, size, suit, uid, 0.95, flip);
      if (i === 0 && gold) {
        body += '<circle cx="' + x + '" cy="' + y + '" r="22" fill="none" stroke="#f3cf76" stroke-width="1" opacity=".7"/>';
      }
    });
  }

  return (
    '<svg class="card__svg" viewBox="0 0 ' + FACE_W + " " + FACE_H + '" xmlns="http://www.w3.org/2000/svg" role="img">' +
    "<defs>" +
    '<linearGradient id="paper' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#fbf6e8"/><stop offset=".55" stop-color="#f2e9d4"/><stop offset="1" stop-color="#e8dbc0"/>' +
    "</linearGradient>" +
    '<linearGradient id="gold' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#f9e6ad"/><stop offset=".32" stop-color="#c69a4a"/><stop offset=".62" stop-color="#8a5f22"/><stop offset=".82" stop-color="#f0d493"/>' +
    "</linearGradient>" +
    '<radialGradient id="halo' + uid + '" cx="50%" cy="50%" r="50%">' +
    '<stop offset="0" stop-color="' + suit.accent + '" stop-opacity=".34"/><stop offset=".62" stop-color="' + suit.accent + '" stop-opacity=".09"/><stop offset="1" stop-color="' + suit.accent + '" stop-opacity="0"/>' +
    "</radialGradient>" +
    '<pattern id="dot' + uid + '" width="9" height="9" patternUnits="userSpaceOnUse">' +
    '<circle cx="1.2" cy="1.2" r=".55" fill="' + suit.accent + '" opacity=".18"/></pattern>' +
    "</defs>" +
    '<rect x="1.2" y="1.2" width="197.6" height="283.6" rx="13" fill="url(#paper' + uid + ')" stroke="' + (gold ? "#f0c76d" : "#d8b878") + '" stroke-width="2.4"/>' +
    '<rect x="7" y="7" width="186" height="272" rx="9" fill="none" stroke="url(#gold' + uid + ')" stroke-width="1.5"/>' +
    '<rect x="12" y="12" width="176" height="262" rx="6" fill="none" stroke="' + suit.accent + '" stroke-width=".55" opacity=".4"/>' +
    '<rect x="12" y="12" width="176" height="262" rx="6" fill="url(#dot' + uid + ')" opacity=".55"/>' +
    cornerFlourish(17, 17, 1, 1, suit.accent) +
    cornerFlourish(183, 17, -1, 1, suit.accent) +
    cornerFlourish(17, 269, 1, -1, suit.accent) +
    cornerFlourish(183, 269, -1, -1, suit.accent) +
    rankGlyph(card.rank, 25, 45, card.rank === "10" ? 24 : 29, suit, uid, 0) +
    rankGlyph(card.rank, 175, 241, card.rank === "10" ? 24 : 29, suit, uid, 180) +
    body +
    (gold
      ? '<path d="M100 4 L 112 24 L 88 24 Z" fill="#f6d98e" opacity=".9"/><circle cx="100" cy="24" r="2.4" fill="#fff3c9"/>'
      : "") +
    "</svg>"
  );
}

export function buildDeck(level, seed) {
  const rng = mulberry32(seed >>> 0);
  const all = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      all.push({ rank: rank, suit: suit.id });
    }
  }
  const golden = { rank: "A", suit: "spades" };
  let pool = all.filter((face) => !(level.gold && face.rank === golden.rank && face.suit === golden.suit));
  shuffle(pool, rng);
  const chosen = [];
  if (level.gold) chosen.push(golden);
  while (chosen.length < level.pairs && pool.length) chosen.push(pool.pop());

  const cards = [];
  chosen.forEach((face, pairIndex) => {
    for (let copy = 0; copy < 2; copy++) {
      cards.push({
        uid: pairIndex + "-" + copy,
        pairId: face.rank + "-" + face.suit,
        rank: face.rank,
        suit: face.suit,
        gold: !!level.gold && face.rank === golden.rank && face.suit === golden.suit,
        pairIndex: pairIndex,
      });
    }
  });
  shuffle(cards, rng);
  return cards.map((card, index) => Object.assign(card, { index: index }));
}

export function deckSeed(levelId, runToken) {
  return (Number(levelId) * 7919 + Number(runToken || Date.now() % 100000)) >>> 0;
}

export function cardName(card, sdk) {
  const rankKey = "rank." + card.rank;
  const suit = SUITS.find((s) => s.id === card.suit) || SUITS[0];
  return sdk.t("aria.cardUp", {
    rank: sdk.t(rankKey),
    suit: sdk.t(suit.nameKey),
  });
}
