import { describe, expect, it } from "vitest";
import { nextChangeOf } from "./next-change";

import type { ObjectStatus } from "../status/index";

// When a view evaluates the status model again (SPEC-0003, "How a view uses it"): a list by its rows, the details of an
// object by its own result and those of the objects that it names, one of which may have none.

describe("the time at which a list evaluates its rows again", () => {
  const at = (changesAt: number | undefined) => ({ changesAt }) as ObjectStatus;

  it("is the earliest one after now that a result names, or none", () => {
    expect(nextChangeOf([at(4000), at(undefined), undefined, at(2000), at(500), at(3000)], 1000)).toBe(2000);
    expect(nextChangeOf([at(1000), at(undefined), undefined], 1000)).toBeUndefined();
  });
});
