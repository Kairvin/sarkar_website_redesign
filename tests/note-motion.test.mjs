import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceNoteTime, notePose, NOTE_DURATION, NOTE_STAGGER, NOTE_LAYOUT } from '../app/note-motion.ts';

test('notes stay concealed until their respective release points', () => {
  for (let i = 0; i < 3; i++) {
    assert.equal(notePose(0, i).opacity, 0);
    assert.equal(notePose(i * NOTE_STAGGER, i).opacity, 0);
    assert.equal(notePose(i * NOTE_STAGGER, i).labelOpacity, 0);
  }
  assert.ok(notePose(.18, 0).opacity > 0);
  assert.equal(notePose(.18, 1).opacity, 0);
  assert.equal(notePose(.40, 2).opacity, 0);
});

test('all notes and labels settle completely within the reveal duration', () => {
  NOTE_LAYOUT.forEach((layout, i) => {
    const pose = notePose(NOTE_DURATION, i);
    assert.equal(pose.opacity, 1);
    assert.equal(pose.labelOpacity, 1);
    assert.equal(pose.x, layout.x);
    assert.ok(Math.abs(pose.y - layout.y) < 1e-10);
    assert.equal(pose.scale, 1);
  });
});

test('interrupted reveal reverses continuously and clears without overshoot', () => {
  let time = 0;
  for (let i = 0; i < 23; i++) time = advanceNoteTime(time, 1 / 60, true);
  const interrupted = time;
  const next = advanceNoteTime(time, 1 / 60, false);
  assert.ok(next < interrupted && next > interrupted - .04);
  for (let i = 0; i < 120; i++) time = advanceNoteTime(time, 1 / 60, false);
  assert.equal(time, 0);
  assert.equal(advanceNoteTime(NOTE_DURATION, 100, true), NOTE_DURATION);
});

test('reduced motion uses fixed positions while opacity still reveals each note', () => {
  NOTE_LAYOUT.forEach((layout, i) => {
    for (const time of [0, .2, .7, NOTE_DURATION]) {
      const pose = notePose(time, i, true);
      assert.equal(pose.x, layout.x);
      assert.equal(pose.y, layout.y);
      assert.equal(pose.scale, 1);
      assert.equal(pose.roll, 0);
    }
  });
});
