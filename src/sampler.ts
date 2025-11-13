import { mulberry32 } from './rng';
import {
  PoissonConfig,
  PoissonItem,
  PoissonPlacedItem,
  PoissonResult,
} from './types';

type GridCell = number[];

export function hashStringToInt(s: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Variable-radius Poisson-like sampler.
 * - items provide their own `radius` in world units.
 * - returns non-overlapping positions for as many as will fit.
 */
export function sampleVariablePoisson(
  items: PoissonItem[],
  cfg: PoissonConfig
): PoissonResult {
  if (items.length === 0) {
    return { placed: [], unplaced: [] };
  }

  const rng = mulberry32(hashStringToInt(cfg.seed ?? 'default-seed'));
  const border = cfg.border ?? 0;
  const attempts = cfg.maxAttemptsPerItem ?? 120;
  const W = cfg.width;
  const H = cfg.height;

  // Unsure if we need to sort this or whether it will clump big items together
  const prepared = items
    .map((it) => ({ ...it }))
    .sort((a, b) => {
      if (b.radius !== a.radius) return b.radius - a.radius;
      // stable-ish tiebreaker on id
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

  const rmin = prepared.reduce((m, it) => Math.min(m, it.radius), Infinity);
  const rmax = prepared.reduce((m, it) => Math.max(m, it.radius), 0);

  // Grid cell size ~ rmin / sqrt(2) so smallest radius has ~1 sample per cell
  const cell = Math.max(8, Math.floor(rmin / Math.SQRT2) || 8);
  const cols = Math.max(1, Math.ceil((W - 2 * border) / cell));
  const rows = Math.max(1, Math.ceil((H - 2 * border) / cell));

  const grid: GridCell[] = new Array(cols * rows).fill(null).map(() => []);

  const placed: PoissonPlacedItem[] = [];
  const unplaced: PoissonItem[] = [];

  function gridIndex(x: number, y: number): number {
    const cx = Math.floor((x - border) / cell);
    const cy = Math.floor((y - border) / cell);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return -1;
    return cy * cols + cx;
  }

  function canPlace(x: number, y: number, r: number): boolean {
    // stay inside domain with border
    if (
      x < border + r ||
      y < border + r ||
      x > W - border - r ||
      y > H - border - r
    ) {
      return false;
    }

    // account for largest possible neighbour
    const searchRadius = r + rmax;

    const mincX = Math.floor((x - border - searchRadius) / cell);
    const maxcX = Math.floor((x - border + searchRadius) / cell);
    const mincY = Math.floor((y - border - searchRadius) / cell);
    const maxcY = Math.floor((y - border + searchRadius) / cell);

    for (let cy = mincY; cy <= maxcY; cy++) {
      for (let cx = mincX; cx <= maxcX; cx++) {
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
        const idx = cy * cols + cx;
        const bucket = grid[idx];
        for (const pi of bucket) {
          const pj = placed[pi];
          const dx = x - pj.x;
          const dy = y - pj.y;
          const minDist = r + pj.radius;
          if (dx * dx + dy * dy < minDist * minDist) {
            return false;
          }
        }
      }
    }
    return true;
  }

  function insertAt(x: number, y: number, base: PoissonItem): number {
    const index = placed.length;
    placed.push({
      id: base.id,
      radius: base.radius,
      x,
      y,
    });
    const gi = gridIndex(x, y);
    if (gi >= 0) grid[gi].push(index);
    return index;
  }

  // Weighted random anchor index (bigger circles more likely)
  function pickAnchor(): number | null {
    if (placed.length === 0) return null;
    let total = 0;
    const weights = placed.map((p) => p.radius);
    for (const w of weights) total += w;
    let t = rng() * total;
    for (let i = 0; i < weights.length; i++) {
      t -= weights[i];
      if (t <= 0) return i;
    }
    return placed.length - 1;
  }

  // Optionally: seed very first item in the centre.. maybe we could override this with a config option
  const first = prepared[0];
  const centreX = W / 2;
  const centreY = H / 2;
  if (canPlace(centreX, centreY, first.radius)) {
    insertAt(centreX, centreY, first);
  } else {
    // fall back to random placement for first item
    let placedFirst = false;
    for (let a = 0; a < attempts && !placedFirst; a++) {
      const rx =
        border + first.radius + rng() * (W - 2 * (border + first.radius));
      const ry =
        border + first.radius + rng() * (H - 2 * (border + first.radius));
      if (canPlace(rx, ry, first.radius)) {
        insertAt(rx, ry, first);
        placedFirst = true;
      }
    }
    if (!placedFirst) {
      unplaced.push(first);
    }
  }

  // Place the rest (skip index 0 because we handled it)
  for (let idx = 1; idx < prepared.length; idx++) {
    const it = prepared[idx];
    const r = it.radius;
    let ok = false;

    for (let a = 0; a < attempts; a++) {
      const useAnchor = placed.length > 0 && rng() < 0.7;

      let x: number, y: number;
      if (useAnchor) {
        const ai = pickAnchor()!;
        const anchor = placed[ai];
        const base = anchor.radius + r;
        const jitter = Math.min(2 * r, 0.6 * base);
        const dist = base + rng() * jitter; // annulus just beyond touching
        const ang = rng() * Math.PI * 2;
        x = anchor.x + Math.cos(ang) * dist;
        y = anchor.y + Math.sin(ang) * dist;
      } else {
        x = border + r + rng() * (W - 2 * (border + r));
        y = border + r + rng() * (H - 2 * (border + r));
      }

      if (canPlace(x, y, r)) {
        insertAt(x, y, it);
        ok = true;
        break;
      }
    }

    if (!ok) {
      unplaced.push(it);
    }
  }

  return { placed, unplaced };
}
