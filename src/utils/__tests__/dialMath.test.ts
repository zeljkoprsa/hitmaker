import { describe, expect, it } from 'vitest';

import { releaseSpeed, spinStep, turnBetween } from '../dialMath';

const at = (degrees: number, radius = 100) => ({
  x: radius * Math.cos((degrees * Math.PI) / 180),
  y: radius * Math.sin((degrees * Math.PI) / 180),
});

describe('turnBetween', () => {
  it('counts clockwise as positive all the way round', () => {
    for (let angle = 0; angle < 360; angle += 30) {
      expect(turnBetween(at(angle), at(angle + 10), 50)).toBeCloseTo(10);
      expect(turnBetween(at(angle), at(angle - 10), 50)).toBeCloseTo(-10);
    }
  });

  it('turns the same amount on a small and a large dial', () => {
    expect(turnBetween(at(0, 60), at(20, 60), 30)).toBeCloseTo(
      turnBetween(at(0, 140), at(20, 140), 70)
    );
  });

  it('does not jump when the finger crosses the centre', () => {
    expect(Math.abs(turnBetween({ x: -2, y: 1 }, { x: 2, y: 1 }, 50))).toBeLessThan(10);
  });
});

describe('releaseSpeed', () => {
  const samples = (degreesPerMs: number) =>
    Array.from({ length: 10 }, (_, i) => ({ time: i * 16, turned: i * 16 * degreesPerMs }));

  it('keeps a flick going in its own direction', () => {
    expect(releaseSpeed(samples(0.6), 150)).toBeGreaterThan(0);
    expect(releaseSpeed(samples(-0.6), 150)).toBeLessThan(0);
  });

  it('stays put after a careful turn or a pause before lifting', () => {
    expect(releaseSpeed(samples(0.1), 150)).toBe(0);
    expect(releaseSpeed(samples(0.6), 400)).toBe(0);
  });
});

describe('spinStep', () => {
  it('covers the same distance at any frame rate', () => {
    const run = (dt: number) => {
      let speed = 1;
      let turned = 0;
      for (let t = 0; t < 960; t += dt) {
        const step = spinStep(speed, dt);
        speed = step.speed;
        turned += step.turned;
      }
      return turned;
    };
    expect(run(8)).toBeCloseTo(run(32));
  });
});
