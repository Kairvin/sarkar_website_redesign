// Shared, deterministic choreography. Durations are in seconds.
export const REVEAL_DURATION = 1.4;
export const SLIDE_DURATION = 0.95;

export function bezier(x: number, x1: number, y1: number, x2: number, y2: number): number {
  x = Math.min(1, Math.max(0, x));
  if (x === 0 || x === 1) return x;
  const at = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid, x1, x2) < x) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2, y1, y2);
}

// Silky luxury easing curves
export const easeOut = (t: number) => bezier(t, 0.16, 1, 0.3, 1);
export const easeInOut = (t: number) => bezier(t, 0.65, 0, 0.25, 1);
export const butterEase = (t: number) => bezier(t, 0.22, 1, 0.36, 1);

export interface RevealPose {
  lift: number;
  tilt: number;
  pitch: number;
  capY: number;
  capX: number;
  capYaw: number;
  capTilt: number;
}

/**
 * 2-Stage Keyframe Choreography:
 * Stage 1 (0.0 to ~0.45): Bottle smoothly floats up from pedestal with subtle tilt. Cap stays sealed.
 * Stage 2 (~0.45 to 1.0): Bottle stays suspended while cap smoothly twists (yaw) and glides upward (+1.55),
 * unveiling the chrome atomizer and nozzle.
 */
export function revealPose(time: number): RevealPose {
  const norm = Math.min(1, Math.max(0, time / REVEAL_DURATION));
  
  // Phase 1: Bottle levitation (active from 0.0 to 0.52)
  const liftProgress = butterEase(Math.min(1, norm / 0.52));
  const lift = liftProgress * 0.82;
  const tilt = -liftProgress * 0.045;
  const pitch = liftProgress * 0.03;

  // Phase 2: Cap rotation & reveal (active from 0.42 to 1.0)
  const capRaw = Math.max(0, norm - 0.42) / 0.58;
  const capProgress = easeInOut(Math.min(1, capRaw));
  
  const capY = 4.44 + capProgress * 1.55;
  const capX = capProgress * 0.22;
  const capYaw = capProgress * 1.85; // Smooth ~106° rotational twist
  const capTilt = -capProgress * 0.12;

  return {
    lift,
    tilt,
    pitch,
    capY,
    capX,
    capYaw,
    capTilt,
  };
}

export interface SlidePose {
  outX: number;
  outTilt: number;
  inX: number;
  inTilt: number;
}

/**
 * Buttery smooth slide transition between fragrances with aerodynamic drift tilt.
 */
export function slidePose(progress: number, direction: 1 | -1): SlidePose {
  const p = Math.min(1, Math.max(0, progress));
  
  // Outgoing slides away smoothly
  const outT = easeInOut(Math.min(1, p / 0.88));
  const outX = -direction * 9.2 * outT;
  const outTilt = -direction * 0.07 * Math.sin(outT * Math.PI);

  // Incoming starts slightly overlapping and settles into place like butter
  const inRaw = Math.max(0, p - 0.1) / 0.9;
  const inT = butterEase(Math.min(1, inRaw));
  const inX = direction * 9.2 * (1 - inT);
  const inTilt = direction * 0.07 * Math.sin((1 - inT) * Math.PI);

  return {
    outX,
    outTilt,
    inX,
    inTilt,
  };
}
