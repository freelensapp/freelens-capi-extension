/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The scope of a run of `pnpm test:integration` (docs/development/TESTING.md, "What a pull request runs"): the whole of
// its sessions, or the short one, which the integration workflow asks with TEST_SCOPE=short, so that a pull request has
// its answer in about ten minutes. The short one leaves out the sessions of `LONG_SCOPE_SESSIONS` of
// vitest.integration.config.ts, whole, and, of the two sessions below, the parts that take the longest; and it opens
// once every page whose own session it does not run (`fixtures.tests.ts`). What it leaves out runs in
// `pnpm test:long`, on a workstation. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

/** Whether this run takes the short scope. */
export const SHORT_SCOPE = process.env.TEST_SCOPE === "short";

/**
 * The states whose trees the session of the tree reads whole in the short scope, one for each family of rows; the unit
 * tests of `test/tree-*.test.ts` hold the trees of every state against the functions that make them.
 */
export const SHORT_SCOPE_TREES: readonly string[] = [
  "bootstrap-content",
  "control-plane-remediating",
  "deleting",
  "health-check-states",
  "healthy",
  "ip-addresses",
  "kamaji-healthy",
  "machine-pools",
  "machine-states",
  "no-status",
  "rolling-out",
  "topology-states",
];
