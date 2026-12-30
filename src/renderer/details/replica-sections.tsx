/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections that the details of the kinds with replicas share (SPEC-0010, P2; SPEC-0009, P13): Replicas, Versions
// and Template, over the rows that `src/common/views/replica-sections.ts` gives as data. Each view gives what differs:
// the rows of its object, already worded, the targets of the answers to who sets the replicas, which it opens where it
// does, the test ids of its kind, and, as children, the rows of its own, which come after those shared; and the count of
// the Machines that an object controls (SPEC-0009, P10; SPEC-0010, P9; SPEC-0011, P10), `MachineCountsView`. The rows of
// a template stand alone too, `TemplateRowsView`, for details that place them in a section of another title, as the
// parts of a class of SPEC-0012 do.

import { Renderer } from "@freelensapp/extensions";
import { Fragment } from "react";
import { ownerAddressOf } from "../../common/views/owner-address";
import { contractReferenceOf } from "../../common/views/references";
import { answerTexts } from "../../common/views/replica-cells";
import { addressOf } from "../../common/views/tree-address";
import { REPLICA_WORDS } from "../../common/views/words";
import styles from "./cluster-details.module.scss";
import { Deprecated, Pending, TextButton } from "./cluster-details-v1beta2";
import { Refusal } from "./reference-sections";
import { ScaleButton } from "./scale-button";

import type { ReactElement, ReactNode } from "react";

import type { ObjectStatus } from "../../common/status/index";
import type { MachineClusterInput } from "../../common/views/context";
import type { MachineCounts } from "../../common/views/machine-counts";
import type { OwnerAddress } from "../../common/views/owner-address";
import type { ReplicasAnswer, ReplicasSetBy } from "../../common/views/replica-cells";
import type { CounterRow, TemplateRow, TopologyRow, VersionRows } from "../../common/views/replica-sections";
import type { Scaling } from "../../common/views/scaling";
import type { Opens, ViewHost } from "./cluster-details-v1beta2";
import type { DetailsKind } from "./reference-sections";

const {
  Component: { DrawerItem, DrawerTitle, WithTooltip },
} = Renderer;

// The words of a row, with the lines of their tooltip when there are any.
export function Words({
  text,
  lines,
  testId,
}: {
  text: string | React.JSX.Element;
  lines: readonly string[];
  testId?: string;
}) {
  if (lines.length === 0) return <span data-testid={testId}>{text}</span>;
  return (
    <WithTooltip tooltip={lines.map((line) => <div key={line}>{line}</div>)} expandable={false} data-testid={testId}>
      {text}
    </WithTooltip>
  );
}

// What a target of an answer opens, and its address, which the walk of the pass reads.
export interface ReplicasTarget {
  readonly open: () => void;
  readonly opens: Opens;
}

// The door to the Machines of an owner, on their page with the filter by it alone, in one place for every view that
// counts them (SPEC-0009, P10; SPEC-0010, P3, P9; SPEC-0011, P11).
export function ownedMachinesDoorOf(
  openOwnedMachines: ViewHost["openOwnedMachines"],
  owner: OwnerAddress,
): ReplicasTarget {
  return { open: () => openOwnedMachines(owner), opens: `owner:${ownerAddressOf(owner)}` };
}

// The targets that the caller opens, by what an answer names: the Cluster whose topology sets the number, and the
// controller of the object. An answer whose target the caller does not give is text.
export type ReplicasTargets = Partial<Readonly<Record<NonNullable<ReplicasAnswer["target"]>, ReplicasTarget>>>;

