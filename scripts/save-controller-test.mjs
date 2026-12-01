import assert from "node:assert/strict";
import { createSaveController } from "../src/save-controller.mjs";

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function testRevisionOrdering() {
  let content = "revision one";
  const writes = [];
  let releaseFirst;
  const statuses = [];
  const controller = createSaveController({
    write: (value, revision) => {
      writes.push({ value, revision });
      if (revision === 1) {
        return new Promise(resolve => { releaseFirst = resolve; });
      }
      return Promise.resolve();
    },
    getContent: () => content,
    onStatus: (status, message) => statuses.push({ status, message }),
    debounceMs: 1000
  });

  controller.markDirty();
  const first = controller.flushNow();
  content = "revision two";
  controller.markDirty();
  releaseFirst();
  await first;
  await wait(30);

  assert.deepEqual(writes.map(item => [item.value, item.revision]), [
    ["revision one", 1],
    ["revision two", 2]
  ]);
  assert.equal(controller.getSnapshot().savedRevision, 2);
  assert.equal(controller.getSnapshot().revision, 2);
  assert.equal(statuses.at(-1).status, "saved");
  controller.dispose();
}

async function testAutomaticRetry() {
  let attempts = 0;
  let content = "retry me";
  const statuses = [];
  const recovered = [];
  const controller = createSaveController({
    write: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("simulated storage failure");
    },
    getContent: () => content,
    onStatus: (status, message) => statuses.push({ status, message }),
    onRecovery: value => recovered.push(value),
    debounceMs: 1000,
    retryBaseMs: 5,
    retryMaxMs: 20
  });

  controller.markDirty();
  await controller.flushNow();
  await wait(30);

  assert.equal(attempts, 2, "A failed save must be retried automatically");
  assert.equal(controller.getSnapshot().savedRevision, 1);
  assert.equal(statuses.at(-1).status, "saved");
  assert.equal(recovered.at(-1), null, "Recovery draft clears only after a successful save");
  controller.dispose();
}


async function testFlushWaitsForInFlightWrite() {
  let release;
  let content = "current document";
  const controller = createSaveController({
    write: () => new Promise(resolve => { release = resolve; }),
    getContent: () => content,
    debounceMs: 1000
  });
  controller.markDirty();
  const first = controller.flushNow();
  let secondFinished = false;
  const second = controller.flushNow().then(() => { secondFinished = true; });
  await wait(5);
  assert.equal(secondFinished, false, "A second flush must wait for the active write");
  release();
  await Promise.all([first, second]);
  assert.equal(controller.getSnapshot().savedRevision, 1);
  controller.dispose();
}

await testRevisionOrdering();
await testAutomaticRetry();
await testFlushWaitsForInFlightWrite();
console.log("DamnEditor save-controller tests passed (ordering, retry, in-flight flush).");
