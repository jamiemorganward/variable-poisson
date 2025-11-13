/**
 * Returns the radius of the smallest circle that fully contains
 * an axis-aligned rectangle of width w and height h.
 *
 * This is the half-diagonal ("circumradius").
 */
export function rectRadius(w: number, h: number): number {
  return 0.5 * Math.hypot(w, h);
}

/**
 * Computes a radius that contains the rectangle AND includes
 * a multiplicative padding (e.g. 1.1 means +10%).
 *
 * Useful if you want "scale breathing room" or looser spacing.
 */
export function rectRadiusWithPadding(
  w: number,
  h: number,
  padding: number = 1.0
): number {
  return rectRadius(w, h) * padding;
}

/**
 * Computes a radius that contains the rectangle AND includes
 * a *fixed pixel gap* from its edge to neighbours.
 *
 * radius = baseRectRadius + gap
 *
 * This gives more predictable spacing than multiplicative padding
 * when images vary a lot in size.
 */
export function rectRadiusWithGap(
  w: number,
  h: number,
  gap: number = 0
): number {
  return rectRadius(w, h) + gap;
}

/**
 * Convenience helper:
 * Combine both concepts — use the circumradius, apply padding,
 * then enforce a minimum gap.
 *
 * Final radius = (rectRadius * padding) + gap
 *
 * Example:
 *   adaptiveRectRadius(640, 480, 1.1, 16)
 *    - enough room for scale tweening AND at least 16px separation.
 */
export function adaptiveRectRadius(
  w: number,
  h: number,
  padding: number = 1.0,
  gap: number = 0
): number {
  return rectRadius(w, h) * padding + gap;
}
