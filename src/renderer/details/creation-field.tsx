/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// One row of the form that creates a Cluster (SPEC-0024, "The form", "What the form refuses"): its label, its control,
// what stands beside it, and under it the words of the form, then those of the project as they came. The fields of the
// form and those of the variables are drawn with it.

import { useEffect, useLayoutEffect, useRef } from "react";
import { elementIdOf } from "../../common/views/cluster-creation";
import styles from "./create-cluster-form.module.scss";

import type { FocusEvent, ReactElement, ReactNode } from "react";

import type { FieldId } from "../../common/views/cluster-creation";

/** The test ids that the sessions and the walk of the pass read (`integration/__tests__/creation-page.ts`). */
export const CREATION_IDS = {
  classButton: "capi-create-cluster",
  form: "capi-creation",
  object: "capi-creation-object",
  yaml: "capi-creation-yaml",
  added: "capi-creation-added",
  toFill: "capi-creation-to-fill",
  refusals: "capi-creation-refusals",
  moreVariables: "capi-creation-more-variables",
  /** Each row has the attribute `data-capi-field`, with its `FieldId`. */
  field: "capi-creation-field",
  problem: "capi-creation-problem",
  refusal: "capi-creation-refusal",
} as const;

/** What the form gives each row, by its field. */
export interface FieldSays {
  /** The words of the form, already held back until the field was left (`isMissing`). */
  readonly problem?: string;
  /** Those of the project, as they came. */
  readonly refusals: readonly string[];
}

export interface CreationFieldProps {
  readonly field: FieldId;
  readonly label: ReactNode;
  readonly needed?: boolean;
  readonly hints?: readonly ReactNode[];
  readonly says: FieldSays;
  /** The user left the field: its missing value is said from here on. */
  readonly onLeave: (field: FieldId) => void;
  /** The control, which takes the ids that tie it to its label and to its words. */
  readonly children: (control: {
    readonly id: string;
    readonly "aria-describedby": string | undefined;
    readonly "aria-invalid": boolean;
  }) => ReactNode;
}

/** The `Select` of the host leaves out what describes it (react-select, `aria-describedby`): a group around it says it. */
export function Described({
  by,
  children,
}: {
  readonly by: string | undefined;
  readonly children: ReactElement;
}): ReactElement {
  return (
    <div role="group" aria-describedby={by}>
      {children}
    </div>
  );
}

/**
 * Gives the focus to the control of an id once the next change is drawn: the one that held it leaves with that change,
 * a row that is taken away or a field in whose place another comes.
 */
export function useFocusAfter(id: string): () => void {
  const isDue = useRef(false);

  useEffect(() => {
    if (!isDue.current) return;
    isDue.current = false;
    document.getElementById(id)?.focus();
  });

  return () => {
    isDue.current = true;
  };
}

export function CreationField({
  field,
  label,
  needed = false,
  hints = [],
  says: { problem, refusals },
  onLeave,
  children,
}: CreationFieldProps): ReactElement {
  const id = elementIdOf(field);
  const hintsId = `${id}-hints`;
  const problemId = `${id}-problem`;
  const refusalsId = `${id}-refusals`;
  const describedBy = [
    ...(hints.length === 0 ? [] : [hintsId]),
    ...(problem === undefined ? [] : [problemId]),
    ...(refusals.length === 0 ? [] : [refusalsId]),
  ].join(" ");
  const control = useRef<HTMLDivElement>(null);

  // The `Input` of the host keeps the id that it is given to itself (freelens:input.tsx:404-462 at v2.2.0): the control
  // gets it here, so that its label and "Still to fill in" find it.
  useLayoutEffect(() => {
    const controls = [...(control.current?.querySelectorAll<HTMLElement>("input, textarea, select") ?? [])];

    if (controls.length > 0 && document.getElementById(id) === null) controls[0].id = id;
  });

  return (
    <div
      className={styles.row}
      data-testid={CREATION_IDS.field}
      data-capi-field={field}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        // From one control of the row to another it was not left.
        if (!event.currentTarget.contains(event.relatedTarget)) onLeave(field);
      }}
    >
      <label className={styles.label} htmlFor={id}>
        {label}
        {needed ? (
          <>
            <span aria-hidden="true"> *</span>
            <span className={styles.unseen}> required</span>
          </>
        ) : null}
      </label>
      <div className={styles.value}>
        <div ref={control} className={styles.control}>
          {children({
            id,
            "aria-describedby": describedBy === "" ? undefined : describedBy,
            "aria-invalid": problem !== undefined || refusals.length > 0,
          })}
        </div>
        {hints.length === 0 ? null : (
          <div id={hintsId} className={styles.hints}>
            {hints.map((hint, index) => (
              <div key={index}>{hint}</div>
            ))}
          </div>
        )}
        <div role="status">
          {problem === undefined ? null : (
            <div id={problemId} className={styles.refused} data-testid={CREATION_IDS.problem}>
              {problem}
            </div>
          )}
          {refusals.length === 0 ? null : (
            <div id={refusalsId} className={styles.refused}>
              {refusals.map((words) => (
                <div key={words} data-testid={CREATION_IDS.refusal}>
                  {words}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
