import assert from 'node:assert/strict';
import test from 'node:test';

import {
  computeElapsedSeconds,
  createIdleTimerState,
  pauseTimerState,
  restoreTimerState,
  resumeTimerState,
  startTimerState,
} from '../../shared/study/timer.js';

test('Timestamp-based timer accurately tracks start, pause, resume, and refresh restoration', () => {
  const t0 = 1_700_000_000_000;
  let state = createIdleTimerState({ mode: 'stopwatch', subjectId: 'subj-1', topic: 'Algorithms' });
  assert.equal(computeElapsedSeconds(state, t0), 0);

  // Start at t0
  state = startTimerState(state, t0);
  assert.equal(state.status, 'running');
  assert.equal(computeElapsedSeconds(state, t0 + 95_000), 95);

  // Pause after 95 seconds
  state = pauseTimerState(state, t0 + 95_000);
  assert.equal(state.status, 'paused');
  assert.equal(state.accumulatedSeconds, 95);
  // Time passing while paused must not increase elapsed seconds
  assert.equal(computeElapsedSeconds(state, t0 + 500_000), 95);

  // Resume at t0 + 500s and simulate app/tab backgrounding for 120s
  state = resumeTimerState(state, t0 + 500_000);
  const serialized = JSON.parse(JSON.stringify(state));
  const restored = restoreTimerState(serialized, null);
  assert.equal(restored.status, 'running');
  assert.equal(computeElapsedSeconds(restored, t0 + 620_000), 215);
});

test('Timer elapsed time is capped at 24 hours and handles invalid stored data safely', () => {
  const t0 = 1_700_000_000_000;
  const started = startTimerState(createIdleTimerState(), t0);
  assert.equal(computeElapsedSeconds(started, t0 + 200_000_000), 86400);

  const restoredCorrupt = restoreTimerState({ status: 'broken', accumulatedSeconds: -10 }, 'fallback-id');
  assert.equal(restoredCorrupt.status, 'idle');
  assert.equal(restoredCorrupt.subjectId, 'fallback-id');
});
