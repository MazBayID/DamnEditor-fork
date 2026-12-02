import assert from "node:assert/strict";
import { createRequestGuard } from "../src/request-guard.mjs";

const guard = createRequestGuard();
const first = guard.begin();
assert.equal(guard.isCurrent(first), true);

const second = guard.begin();
assert.equal(guard.isCurrent(first), false, "A newer request invalidates older results");
assert.equal(guard.isCurrent(second), true);

guard.invalidate();
assert.equal(guard.isCurrent(second), false, "Project changes invalidate pending refreshes");

const third = guard.begin();
assert.equal(guard.isCurrent(third), true, "A fresh refresh is allowed after invalidation");
console.log("Project request guard tests passed.");
