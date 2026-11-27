/* =========================================================================
   Neon Vault — floor plan
   -------------------------------------------------------------------------
   Twelve tables, from a four-pair warm-up to a fifty-six-card duel with the
   house. Each level has a countdown AND a hard cap on pair attempts, so a
   sloppy run can lose on either clock.

     pairs      identical cards dealt on the felt
     rows/cols  desktop table layout
     mobileCols column count used on narrow screens
     time       countdown in seconds
     turns      maximum pair attempts (one attempt = two flips)
     scene      painted room behind the table (1 - 12)
     gold       one Golden Ace pair is shuffled in (+8s, +$300)
     boss       the final table against Madame Volt
   ========================================================================= */

export const LEVELS = [
  { id: 1,  pairs: 4,  rows: 2, cols: 4, mobileCols: 4, time: 50,  scene: 1,  difficulty: "easy" },
  { id: 2,  pairs: 5,  rows: 2, cols: 5, mobileCols: 5, time: 60,  scene: 2,  difficulty: "easy" },
  { id: 3,  pairs: 6,  rows: 3, cols: 4, mobileCols: 4, time: 72,  scene: 3,  difficulty: "easy" },
  { id: 4,  pairs: 8,  rows: 4, cols: 4, mobileCols: 4, time: 86,  scene: 4,  difficulty: "medium", gold: true },
  { id: 5,  pairs: 10, rows: 4, cols: 5, mobileCols: 5, time: 100, scene: 5,  difficulty: "medium" },
  { id: 6,  pairs: 12, rows: 4, cols: 6, mobileCols: 6, time: 116, scene: 6,  difficulty: "medium" },
  { id: 7,  pairs: 14, rows: 4, cols: 7, mobileCols: 5, time: 134, scene: 7,  difficulty: "hard", gold: true },
  { id: 8,  pairs: 16, rows: 4, cols: 8, mobileCols: 6, time: 152, scene: 8,  difficulty: "hard" },
  { id: 9,  pairs: 18, rows: 6, cols: 6, mobileCols: 6, time: 174, scene: 9,  difficulty: "hard", gold: true },
  { id: 10, pairs: 21, rows: 6, cols: 7, mobileCols: 6, time: 198, scene: 10, difficulty: "nightmare" },
  { id: 11, pairs: 24, rows: 6, cols: 8, mobileCols: 6, time: 228, scene: 11, difficulty: "nightmare", gold: true },
  { id: 12, pairs: 28, rows: 7, cols: 8, mobileCols: 7, time: 268, scene: 12, difficulty: "nightmare", gold: true, boss: true },
];

const TURN_SLACK = { easy: 1.15, medium: 1.0, hard: 0.85, nightmare: 0.7 };

export function turnBudget(level) {
  const slack = TURN_SLACK[level.difficulty] ?? 0.7;
  return level.pairs + Math.ceil(level.pairs * slack);
}

for (const level of LEVELS) level.turns = turnBudget(level);

export const TOTAL_LEVELS = LEVELS.length;

export function getLevel(id) {
  return LEVELS.find((level) => level.id === id) || LEVELS[0];
}

export function levelNameKey(id) {
  return "chapters." + id + ".name";
}

export function levelSubKey(id) {
  return "chapters." + id + ".sub";
}

export function roman(id) {
  const table = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let n = id;
  let out = "";
  for (const [value, glyph] of table) {
    while (n >= value) {
      out += glyph;
      n -= value;
    }
  }
  return out;
}
