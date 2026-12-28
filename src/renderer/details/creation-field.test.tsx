// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Renderer } from "../../../test/freelens-extensions";
import { elementIdOf, FIELD } from "../../common/views/cluster-creation";
import { CREATION_IDS, CreationField } from "./creation-field";

import type { CreationFieldProps } from "./creation-field";

const { Input } = Renderer.Component;
const REGION = FIELD.variable("region");

function row(props: Partial<CreationFieldProps> = {}) {
  const onLeave = vi.fn<CreationFieldProps["onLeave"]>();

  render(
    <CreationField field={REGION} label="region" says={{ refusals: [] }} onLeave={onLeave} {...props}>
      {props.children ?? ((control) => <Input {...control} value="" />)}
    </CreationField>,
  );
  return onLeave;
}

const wordsOf = (element: Element) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter((id) => id !== "")
    .map((id) => document.getElementById(id)?.textContent);

afterEach(cleanup);

describe("one row of the form that creates a Cluster (SPEC-0024, The form)", () => {
  it("ties its label to the control, to which it gives the id that the Input of the host keeps", () => {
    row();

    const control = screen.getByLabelText("region");

    expect(control.tagName).toBe("INPUT");
    expect(control.id).toBe(elementIdOf(REGION));
    expect(control.id).not.toContain(" ");
    expect(screen.getByTestId(CREATION_IDS.field).dataset.capiField).toBe(REGION);
    expect(control.getAttribute("aria-invalid")).toBe("false");
    expect(wordsOf(control)).toEqual([]);
  });

  it("leaves the id with the control that has it", () => {
    row({
      children: (control) => (
        <>
          <input data-testid="before" />
          <textarea {...control} />
        </>
      ),
    });

    expect(screen.getByLabelText("region").tagName).toBe("TEXTAREA");
    expect(screen.getByTestId("before").id).toBe("");
  });

  it("marks a needed one with an asterisk, and says it to a screen reader", () => {
    row({ needed: true });

    expect(screen.getByText("*").getAttribute("aria-hidden")).toBe("true");
    expect(document.querySelector("label")?.textContent).toBe("region * required");
  });

  it("describes the control by its hints, then the words of the form, then those of the project as they came", () => {
    row({
      hints: ["Where the machines run.", "Such as eu-west"],
      says: { problem: "The class requires it.", refusals: ['Unsupported value: "mars"', "must match"] },
    });

    const control = screen.getByLabelText("region");

    expect(wordsOf(control)).toEqual([
      "Where the machines run.Such as eu-west",
      "The class requires it.",
      'Unsupported value: "mars"must match',
    ]);
    expect(control.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByTestId(CREATION_IDS.problem).textContent).toBe("The class requires it.");
    expect(screen.getAllByTestId(CREATION_IDS.refusal).map(({ textContent }) => textContent)).toEqual([
      'Unsupported value: "mars"',
      "must match",
    ]);
  });

  it("is not valid for a refusal of the project alone", () => {
    row({ says: { refusals: ["must match"] } });

    expect(screen.getByLabelText("region").getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByTestId(CREATION_IDS.problem)).toBeNull();
  });

  it("is left when the focus goes out of the row, not from one control of it to another", () => {
    const onLeave = row({
      children: (control) => (
        <>
          <input {...control} />
          <button type="button">as JSON</button>
        </>
      ),
    });
    const control = screen.getByLabelText("region");

    fireEvent.blur(control, { relatedTarget: screen.getByText("as JSON") });
    expect(onLeave).not.toHaveBeenCalled();
    fireEvent.blur(control, { relatedTarget: document.body });
    expect(onLeave.mock.calls).toEqual([[REGION]]);
  });
});
