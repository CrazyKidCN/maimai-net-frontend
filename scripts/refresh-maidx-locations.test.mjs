import assert from "node:assert/strict";
import test from "node:test";

import { parseArgs } from "./refresh-maidx-locations.mjs";

test("refresh --force is off by default and does not skip other flags", () => {
  const defaults = parseArgs([]);
  assert.equal(defaults.force, false);
  assert.equal(defaults.dryRun, false);

  const forced = parseArgs([
    "--force",
    "--dry-run",
    "--concurrency=1",
    "--min-interval=800",
  ]);
  assert.equal(forced.force, true);
  assert.equal(forced.dryRun, true);
  assert.equal(forced.concurrency, 1);
  assert.equal(forced.minIntervalMs, 800);

  const targeted = parseArgs(["--place-id=5110,3470", "--place-id=3693"]);
  assert.deepEqual(targeted.placeIds, ["5110", "3470", "3693"]);
});