// Who sets the replicas, after the number of the row Desired (SPEC-0010, P7; SPEC-0009, P8): the answers, joined by a
// comma, the spinner of the host while the object that answers loads, and the bounds of an autoscaler on a line of
// their own. After the topology, out of its link, the number that it asks for while the object holds another, with why
// in the tooltip (SPEC-0018, P9).
function SetBy({ setBy, targets, testIds }: { setBy: ReplicasSetBy; targets: ReplicasTargets; testIds: string }) {
  const texts = answerTexts(setBy.answers);

  return (
    <>
      {setBy.answers.map((answer, index) => {
        const target = answer.target === undefined ? undefined : targets[answer.target];
        const { asks } = answer;
        const words =
          target === undefined ? (
            texts[index]
          ) : (
            <TextButton onOpen={target.open} opens={target.opens}>
              {texts[index]}
            </TextButton>
          );

        return (
          <Fragment key={answer.text}>
            {", "}
            <Words
              text={
                asks === undefined ? (
                  words
                ) : (
                  <>
                    {words}
                    {REPLICA_WORDS.asksFor(asks)}
                  </>
                )
              }
              lines={asks === undefined ? answer.tooltip : [...answer.tooltip, REPLICA_WORDS.asksForNote]}
              testId={`${testIds}-set-by`}
            />
          </Fragment>
        );
      })}
      {setBy.pending ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
      {setBy.bounds === undefined ? null : (
        <div>
          <Words text={setBy.bounds.text} lines={[setBy.bounds.tooltip]} testId={`${testIds}-autoscaler-bounds`} />
        </div>
      )}
    </>
  );
}

// The row Topology of the section Place of a kind that a topology may own, which every view shows: after the Cluster, or,
// in the tree, after the rows of the place of the node (SPEC-0010, P1, P2; SPEC-0011, P5; SPEC-0009, P7).
export function TopologyItem({ topology, testIds }: { topology: TopologyRow; testIds: string }): ReactElement {
  return (
    <DrawerItem name="Topology" data-testid={`${testIds}-place-topology`}>
      <Words text={topology.text} lines={topology.tooltip === undefined ? [] : [topology.tooltip]} />
    </DrawerItem>
  );
}

// Replicas: a row for each counter, with the word of what it counts and, in its tooltip, what the project counts in it
// for this object, the spinner of the host in the place of both while the read that gives them is pending (SPEC-0010,
// P4); who sets the replicas after the first, Desired, and at its end, for a kind that has it, the button that scales the
// object (SPEC-0018, P2).
export function ReplicasSectionView({
  counters,
  setBy,
  targets,
  scale,
  testIds,
  children,
}: {
  counters: readonly CounterRow[];
  setBy: ReplicasSetBy;
  targets: ReplicasTargets;
  scale?: Scaling;
  testIds: string;
  children?: ReactNode;
}) {
  return (
    <div data-testid={`${testIds}-section-replicas`}>
      <DrawerTitle>Replicas</DrawerTitle>
      {counters.map(({ label, text, pending, tooltip }, index) => {
        const testId = `${testIds}-counter-${label.toLowerCase().replaceAll(" ", "-")}`;

        return (
          <DrawerItem key={label} name={label} data-testid={testId}>
            <Words text={text} lines={tooltip} testId={`${testId}-value`} />
            {pending ? (
              <>
                {" "}
                <Pending />
              </>
            ) : null}
            {index === 0 ? <SetBy setBy={setBy} targets={targets} testIds={testIds} /> : null}
            {index === 0 && scale !== undefined ? <ScaleButton scaling={scale} /> : null}
          </DrawerItem>
        );
      })}
      {children}
    </div>
  );
}

// What the tree computed for the control plane that a Cluster names, by the node of its reference: while it moves, new
// Machines can wait for it (SPEC-0018, "What the confirmation says"). The page and the panel read no control plane.
export function controlPlaneStatusOf(
  cluster: MachineClusterInput,
  statusOf: (node: string) => { readonly status: ObjectStatus } | undefined,
): ObjectStatus | undefined {
  if (typeof cluster === "string") return undefined;

  const reference = contractReferenceOf(cluster.object.spec?.controlPlaneRef);

  if (reference === undefined) return undefined;
  return statusOf(addressOf(reference.apiGroup, reference.kind, reference.name))?.status;
}

// Versions: the one wanted, and each reported with its count, in the order of the status (SPEC-0010, P5); N/A with why
// for a value that is not written.
export function VersionsSectionView({
  versions,
  testIds,
  children,
}: {
  versions: VersionRows;
  testIds: string;
  children?: ReactNode;
}) {
  const { wanted, reported, noneWhy } = versions;

  return (
    <div data-testid={`${testIds}-section-versions`}>
      <DrawerTitle>Versions</DrawerTitle>
      <DrawerItem name="Wanted" data-testid={`${testIds}-version-wanted`}>
        <Words text={wanted.text} lines={wanted.tooltip === undefined ? [] : [wanted.tooltip]} />
      </DrawerItem>
      <DrawerItem name="Reported" data-testid={`${testIds}-version-reported`}>
        {reported.length === 0 ? (
          <Words text="N/A" lines={noneWhy === undefined ? [] : [noneWhy]} />
        ) : (
          reported.map(({ text, pending, deprecated }) => (
            <div key={text}>
              {text}
              {deprecated === true ? <Deprecated /> : null}
              {pending ? (
                <>
                  {" "}
                  <Pending />
                </>
              ) : null}
            </div>
          ))
        )}
      </DrawerItem>
      {children}
    </div>
  );
}

// The Machines that an object controls, counted by their health (SPEC-0009, P10; SPEC-0010, P9; SPEC-0011, P10): a
// button that opens them on the page of the Machines, where the caller gives that door, else text; the spinner of the
// host in the place of the counts while one of them waits for an input of the model; or why they are not read, with the
// answer of the cluster and the permission. What the view of the kind says of a count goes after it, its `children`, and
// what it says of an object with no Machine is its own, `none`.
export function MachineCountsView({
  machines,
  kind,
  name,
  door,
  tooltip,
  none,
  of,
  children,
}: {
  machines: MachineCounts;
  // The object that controls them, for the label of the button.
  kind: string;
  name: string;
  door: ReplicasTarget | undefined;
  tooltip: readonly string[];
  none: ReactNode;
  of: DetailsKind;
  children?: ReactNode;
}): ReactElement {
  switch (machines.state) {
    case "pending":
      return <Pending />;
    case "counted": {
      const number = `${machines.total} ${machines.total === 1 ? "Machine" : "Machines"}`;
      const words = machines.counts ?? number;

      return (
        <>
          <Words
            text={
              door === undefined ? (
                words
              ) : (
                <TextButton
                  onOpen={door.open}
                  opens={door.opens}
                  testId={`${of.testIds}-open-machines`}
                  label={`Open the ${number} of ${kind} ${name}`}
                >
                  {words}
                </TextButton>
              )
            }
            lines={tooltip}
            testId={`${of.testIds}-machine-counts`}
          />
          {machines.counts === undefined ? (
            <>
              {" "}
              <Pending />
            </>
          ) : null}
          {children}
        </>
      );
    }
    case "none":
      return <>{none}</>;
    case "not-read":
      return (
        <>
          <span data-testid={`${of.testIds}-machines-unread`}>{machines.why}</span>
          <Refusal messages={machines.messages} permission={machines.permission} of={of} />
        </>
      );
  }
}

// The rows of the template of the Machines (SPEC-0010, P2), each value on a line of its own, the whole of one that the
// line cuts in its tooltip, and what the row says after its values; with no title, and with the test ids that the
// caller gives, one for each template of a view that shows many.
export function TemplateRowsView({ rows, testIds }: { rows: readonly TemplateRow[]; testIds: string }) {
  return (
    <>
      {rows.map(({ id, label, values, note }) => (
        <DrawerItem key={id} name={label} data-testid={`${testIds}-template-${id}`}>
          {values.map(({ text, whole }, index) => (
            <div key={`${index}-${text}`} className={styles.annotation}>
              <Words text={text} lines={whole === undefined ? [] : [whole]} />
            </div>
          ))}
          {note === undefined ? null : <p className={styles.remark}>{note}</p>}
        </DrawerItem>
      ))}
    </>
  );
}

// Template: those rows in a section of their own, and after them the rows of the object's own spec.
export function TemplateSectionView({
  rows,
  testIds,
  children,
}: {
  rows: readonly TemplateRow[];
  testIds: string;
  children?: ReactNode;
}) {
  return (
    <div data-testid={`${testIds}-section-template`}>
      <DrawerTitle>Template</DrawerTitle>
      <TemplateRowsView rows={rows} testIds={testIds} />
      {children}
    </div>
  );
}
