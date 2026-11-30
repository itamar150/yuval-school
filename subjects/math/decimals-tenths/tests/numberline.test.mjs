import test from 'node:test';
import assert from 'node:assert/strict';
import { gestureKind } from '../js/ui/numberLine.js';

test('a press that barely moves is a tap', () => {
  assert.equal(gestureKind(0, 0, 'touch'), 'tap');
  assert.equal(gestureKind(3, -3, 'mouse'), 'tap');
});

test('a mostly horizontal move drags the frog, with finger or mouse', () => {
  assert.equal(gestureKind(30, 5, 'touch'), 'drag');
  assert.equal(gestureKind(-30, 12, 'touch'), 'drag');
  assert.equal(gestureKind(20, 20, 'touch'), 'drag', 'a perfect diagonal still drags');
  assert.equal(gestureKind(2, 40, 'mouse'), 'drag', 'a mouse may drag in any direction');
});

test('a mostly vertical touch is a page swipe: the frog must not move', () => {
  assert.equal(gestureKind(3, 40, 'touch'), 'scroll');
  assert.equal(gestureKind(-8, -25, 'touch'), 'scroll');
});
