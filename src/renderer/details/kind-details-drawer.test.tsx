// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host, Renderer } from "../../../test/freelens-extensions";
import { objectsOfStates } from "../../../test/view-sources";
import { parseDetailsAddress } from "../../common/views/details-address";
import { KindDetailsDrawer } from "./kind-details-drawer";

import type { Renderer as Sdk } from "@freelensapp/extensions";

import type { ReactNode } from "react";

// The shell of the details that a page shows from the row of its list (SPEC-0009, SPEC-0010, "Pull requests"). Its
// states, their words, the object that is not there any more and the focus are cases of the pages that take it; this is
// the case of its error boundary alone, with a planted error.

const EXTENSION = new Renderer.LensExtension({ name: "@freelensapp/capi-extension" }) as unknown as Sdk.LensExtension;

function broken(): never {
  throw new TypeError("the sections failed");
}

function Broken(): ReactNode {
  return broken();
}

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("an error in the sections of a kind (SPEC-0004, P15)", () => {
  it.each<[string, () => ReactNode]>([
    ["in the function that makes them", broken],
    ["in one of them", () => <Broken />],
  ])("stays inside the details and leaves the list, %s", (_where, sections) => {
    const object = objectsOfStates(["healthy"]).find(({ kind }) => kind === "MachineDeployment");

    if (object === undefined) throw new Error("No MachineDeployment in the fixture of healthy");
    // React says on the console each error that a boundary keeps.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <p>the list</p>
        <KindDetailsDrawer
          kind="MachineDeployment"
          noun="MachineDeployments"
          testId="the-details"
          viewTestId="the-details-view"
          address={parseDetailsAddress(`${object.getNs()}/${object.getName()}`)}
          state={{ state: "shown", shown: { object: object as unknown as Sdk.K8sApi.KubeObject } }}
          extension={EXTENSION}
          close={vi.fn()}
          focusName={vi.fn()}
        >
          {sections}
        </KindDetailsDrawer>
      </>,
    );

    expect(screen.getByText("the list")).toBeDefined();
    expect(screen.getByTestId("the-details")).toBeDefined();
    expect(screen.queryByTestId("the-details-view")).toBeNull();
  });
});
