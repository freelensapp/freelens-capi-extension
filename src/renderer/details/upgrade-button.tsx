/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button Upgrade of the row Version asked, the form of its confirmation and the preview of its plan (SPEC-0025, P1 to
// P3, P5, P6). What may be asked, what is written and what is said of it come from `upgrading.ts`; the confirmation, the
// questions and the requests are those of `src/renderer/writes`: nothing is sent from here.

import { Renderer } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  upgradeActionOf,
  upgradeClassOf,
  upgradeFormOf,
  upgradePreviewOf,
  upgradingFrom,
  versionAskedIn,
} from "../../common/views/upgrading";
import { UPGRADE_WORDS } from "../../common/views/words";
import { readClusterClass } from "../writes/cluster-writes";
import { ActionButton } from "./action-button";
import { Disclosure } from "./reference-sections";
import { TableBox } from "./table-box";
import styles from "./upgrade-button.module.scss";

import type { IObservableValue } from "mobx";
import type { ComponentType, ReactElement } from "react";

import type { PreviewRow, UpgradeClass, UpgradeForm, Upgrading } from "../../common/views/upgrading";
import type { Action, ActionFormProps, ActionPreviewProps } from "../writes/action-state";
import type { DrawnAction } from "./action-button";

const {
  Component: { DrawerItem, DrawerTitle, Input, Radio, RadioGroup, Table, TableCell, TableHead, TableRow },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read. */
export const UPGRADE_BUTTON = "capi-upgrade";
export const UPGRADE_FIELD = "capi-upgrade-version";
export const UPGRADE_CHOICE = "capi-upgrade-choice";
export const UPGRADE_NOW = "capi-upgrade-now";
export const UPGRADE_HINT = "capi-upgrade-hint";
export const UPGRADE_PROBLEM = "capi-upgrade-problem";
export const UPGRADE_PREVIEW = "capi-upgrade-preview";
export const UPGRADE_STEP = "capi-upgrade-step";
export const UPGRADE_NO_STEPS = "capi-upgrade-no-steps";
export const UPGRADE_PART = "capi-upgrade-part";
export const UPGRADE_MACHINES = "capi-upgrade-machines";

export interface UpgradeButtonProps {
  /** Of the Cluster as the view has it at this render: the open confirmation follows it. */
  readonly upgrading: Upgrading;
}

type OfferedUpgrade = Extract<Upgrading, { readonly state: "offered" }>;

/** The button, on, or off with why; nothing where there is none (P1, P2), and an open confirmation still follows. */
export function UpgradeButton({ upgrading }: UpgradeButtonProps): ReactElement {
  return (
    <ActionButton
      label={UPGRADE_WORDS.button}
      testId={UPGRADE_BUTTON}
      button={buttonOf(upgrading)}
      value={upgrading}
      isSame={isSameCluster}
    />
  );
}

function buttonOf(upgrading: Upgrading): DrawnAction<Upgrading, string> | undefined {
  if (upgrading.state === "none") return undefined;

  const name = UPGRADE_WORDS.title(upgrading.object.name);

  return {
    name,
    off: upgrading.state === "off" ? upgrading.why : undefined,
    actionOf: (read) => {
      if (upgrading.state === "off") throw new Error(`${name} is off`);
      return actionOf(upgrading, read);
    },
  };
}

function isSameCluster({ object: one }: Upgrading, { object: other }: Upgrading): boolean {
  return one.namespace === other.namespace && one.name === other.name;
}

/** What the form and the preview of one action read, all of it observable. */
interface OpenUpgrade {
  readonly now: () => Upgrading;
  /** The last offer: a button that went off leaves the form as it was. */
  readonly offered: () => OfferedUpgrade;
  readonly clusterClass: () => UpgradeClass;
  /** What the form has, for the preview, which the dialog gives no input. */
  readonly input: IObservableValue<string>;
}

function actionOf(first: OfferedUpgrade, read: () => Upgrading): Action<string> {
  const { object, target, classTarget } = first;
  // The class as the view had it, or what the one GET of the dialog found ("The class").
  const answer = observable.box<UpgradeClass>(first.clusterClass, { deep: false });
  let last = first;

  const offered = () => {
    const now = read();

    if (now.state === "offered") last = now;
    return last;
  };
  const open: OpenUpgrade = {
    now: read,
    offered,
    // Once the view itself reads the class, its value wins.
    clusterClass: () => {
      const { clusterClass } = offered();

      return clusterClass.state === "reading" ? answer.get() : clusterClass;
    },
    input: observable.box(""),
  };
  // Made once: another component at each render would close the folds.
  const preview = previewOf(open);

  return {
    title: UPGRADE_WORDS.title(object.name),
    object: { kind: "Cluster", namespace: object.namespace, name: object.name, cluster: object.name, uid: target.uid },
    initial: "",
    Form: formOf(open),
    opened: (signal) => {
      if (first.clusterClass.state !== "reading") return;
      void readClusterClass(classTarget, signal).then((found) => {
        if (!signal.aborted) runInAction(() => answer.set(upgradeClassOf(found)));
      });
    },
    plan: (input, now) => ({ ...upgradeActionOf(upgradingFrom(read(), now), open.clusterClass(), input), preview }),
  };
}

// The form of one action, made with it, so that it stays one component as long as its confirmation is open.
function formOf(open: OpenUpgrade): ComponentType<ActionFormProps<string>> {
  return observer(({ input, change, problem, now }: ActionFormProps<string>) => {
    const id = useId();
    const [typed, setTyped] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const upgrading = upgradingFrom(open.now(), now);
    const clusterClass = open.clusterClass();
    const form = upgradeFormOf(upgrading.state === "offered" ? upgrading : open.offered(), clusterClass);
    const from = upgrading.state === "none" ? null : upgrading.from;
    // With no class, or none of its versions left, there is nothing to type or to choose.
    const closed = clusterClass.state === "not-there" || (form.state === "choice" && form.choices.length === 0);
    // The form opens empty, which it refuses. The text field has its hint, and is blamed only for what somebody typed;
    // a choice has none, and asks for one. What turned the button off meanwhile, or a class that allows nothing, is said
    // at once.
    const isBlamed = typed || closed || upgrading.state !== "offered";
    const said = isBlamed || form.state === "choice" ? problem : undefined;
    const nowId = `${id}-now`;
    const hintId = `${id}-hint`;
    const problemId = `${id}-problem`;
    const describedBy =
      [
        ...(from === null ? [] : [nowId]),
        ...(form.state === "text" && !closed ? [hintId] : []),
        ...(said === undefined ? [] : [problemId]),
      ].join(" ") || undefined;

    const ask = (version: string) => {
      setTyped(true);
      runInAction(() => open.input.set(version));
      change(version);
    };

    useFirstStop(box, form.state !== "reading" && !closed);

    return (
      <DrawerItem name={UPGRADE_WORDS.field}>
        <div ref={box} className={styles.version}>
          {closed || form.state === "reading" ? null : form.state === "choice" ? (
            <VersionChoice form={form} input={input} choose={ask} describedBy={describedBy} />
          ) : (
            <Input
              className={styles.field}
              value={input}
              onChange={ask}
              // An Enter confirms: it is the submit of the form.
              blurOnEnter={false}
              spellCheck={false}
              aria-label={UPGRADE_WORDS.field}
              aria-describedby={describedBy}
              aria-invalid={said !== undefined}
              data-testid={UPGRADE_FIELD}
            />
          )}
          {from === null ? null : (
            <span id={nowId} data-testid={UPGRADE_NOW}>
              {UPGRADE_WORDS.now(from)}
            </span>
          )}
        </div>
        {form.state !== "text" || closed ? null : (
          <p id={hintId} className={styles.hint} data-testid={UPGRADE_HINT}>
            {form.hint}
          </p>
        )}
        <div role="status">
          {said === undefined ? null : (
            <p id={problemId} className={isBlamed ? styles.problem : styles.hint} data-testid={UPGRADE_PROBLEM}>
              {said}
            </p>
          )}
        </div>
      </DrawerItem>
    );
  });
}

// One choice among the versions of the class (P3). The host takes an Enter on a choice as a click on it and keeps it
// from the form, so that it sends nothing (freelens:packages/core/src/renderer/components/radio/radio.tsx:73-79).
function VersionChoice({
  form,
  input,
  choose,
  describedBy,
}: {
  form: Extract<UpgradeForm, { readonly state: "choice" }>;
  input: string;
  choose: (version: string) => void;
  describedBy: string | undefined;
}) {
  const group = useRef<HTMLFieldSetElement>(null);
  const chosenHere = useRef(false);
  const chosen = versionAskedIn(form, input);

  // The label of a choice is a stop of Tab until it is chosen, and would lose the focus then: its input takes it.
  useEffect(() => {
    if (!chosenHere.current) return;
    chosenHere.current = false;
    group.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [chosen]);

  return (
    <fieldset ref={group} className={styles.choices} aria-describedby={describedBy}>
      {/* The row has the word beside it, for who sees it. */}
      <legend className={styles.legend}>{UPGRADE_WORDS.field}</legend>
      <RadioGroup
        value={chosen}
        onChange={(version: string) => {
          chosenHere.current = true;
          choose(version);
        }}
      >
        {form.choices.map(({ version, off }) => (
          <div key={version} className={styles.choice} data-testid={UPGRADE_CHOICE} data-version={version}>
            <Radio label={version} value={version} disabled={off !== undefined} />
            {off === undefined ? null : <span className={styles.off}>{off}</span>}
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

// The dialog gives the focus to the first field that it finds as it opens, which misses a form that waits for its
// class, and a choice, whose input the host does not draw. Who went elsewhere in the dialog meanwhile stays there.
function useFirstStop(box: { readonly current: HTMLElement | null }, ready: boolean): void {
  const given = useRef(false);

  useEffect(() => {
    if (!ready || given.current || box.current === null) return;
    given.current = true;

    const dialog = box.current.closest('[role="dialog"]');
    const held = document.activeElement;
    const elsewhere =
      held instanceof HTMLElement &&
      held !== dialog &&
      dialog?.contains(held) === true &&
      held.dataset.testid !== "capi-action-cancel";

    if (!elsewhere) firstStopIn(box.current)?.focus();
  }, [ready]);
}

function firstStopIn(box: HTMLElement): HTMLElement | undefined {
  return (
    box.querySelector<HTMLElement>('input:not([type="radio"]), input:checked') ??
    [...box.querySelectorAll<HTMLElement>("label[tabindex]")].find(
      (label) => label.querySelector("input:enabled") !== null,
    )
  );
}

// The plan and the rows of the parts, for the input of now (P5, P6).
function previewOf(open: OpenUpgrade): ComponentType<ActionPreviewProps> {
  return observer(({ now }: ActionPreviewProps) => {
    const preview = upgradePreviewOf(upgradingFrom(open.now(), now), open.clusterClass(), open.input.get());

    if (preview === undefined) return null;
    return (
      <div data-testid={UPGRADE_PREVIEW}>
        <DrawerTitle size="sub-title">
          {preview.noSteps === undefined ? UPGRADE_WORDS.preview : UPGRADE_WORDS.previewWithNoSteps}
        </DrawerTitle>
        {preview.noSteps === undefined ? (
          <ol className={styles.steps}>
            {preview.steps.map(({ part, version }, index) => (
              <li key={index} data-testid={UPGRADE_STEP}>
                {part} {version}
              </li>
            ))}
          </ol>
        ) : (
          <p className={styles.noSteps} data-testid={UPGRADE_NO_STEPS}>
            {preview.noSteps}
          </p>
        )}
        <TableBox label="Parts" testId="capi-upgrade-parts">
          <Table className={styles.parts} scrollable={false}>
            <TableHead flat sticky={false}>
              <TableCell className={styles.part}>{UPGRADE_WORDS.columns.part}</TableCell>
              <TableCell className={styles.now}>{UPGRADE_WORDS.columns.now}</TableCell>
              <TableCell className={styles.machines}>{UPGRADE_WORDS.columns.machines}</TableCell>
              <TableCell className={styles.happens}>{UPGRADE_WORDS.columns.happens}</TableCell>
            </TableHead>
            {preview.rows.map((row) => (
              <TableRow key={row.key} data-testid={UPGRADE_PART}>
                <TableCell className={styles.part}>{row.part}</TableCell>
                <TableCell className={styles.now}>{row.now}</TableCell>
                <TableCell className={styles.machines}>
                  <PartMachines row={row} />
                </TableCell>
                <TableCell className={styles.happens}>{row.happens}</TableCell>
              </TableRow>
            ))}
          </Table>
        </TableBox>
        <p className={styles.notKnown}>{preview.notKnown}</p>
      </div>
    );
  });
}

// The number of the Machines of a part, with their names behind it when the view read them.
function PartMachines({ row: { count, names } }: { row: PreviewRow }) {
  if (names === undefined) return <span data-testid={UPGRADE_MACHINES}>{count}</span>;
  return (
    <div>
      <Disclosure
        words={count}
        testId={UPGRADE_MACHINES}
        lines={() => names.map((name) => <div key={name}>{name}</div>)}
      />
    </div>
  );
}
