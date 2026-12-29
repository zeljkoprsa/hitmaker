/** One notch, 6 degrees, is 1 BPM. A full turn is 60 BPM on every screen. */
export const DEGREES_PER_BPM = 6;

export interface Point {
  x: number;
  y: number;
}

/** Turns between two finger positions, in degrees around the dial's centre.
 *  Clockwise is positive. Near the centre a tiny move would be a huge angle, so
 *  inside `minRadius` it counts as if it were made at that distance. */
export const turnBetween = (from: Point, to: Point, minRadius: number): number => {
  const cross = from.x * to.y - from.y * to.x;
  const dot = from.x * to.x + from.y * to.y;
  const degrees = (Math.atan2(cross, dot) * 180) / Math.PI;
  const radius = Math.min(Math.hypot(from.x, from.y), Math.hypot(to.x, to.y));
  return degrees * Math.min(1, radius / minRadius);
};

export interface TurnSample {
  time: number;
  /** Total degrees turned so far */
  turned: number;
}

const SAMPLE_WINDOW = 80; // ms of movement that decide the speed
const REST_TIME = 50; // A finger still this long before lifting has stopped
const SPIN_THRESHOLD = 0.2; // deg/ms lost to friction, so careful turns stay put
const MAX_SPIN = 1.5; // deg/ms

/** Speed the dial keeps after the finger lifts, in deg/ms. 0 means it stays. */
export const releaseSpeed = (samples: TurnSample[], now: number): number => {
  const last = samples[samples.length - 1];
  if (!last || now - last.time > REST_TIME) return 0;
  const first = samples.find(sample => last.time - sample.time <= SAMPLE_WINDOW);
  if (!first || last.time - first.time < 8) return 0;
  const speed = (last.turned - first.turned) / (last.time - first.time);
  const kept = Math.min(Math.max(Math.abs(speed) - SPIN_THRESHOLD, 0), MAX_SPIN);
  return Math.sign(speed) * kept;
};

const SPIN_DECAY = 325; // ms; larger spins longer

/** Moves a free-spinning dial on by `dt` ms. */
export const spinStep = (speed: number, dt: number): { turned: number; speed: number } => {
  const next = speed * Math.exp(-dt / SPIN_DECAY);
  return { turned: (speed - next) * SPIN_DECAY, speed: next };
};
