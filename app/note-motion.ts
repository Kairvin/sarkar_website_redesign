// A second, reversible timeline follows the moment the atomizer is uncovered.
export const NOTE_DURATION = 1.65;
export const NOTE_RELEASE_TIME = .32;
export const NOTE_STAGGER = .24;
export const NOTE_TRAVEL_TIME = 1.12;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
// Quintic interpolation keeps both velocity and acceleration zero at the endpoints.
const smootherstep = (value: number) => {
  const t = clamp(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export const NOTE_LAYOUT = [
  { id: 'top', title: 'Top notes', x: -2.72, y: 5.80, size: 2.72, roll: -.10 },
  { id: 'heart', title: 'Heart notes', x: 2.75, y: 4.42, size: 2.95, roll: .10 },
  { id: 'base', title: 'Base notes', x: -2.62, y: 2.20, size: 2.70, roll: -.07 },
] as const;

export function noteLayout(index: number, compact = false) {
  const layout = NOTE_LAYOUT[index];
  return compact ? {...layout, x: layout.x * 1.18, size: layout.size * .84} : layout;
}

export function notePose(time: number, index: number, reducedMotion = false, compact = false) {
  const layout = noteLayout(index, compact);
  const raw = clamp((time - index * NOTE_STAGGER) / NOTE_TRAVEL_TIME);
  const travel = smootherstep(raw);
  const x = reducedMotion ? layout.x : layout.x * travel;
  const y = reducedMotion ? layout.y : 4.68 + (layout.y - 4.68) * travel + Math.sin(travel * Math.PI) * .38;
  return {
    x,
    y,
    z: -1.25,
    scale: reducedMotion ? 1 : .38 + travel * .62,
    roll: reducedMotion ? 0 : layout.roll * (1 - travel),
    opacity: smootherstep(raw / .65),
    labelOpacity: smootherstep((raw - .57) / .43),
  };
}

export function advanceNoteTime(time: number, delta: number, revealing: boolean) {
  const dt = Math.max(0, Math.min(delta, .05));
  return revealing ? Math.min(NOTE_DURATION, time + dt) : Math.max(0, time - dt * 2.15);
}
