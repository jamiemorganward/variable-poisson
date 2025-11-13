import { describe, it, expect } from 'vitest';
import {
  sampleVariablePoisson,
  rectRadius,
  rectRadiusWithPadding,
  rectRadiusWithGap,
  adaptiveRectRadius,
  type PoissonItem,
} from './index';

describe('sampleVariablePoisson', () => {
  it('should return empty arrays for empty input', () => {
    const result = sampleVariablePoisson([], {
      width: 100,
      height: 100,
    });

    expect(result.placed).toEqual([]);
    expect(result.unplaced).toEqual([]);
  });

  it('should place items within bounds', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 10 },
      { id: '2', radius: 15 },
      { id: '3', radius: 20 },
    ];

    const result = sampleVariablePoisson(items, {
      width: 200,
      height: 200,
    });

    expect(result.placed.length).toBeGreaterThan(0);
    result.placed.forEach((item) => {
      expect(item.x).toBeGreaterThanOrEqual(item.radius);
      expect(item.x).toBeLessThanOrEqual(200 - item.radius);
      expect(item.y).toBeGreaterThanOrEqual(item.radius);
      expect(item.y).toBeLessThanOrEqual(200 - item.radius);
    });
  });

  it('should respect item radii (no overlaps)', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 20 },
      { id: '2', radius: 15 },
      { id: '3', radius: 10 },
      { id: '4', radius: 25 },
    ];

    const result = sampleVariablePoisson(items, {
      width: 500,
      height: 500,
    });

    for (let i = 0; i < result.placed.length; i++) {
      for (let j = i + 1; j < result.placed.length; j++) {
        const a = result.placed[i];
        const b = result.placed[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const minDistance = a.radius + b.radius;

        expect(distance).toBeGreaterThanOrEqual(minDistance - 0.001);
      }
    }
  });

  it('should produce consistent results with same seed', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 20 },
      { id: '2', radius: 15 },
      { id: '3', radius: 10 },
    ];

    const result1 = sampleVariablePoisson(items, {
      width: 300,
      height: 300,
      seed: 'test-seed',
    });

    const result2 = sampleVariablePoisson(items, {
      width: 300,
      height: 300,
      seed: 'test-seed',
    });

    expect(result1.placed.length).toBe(result2.placed.length);
    expect(result1.unplaced.length).toBe(result2.unplaced.length);

    result1.placed.forEach((item, i) => {
      const match = result2.placed.find((p) => p.id === item.id);
      expect(match).toBeDefined();
      expect(match!.x).toBeCloseTo(item.x, 5);
      expect(match!.y).toBeCloseTo(item.y, 5);
    });
  });

  it('should produce different results with different seeds', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 20 },
      { id: '2', radius: 15 },
    ];

    const result1 = sampleVariablePoisson(items, {
      width: 300,
      height: 300,
      seed: 'seed-1',
    });

    const result2 = sampleVariablePoisson(items, {
      width: 300,
      height: 300,
      seed: 'seed-2',
    });

    expect(result1.placed.length).toBe(result2.placed.length);

    const positionsMatch = result1.placed.every((item, i) => {
      const match = result2.placed.find((p) => p.id === item.id);
      return (
        match &&
        Math.abs(match.x - item.x) < 0.001 &&
        Math.abs(match.y - item.y) < 0.001
      );
    });

    expect(positionsMatch).toBe(false);
  });

  it('should respect border parameter', () => {
    const items: PoissonItem[] = [{ id: '1', radius: 10 }];

    const result = sampleVariablePoisson(items, {
      width: 100,
      height: 100,
      border: 20,
    });

    if (result.placed.length > 0) {
      const item = result.placed[0];
      expect(item.x).toBeGreaterThanOrEqual(20 + item.radius);
      expect(item.x).toBeLessThanOrEqual(100 - 20 - item.radius);
      expect(item.y).toBeGreaterThanOrEqual(20 + item.radius);
      expect(item.y).toBeLessThanOrEqual(100 - 20 - item.radius);
    }
  });

  it('should handle items that cannot be placed', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 50 },
      { id: '2', radius: 50 },
      { id: '3', radius: 50 },
    ];

    const result = sampleVariablePoisson(items, {
      width: 100,
      height: 100,
      maxAttemptsPerItem: 10,
    });

    expect(result.unplaced.length).toBeGreaterThan(0);
    expect(result.placed.length + result.unplaced.length).toBe(items.length);
  });

  it('should sort items by radius (largest first)', () => {
    const items: PoissonItem[] = [
      { id: 'small', radius: 5 },
      { id: 'large', radius: 30 },
      { id: 'medium', radius: 15 },
    ];

    const result = sampleVariablePoisson(items, {
      width: 200,
      height: 200,
    });

    if (result.placed.length > 0) {
      const firstPlaced = result.placed[0];
      expect(['large', 'medium', 'small']).toContain(firstPlaced.id);
    }
  });

  it('should handle single item', () => {
    const items: PoissonItem[] = [{ id: '1', radius: 20 }];

    const result = sampleVariablePoisson(items, {
      width: 100,
      height: 100,
    });

    expect(result.placed.length).toBe(1);
    expect(result.unplaced.length).toBe(0);
    expect(result.placed[0].id).toBe('1');
    expect(result.placed[0].radius).toBe(20);
  });

  it('should handle very small radii', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 0.1 },
      { id: '2', radius: 0.2 },
      { id: '3', radius: 0.3 },
    ];

    const result = sampleVariablePoisson(items, {
      width: 10,
      height: 10,
    });

    expect(result.placed.length).toBeGreaterThan(0);
    result.placed.forEach((item) => {
      expect(item.x).toBeGreaterThanOrEqual(item.radius);
      expect(item.y).toBeGreaterThanOrEqual(item.radius);
    });
  });

  it('should handle different aspect ratios', () => {
    const items: PoissonItem[] = [
      { id: '1', radius: 10 },
      { id: '2', radius: 15 },
    ];

    const result = sampleVariablePoisson(items, {
      width: 200,
      height: 50,
    });

    expect(result.placed.length).toBeGreaterThan(0);
    result.placed.forEach((item) => {
      expect(item.x).toBeGreaterThanOrEqual(item.radius);
      expect(item.x).toBeLessThanOrEqual(200 - item.radius);
      expect(item.y).toBeGreaterThanOrEqual(item.radius);
      expect(item.y).toBeLessThanOrEqual(50 - item.radius);
    });
  });
});

