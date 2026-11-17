import assert from "node:assert/strict";
import { Presentation, HOLD_MS, ENTER_MS, EXIT_MS } from "./engine.mjs";

const p = new Presentation([{ id: "seed" }]);
p.advance(2000);
assert.equal(p.distance, 64);
for (const id of ["a", "b", "c"]) p.submit({ id });
p.submit({ id: "b" });
assert.deepEqual(
  p.queue.map((u) => u.id),
  ["b", "c"],
);
for (const id of ["a", "b", "c"]) {
  assert.equal(p.current.id, id);
  assert.equal(p.phase, "enter");
  p.advance(ENTER_MS - 1);
  assert.equal(p.elapsed, 0);
  p.advance(1);
  assert.equal(p.phase, "hold");
  p.advance(HOLD_MS - 1);
  assert.equal(p.elapsed, 9999);
  assert(!p.users.some((u) => u.id === id));
  p.advance(1);
  assert.equal(p.phase, "exit");
  assert.equal(p.elapsed, HOLD_MS);
  p.advance(EXIT_MS - 1);
  assert.equal(p.current.id, id);
  assert(!p.users.some((u) => u.id === id));
  p.advance(1);
  assert(p.users.some((u) => u.id === id));
  assert.equal(p.distance, 64);
}
assert.deepEqual(p.completed, ["a", "b", "c"]);
assert.equal(p.phase, "idle");
p.advance(1000);
assert.equal(p.distance, 96);

// Story segments describe only real arrivals in the current continuous batch.
assert.deepEqual(p.batch, []);
const stories = new Presentation([]);
stories.submit({ id: "a" });
assert.deepEqual(stories.batch, ["a"]);
stories.advance(ENTER_MS);
stories.advance(4000);
stories.submit({ id: "b" });
stories.submit({ id: "b" });
assert.equal(stories.elapsed, 4000);
assert.deepEqual(stories.batch, ["a", "b"]);
stories.advance(6000);
stories.advance(EXIT_MS);
assert.equal(stories.current.id, "b");
assert.deepEqual(stories.batch, ["a", "b"]);
stories.submit({ id: "c" }); // additions after a completed handoff append
assert.deepEqual(stories.batch, ["a", "b", "c"]);
stories.advance(ENTER_MS);
stories.advance(HOLD_MS);
stories.advance(EXIT_MS);
stories.advance(ENTER_MS);
stories.advance(HOLD_MS);
stories.submit({ id: "d" }); // additions during final exit stay in the batch
assert.deepEqual(stories.batch, ["a", "b", "c", "d"]);
stories.advance(EXIT_MS);
stories.advance(ENTER_MS);
stories.advance(HOLD_MS);
stories.advance(EXIT_MS);
assert.deepEqual(stories.batch, []);
stories.submit({ id: "e" });
assert.deepEqual(stories.batch, ["e"]);
assert.deepEqual(stories.completed, ["a", "b", "c", "d"]);

// Live arrivals cannot retarget an already rendered final exit. The successor
// re-establishes the matte from the rail without moving it or spending its hold.
for (const arrivalAt of [60, 180]) {
  const handoff = new Presentation([]);
  handoff.submit({ id: "a" });
  handoff.advance(ENTER_MS);
  handoff.advance(HOLD_MS);
  assert.equal(handoff.exitToRail, true);
  handoff.advance(arrivalAt);
  handoff.submit({ id: "b" });
  assert.equal(handoff.exitToRail, true);
  assert.equal(handoff.phaseElapsed, arrivalAt);
  handoff.advance(EXIT_MS - arrivalAt);
  assert.equal(handoff.current.id, "b");
  assert.equal(handoff.fromRail, true);
  assert.equal(handoff.distance, 0);
  assert.deepEqual(handoff.batch, ["a", "b"]);
  handoff.advance(ENTER_MS);
  assert.equal(handoff.elapsed, 0);
  handoff.advance(HOLD_MS - 1);
  assert.deepEqual(handoff.completed, ["a"]);
  handoff.advance(1);
  handoff.advance(EXIT_MS);
  assert.deepEqual(handoff.completed, ["a", "b"]);
}

// Every phase boundary discards delayed-frame overshoot, not just user handoffs.
const delayed = new Presentation([]);
["a", "b", "c"].forEach((id) => delayed.submit({ id }));
for (const id of ["a", "b", "c"]) {
  delayed.advance(70000);
  assert.equal(delayed.current.id, id);
  assert.equal(delayed.phase, "hold");
  assert.equal(delayed.elapsed, 0);
  delayed.advance(9999);
  assert.equal(delayed.phase, "hold");
  delayed.advance(70000);
  assert.equal(delayed.current.id, id);
  assert.equal(delayed.phase, "exit");
  assert.equal(delayed.phaseElapsed, 0);
  delayed.advance(70000);
  assert.equal(delayed.elapsed, 0);
  assert.equal(delayed.phaseElapsed, 0);
  assert.equal(delayed.distance, 0);
}
assert.deepEqual(delayed.completed, ["a", "b", "c"]);
delayed.advance(500);
assert.equal(delayed.distance, 16);

// Live preference changes snap only decorative phases, never reset hold time.
const reduced = new Presentation([]);
reduced.submit({ id: "a" });
reduced.advance(100);
reduced.setReducedMotion(true);
assert.equal(reduced.phase, "hold");
assert.equal(reduced.elapsed, 0);
reduced.advance(4000);
reduced.setReducedMotion(false);
assert.equal(reduced.elapsed, 4000);
reduced.advance(6000);
assert.equal(reduced.phase, "exit");
reduced.submit({ id: "b" });
reduced.setReducedMotion(true);
assert.equal(reduced.current.id, "b");
assert.equal(reduced.phase, "hold");
assert.equal(reduced.elapsed, 0);
reduced.advance(9999);
assert.equal(reduced.current.id, "b");
reduced.advance(1);
assert.equal(reduced.current, null);
reduced.advance(1000);
assert.equal(reduced.distance, 0);
console.log(
  "PASS: FIFO, full settled 10s holds, bounded entry/exit, phase overshoot, insertion, rail freeze/resume, continuous story batches, live additions and live reduced motion.",
);
