// Fixed seeds keep every hover/reversal on the same continuous path.
export const DROP_COUNT = 46;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const t = clamp(v); return 1 - Math.pow(1 - t, 3); };
export function waterPose(time: number, index: number, reduced = false) {
  const seed = ((index * 17 + 11) % 47) / 47;
  const phase = clamp((time - seed * .16) / 1.35);
  const travel = reduced ? 1 : ease(phase);
  const angle = index * 2.3999632297;
  const radius = 2.8 + seed * 1.2;
  return {
    x: Math.cos(angle) * radius * travel,
    y: 4.7 + Math.sin(angle) * radius * .78 * travel - .55 * travel * travel,
    z: -1.9 + Math.sin(index * 1.7) * .3,
    radius: (.022 + seed * .039) * (index % 8 === 0 ? 1.6 : 1),
    stretch: reduced ? 1 : 1 + (1 - travel) * 1.8,
    angle,
    opacity: ease(phase / .3),
  };
}
export function splashPose(time: number, reduced = false) {
  const p = clamp(time / 1.65);
  const travel = ease(p);
  return {
    scale: reduced ? 1 : .42 + .58 * travel,
    rotation: reduced ? 0 : -.18 * (1 - travel),
    opacity: ease(p / .35) * (.72 - .38 * travel),
    // Reveal the existing artwork clockwise over the full reversible timeline.
    // This only changes alpha; reduced motion keeps the geometry stationary above.
    reveal: p,
  };
}