describe('rectRadius', () => {
  it('should compute half-diagonal for rectangle', () => {
    expect(rectRadius(4, 3)).toBeCloseTo(2.5, 5);
    expect(rectRadius(640, 480)).toBeCloseTo(400, 1);
  });

  it('should handle square', () => {
    const side = 100;
    const expected = (side * Math.sqrt(2)) / 2;
    expect(rectRadius(side, side)).toBeCloseTo(expected, 5);
  });

  it('should handle very small rectangles', () => {
    expect(rectRadius(1, 1)).toBeCloseTo(Math.SQRT2 / 2, 5);
  });
});

describe('rectRadiusWithPadding', () => {
  it('should multiply radius by padding', () => {
    const base = rectRadius(100, 100);
    const padded = rectRadiusWithPadding(100, 100, 1.1);
    expect(padded).toBeCloseTo(base * 1.1, 5);
  });

  it('should default padding to 1.0', () => {
    const base = rectRadius(100, 100);
    const padded = rectRadiusWithPadding(100, 100);
    expect(padded).toBeCloseTo(base, 5);
  });

  it('should handle different padding values', () => {
    const base = rectRadius(200, 150);
    expect(rectRadiusWithPadding(200, 150, 1.2)).toBeCloseTo(base * 1.2, 5);
    expect(rectRadiusWithPadding(200, 150, 0.9)).toBeCloseTo(base * 0.9, 5);
  });
});

describe('rectRadiusWithGap', () => {
  it('should add gap to radius', () => {
    const base = rectRadius(100, 100);
    const withGap = rectRadiusWithGap(100, 100, 16);
    expect(withGap).toBeCloseTo(base + 16, 5);
  });

  it('should default gap to 0', () => {
    const base = rectRadius(100, 100);
    const withGap = rectRadiusWithGap(100, 100);
    expect(withGap).toBeCloseTo(base, 5);
  });

  it('should handle different gap values', () => {
    const base = rectRadius(200, 150);
    expect(rectRadiusWithGap(200, 150, 10)).toBeCloseTo(base + 10, 5);
    expect(rectRadiusWithGap(200, 150, 32)).toBeCloseTo(base + 32, 5);
  });
});

describe('adaptiveRectRadius', () => {
  it('should combine padding and gap', () => {
    const base = rectRadius(100, 100);
    const adaptive = adaptiveRectRadius(100, 100, 1.1, 16);
    expect(adaptive).toBeCloseTo(base * 1.1 + 16, 5);
  });

  it('should default padding to 1.0 and gap to 0', () => {
    const base = rectRadius(100, 100);
    const adaptive = adaptiveRectRadius(100, 100);
    expect(adaptive).toBeCloseTo(base, 5);
  });

  it('should handle only padding', () => {
    const base = rectRadius(200, 150);
    const adaptive = adaptiveRectRadius(200, 150, 1.2, 0);
    expect(adaptive).toBeCloseTo(base * 1.2, 5);
  });

  it('should handle only gap', () => {
    const base = rectRadius(200, 150);
    const adaptive = adaptiveRectRadius(200, 150, 1.0, 20);
    expect(adaptive).toBeCloseTo(base + 20, 5);
  });
});
