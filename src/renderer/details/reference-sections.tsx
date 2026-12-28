/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a Machine (SPEC-0008), those of a MachinePool (SPEC-0010, "The details") and those of a
// MachineDeployment (SPEC-0009, "The details") draw alike, in one place: the metadata of the host, which the shell of
// the kinds with no whole details takes too; the Cluster of the section Place; the object of a reference; the sections
// Bootstrap and Infrastructure of a Machine and of a MachinePool, over the functions of
// `src/common/views/reference-sections.ts`, with the object of each reference, what the cluster answered where the view
// did not read it, and the flags of `status.initialization`; the copy control and the disclosure button of a row; an age, and a
// failure that a deprecated condition reports with its age; the
// box of a nested table, which the tables of a ClusterClass stand in too; and the clock of a view of one object, with
// the instant at which it keeps what it showed of an object that is not there any more.
//
// The targets of the links are given by the caller (SPEC-0008, P1): a KubeadmConfig opens its node in the tree of the
// Cluster of the object from every view, never the details of the host (decided by the maintainer on 2026-12-08), and
// any other object the details of the host, or, in the tree, its node. The caller gives the test ids too, each kind
// its own, and the words that name its kind.

import { Common, Renderer } from "@freelensapp/extensions";
import { createContext, useEffect, useId, useState } from "react";
import { annotationsOf } from "../../common/views/annotations";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { FAILURE_REPORTED, MACHINE_DETAIL_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { Duration, Instant } from "../components/marks";
import styles from "./cluster-details.module.scss";
import { AnnotationsRow, HostMeta, ManagedFieldsRow, Pending, TextButton } from "./cluster-details-v1beta2";

import type { ReactElement, ReactNode } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { Time } from "../../common/views/cluster-cells";
import type { DeprecatedFailure } from "../../common/views/deprecated-failure";
import type {
  ClusterPlace,
  NodeReferenceView,
  ObjectReference,
  ObjectReferenceView,
  ReferenceSection,
} from "../../common/views/reference-sections";
import type { Opens } from "./cluster-details-v1beta2";

const {
  Component: { DrawerItem, DrawerTitle, MaybeLink, NamespaceSelectBadge, WithTooltip },
  Navigation,
} = Renderer;

type HostObject = Renderer.K8sApi.KubeObject;

export type OwnerReference = ReturnType<HostObject["getOwnerRefs"]>[number];

// The kind whose details draw these parts: what the test ids of its details begin with, and what a flag says of an
// object that has no status yet.
export interface DetailsKind {
  readonly testIds: string;
  readonly noStatus: string;
}

// What a button of the details opens, and what it says that it opens, for the walk of the pass (SPEC-0007, P10).
interface Door {
  readonly open: () => void;
  readonly opens: Opens;
}

// A button of the details over a door.
export function DoorButton({ door, children }: { door: Door; children: ReactNode }): ReactElement {
  return (
    <TextButton onOpen={door.open} opens={door.opens}>
      {children}
    </TextButton>
  );
}

export interface ClusterValueProps {
  readonly cluster: ClusterPlace;
  // The cell of the Cluster column of the list.
  readonly cell: { readonly text: string; readonly tooltip?: string | undefined };
  readonly door: Door;
  readonly of: DetailsKind;
}

// The Cluster of an object in the row of its section Place, a button when the view read it, else text with why, in the
// words of the Cluster column of its list, for every kind (SPEC-0004, P18; SPEC-0005, P12).
export function ClusterValue({ cluster, cell, door, of }: ClusterValueProps): ReactElement {
  if (typeof cluster.read === "object") return <DoorButton door={door}>{cluster.name}</DoorButton>;
  if (cluster.read === "pending") {
    return (
      <>
        {`${cell.text} `}
        <Pending />
      </>
    );
  }
  // Text, with why: "Not read." and the reason, or the reason alone for a Cluster that its namespace, which was read,
  // does not hold (DESIGN.md, "Words"; SPEC-0005, P12).
  return (
    <>
      {cell.text}
      <p className={styles.remark} data-testid={`${of.testIds}-place-cluster-unread`}>
        {cluster.read === "not-found" ? (cell.tooltip ?? "") : `Not read. ${cell.tooltip ?? ""}`}
      </p>
      <Refusal messages={cluster.messages} permission={cluster.permission} of={of} />
    </>
  );
}

// The name of an owner in the metadata of the host, for `MetadataView`, for the kinds whose Cluster owns them: the
// Cluster of the object, a link to its details when the view read it, and any other as text (SPEC-0004, P6, P32).
export function clusterOwnerNameOf(cluster: ClusterPlace, door: Door): (owner: OwnerReference) => ReactNode {
  return ({ apiVersion, kind, name }) =>
    typeof cluster.read === "object" &&
    kind === "Cluster" &&
    name === cluster.name &&
    apiVersion.startsWith("cluster.x-k8s.io/") ? (
      <DoorButton door={door}>{name}</DoorButton>
    ) : (
      name
    );
}

export function capitalized(words: string): string {
  return words === "" ? words : `${words[0].toUpperCase()}${words.slice(1)}`;
}

// The metadata of the host, with the namespace as its badge, the owners each where the host puts it (SPEC-0004, P32),
// the annotations in a row of their own, after the labels (SPEC-0005, P20), and the managed fields last, with no field
// of an object that holds a kubeadm configuration (SPEC-0011, P4). The caller draws the name of an owner that its view
// read, a link to its details (SPEC-0004, P6); every other is text.
export function MetadataView({
  object,
  ownerName,
}: {
  object: HostObject;
  ownerName?: (owner: OwnerReference) => ReactNode;
}) {
  const owners = object.getOwnerRefs();
  const namespace = object.getNs();

  return (
    <div data-testid="capi-details-section-metadata">
      <HostMeta object={object} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta object={object} shown={["labels"]} />
      <AnnotationsRow annotations={annotationsOf(object as unknown as KubeObjectData)} />
      <HostMeta object={object} shown={["finalizers"]} />
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((owner, index) => (
            <p key={`${index}-${owner.kind}/${owner.name}`}>
              {`${owner.kind} `}
              {ownerName?.(owner) ?? owner.name}
            </p>
          ))}
        </DrawerItem>
      )}
      <ManagedFieldsRow object={object} />
    </div>
  );
}

// The place of an object that names no Cluster, for the view of one object, which opens nothing of a Cluster from it.
export const NO_CLUSTER: ClusterPlace = {
  namespace: "",
  name: "",
  read: "not-found",
  messages: [],
  permission: undefined,
};

// How long ago something was, with the instant in its tooltip (DESIGN.md, "Time and duration").
export function Age({ since, testId }: { since: Time; testId?: string }): ReactElement {
  return (
    <WithTooltip tooltip={<Instant since={since} />} expandable={false} data-testid={testId}>
      <Duration since={since} />
    </WithTooltip>
  );
}

// The words of a failure that a deprecated condition reports, and how long ago it was reported, when that is known
// (SPEC-0014, P6, P11).
export function ReportedFailure({ failure }: { failure: Pick<DeprecatedFailure, "words" | "since"> }): ReactElement {
  const { words, since } = failure;

  return (
    <>
      <div>{words}</div>
      {since === undefined ? null : (
        <div>
          {`${FAILURE_REPORTED} `}
          <Age since={since} />
        </div>
      )}
    </>
  );
}

// The time of a view

// The instant at which a view computed what it keeps of an object that is not there any more: the words that follow
// the clock, the time left of the certificates of a Machine and for how long a deletion and its stage in progress
// last, are said at that instant, as the tones and the states beside them were computed (SPEC-0008, "The states that
// are not the happy one"). Undefined for an object that is there, whose words follow the time.
export const KeptAt = createContext<number | undefined>(undefined);

// The instant of a time that the project wrote, when it is a time of the calendar.
export function instantOf(time: Time | undefined): number | undefined {
  if (time === undefined || time.state !== "written") return undefined;

  const instant = Date.parse(time.text);

  return Number.isNaN(instant) ? undefined : instant;
}

// A duration in the compact form of the host, as the thresholds of the details are written.
export function duration(milliseconds: number): string {
  return Common.Util.formatDuration(Math.max(0, milliseconds));
}

// The clock of a view of one object: it renders again at the earliest time at which what it shows changes, and on a
// tick, every half minute, for the words that follow the time, such as the time left of the certificates of a Machine
// (SPEC-0008, P5). A component with timers of its own, never a memo keyed on the time of a render. A view that keeps
// what it showed of an object that is not there any more runs none: what it shows changes no more.
const TICK = 30_000;

// The longest wait that the timer of a time to come takes, a day: a timer of the browser takes no wait beyond
// 2^31 - 1 ms, and fires at once for one.
const LONGEST_WAIT = 86_400_000;

export function useClock(next: number | undefined, running = true): void {
  const [, setTick] = useState(0);
  // Whether the time to come is within a day: a later one waits for the tick, which renders the view again until it
  // finds that time near, and the timer is set then, for that instant.
  const near = running && next !== undefined && next - Date.now() <= LONGEST_WAIT;

  useEffect(() => {
    if (!running) return undefined;

    const timer = setInterval(() => setTick((tick) => tick + 1), TICK);

    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (next === undefined || !near) return undefined;

    const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next, near]);
}

// The controls of a row

// For how long the copy control says "copied".
const COPIED_SHOWN = 3_000;

// Selects the text of an element, for a copy control beside it where the frame has no clipboard.
export function selectContent(element: HTMLElement | null): void {
  const selection = window.getSelection();

  if (element === null || selection === null) return;

  const range = document.createRange();

  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
}

// The copy control of a text, such as the provider ID of a Machine, a button with its label (ROADMAP.md, "Out of
// scope"; SPEC-0008, "Keyboard and focus"): it writes the text to the clipboard, and where the frame has no clipboard,
// or refuses it, selects the text beside it, so that the keys of the system copy it. It never throws: the section
// stays.
export function CopyButton({
  text,
  label,
  select,
  testId,
}: {
  text: string;
  label: string;
  select: () => void;
  testId: string;
}) {
  const [copied, setCopied] = useState(false);

  // "copied" is said of the press alone: the control offers the copy again after a few seconds.
  useEffect(() => {
    if (!copied) return undefined;

    const timer = setTimeout(() => setCopied(false), COPIED_SHOWN);

    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    try {
      const clipboard = (navigator as { clipboard?: { writeText?: (value: string) => Promise<void> } }).clipboard;

      if (typeof clipboard?.writeText !== "function") {
        select();
        return;
      }
      clipboard.writeText(text).then(
        () => setCopied(true),
        () => select(),
      );
    } catch {
      select();
    }
  };

  return (
    <button
      type="button"
      className={`${styles.textButton} ${styles.label}`}
      data-testid={testId}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        copy();
      }}
    >
      {copied ? "copied" : "copy"}
    </button>
  );
}

// The lines of a row that are closed at first, behind a disclosure button with its state (SPEC-0008, "The details", 4,
// "Keyboard and focus"): a native button, so that Enter and Space press it. The lines, in an element of the test id of
// the button and `-lines`, are drawn while it is open alone.
export function Disclosure({ words, testId, lines }: { words: string; testId: string; lines: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <>
      <button
        type="button"
        className={styles.textButton}
        data-testid={testId}
        aria-expanded={open}
        aria-controls={id}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((shown) => !shown);
        }}
      >
        {words}
      </button>
      <div id={id} hidden={!open} data-testid={`${testId}-lines`}>
        {open ? lines() : null}
      </div>
    </>
  );
}

// The box of a nested table, which scrolls sideways alone when it is narrower than the floor of its table: Tab reaches
// it, by the name of the table, and the arrow keys scroll it (SPEC-0012, P16; SPEC-0009, P9).
export function TableBox({
  label,
  testIds,
  children,
}: {
  label: string;
  testIds: string;
  children: ReactElement;
}): ReactElement {
  return (
    <section className={styles.tableBox} aria-label={label} tabIndex={0} data-testid={`${testIds}-table-box`}>
      {children}
    </section>
  );
}

// Bootstrap and Infrastructure (SPEC-0008, "The details", 8; P8; SPEC-0010, "The details", 8 and 9; P11, P15)

// The permission that a read takes, for `Refusal` and for a row that says it in its tooltip.
export function permissionSentence(permission: string): string {
  return `Reading it takes ${permission}, in that namespace or over the whole cluster.`;
}

// What the cluster answered to the read that a row of the details rests on, the Cluster or the owner of the section
// Place, the bootstrap object or the object of the infrastructure: the message of each answer as written, and the
// permission that the read takes when an answer was a refusal (SPEC-0008, "The states that are not the happy one";
// SPEC-0004, P25).
export function Refusal({
  messages,
  permission,
  of,
}: {
  messages: readonly string[];
  permission: string | undefined;
  of: DetailsKind;
}) {
  return (
    <>
      {messages.map((message, index) => (
        <p key={`message-${index}`} className={styles.message}>
          {message}
        </p>
      ))}
      {permission === undefined ? null : (
        <p data-testid={`${of.testIds}-permission`}>{permissionSentence(permission)}</p>
      )}
    </>
  );
}

// A KubeadmConfig that an object names, or a KubeadmConfigTemplate (SPEC-0009, P11, P12): a button that opens its node
// in the tree of the Cluster of the object, from every view, never the details of the host, with no read of it (decided
// by the maintainer on 2026-12-08; DESIGN.md, "Navigation"). Decided while implementing, under the delegation for M2:
// text with why while the Cluster is not known, in the words of the Cluster of the section Place, with the spinner
// while the Clusters load.
function NodeReferenceValue({
  reference,
  openNode,
  testId,
  of,
}: {
  reference: NodeReferenceView;
  openNode: (node: string) => void;
  testId: string;
  of: DetailsKind;
}) {
  const { kind, name, group, node, cluster } = reference;

  if (cluster.state === "known") {
    return (
      <span data-testid={testId}>
        {`${kind} `}
        <TextButton onOpen={() => openNode(node)} opens={`node:${node}`}>
          {name}
        </TextButton>
      </span>
    );
  }
  return (
    <>
      <WithTooltip tooltip={group} expandable={false} data-testid={testId}>
        {`${kind} ${name}`}
      </WithTooltip>
      {cluster.state === "pending" ? (
        <>
          {" "}
          <Pending />
        </>
      ) : (
        <>
          <p className={styles.remark} data-testid={`${testId}-unread`}>
            {cluster.why}
          </p>
          <Refusal messages={cluster.messages} permission={cluster.permission} of={of} />
        </>
      )}
    </>
  );
}

// The object of a reference: in the tree, a button that opens its node, when the tree holds it; a link to the details
// of the host, at the version of its contract, when the view read it; and otherwise its kind and its name as text, with
// its group in its tooltip and why it opens nothing under it (SPEC-0004, P18; SPEC-0005, P5, P12). A KubeadmConfig
// opens its node in the tree from every view (`NodeReferenceValue`).
function ObjectReferenceValue({
  reference,
  node,
  openNode,
  testId,
  of,
}: {
  reference: ObjectReferenceView;
  node: string | undefined;
  openNode: ((node: string) => void) | undefined;
  testId: string;
  of: DetailsKind;
}) {
  const { kind, name, group, read } = reference;

  if (node !== undefined && openNode !== undefined) {
    return (
      <span data-testid={testId}>
        {`${kind} `}
        <TextButton onOpen={() => openNode(node)} opens={`node:${node}`}>
          {name}
        </TextButton>
      </span>
    );
  }
  if (reference.selfLink !== undefined) {
    return (
      <span data-testid={testId}>
        {`${kind} `}
        <MaybeLink to={Navigation.getDetailsUrl(reference.selfLink)} onClick={(event) => event.stopPropagation()}>
          {name}
        </MaybeLink>
      </span>
    );
  }

  const why =
    read.state !== "unread"
      ? undefined
      : read.reason === "not-found"
        ? UNREAD_WORDS[read.reason]
        : `Not read. ${UNREAD_WORDS[read.reason]}`;

  return (
    <>
      <WithTooltip tooltip={group} expandable={false} data-testid={testId}>
        {`${kind} ${name}`}
      </WithTooltip>
      {read.state === "pending" ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
      {why === undefined ? null : (
        <p className={styles.remark} data-testid={`${testId}-unread`}>
          {why}
        </p>
      )}
      {read.state === "unread" ? (
        <Refusal messages={read.failures.map((failure) => failure.message)} permission={reference.permission} of={of} />
      ) : null}
    </>
  );
}

// The link to the details of the host of the object that the details show, for one of a provider, where its own spec shows
// (SPEC-0001, A6): in the tree and on the page of the control planes. Its click stops at the link.
export function HostDetailsLink({ text, selfLink }: { text: string; selfLink: string }): ReactElement {
  return (
    <MaybeLink to={Navigation.getDetailsUrl(selfLink)} onClick={(event) => event.stopPropagation()}>
      <Breakable text={text} />
    </MaybeLink>
  );
}

// A flag of `status.initialization` (SPEC-0004, P27; DESIGN.md, "Words"): Yes, No or Unknown, with why in its tooltip
// where the section gives one, as for an object whose bootstrap data the user gave (SPEC-0008, fact 5).
function FlagRow({ flag, testId, of }: { flag: ReferenceSection["flag"]; testId: string; of: DetailsKind }) {
  const { answer } = flag;
  const why = answer.answer === "Unknown" ? of.noStatus : flag.tooltip;
  const word = <span data-testid="capi-details-answer">{answer.answer}</span>;

  return (
    <DrawerItem name={flag.label} data-testid={testId}>
      {why === undefined ? (
        word
      ) : (
        <WithTooltip tooltip={why} expandable={false}>
          {word}
        </WithTooltip>
      )}
    </DrawerItem>
  );
}

// The object of a reference, in the form that the view gives it: an object that every view opens at its node in the tree,
// or any other, with its test id.
export interface ReferenceValueProps {
  readonly reference: ObjectReference;
  // The node of the object in the tree, where the caller is the tree and holds one.
  readonly node: string | undefined;
  readonly links: ReferenceLinks;
  readonly testId: string;
  readonly of: DetailsKind;
}

export function ReferenceValue({ reference, node, links, testId, of }: ReferenceValueProps): ReactElement {
  return reference.form === "node" ? (
    <NodeReferenceValue reference={reference} openNode={links.openNode} testId={testId} of={of} />
  ) : (
    <ObjectReferenceValue reference={reference} node={node} openNode={links.nodes?.open} testId={testId} of={of} />
  );
}

// What the buttons of a reference open, which the caller gives: a node of the tree of the Cluster of the object, for a
// KubeadmConfig, from every view; and in the tree alone the node of any object that it holds.
export interface ReferenceLinks {
  readonly openNode: (node: string) => void;
  readonly nodes?: { readonly open: (node: string) => void };
}

export interface ReferenceSectionProps {
  readonly title: string;
  readonly id: "bootstrap" | "infrastructure";
  readonly section: ReferenceSection;
  // The node of the object in the tree, where the caller is the tree and holds one.
  readonly node: string | undefined;
  readonly links: ReferenceLinks;
  readonly of: DetailsKind;
  // The rows that the caller adds after the object of the reference, or after what stands in its place: the mark of the
  // object and its issues (SPEC-0010, P15).
  readonly after?: ReactNode;
}

// One section, in this order: the object of the reference, or what the section says in its place for an object that
// names none; the rows that the caller adds; the name of the data Secret; and the flag of `status.initialization`.
export function ReferenceSectionView({ title, id, section, node, links, of, after }: ReferenceSectionProps) {
  const { reference, noReference } = section;
  const testId = `${of.testIds}-${id}-reference`;

  return (
    <div data-testid={`${of.testIds}-section-${id}`}>
      <DrawerTitle>{title}</DrawerTitle>
      {reference === undefined && noReference === undefined ? null : (
        <DrawerItem name="Object">
          {reference === undefined ? (
            <span data-testid={testId}>{noReference}</span>
          ) : (
            <ReferenceValue reference={reference} node={node} links={links} testId={testId} of={of} />
          )}
        </DrawerItem>
      )}
      {after}
      {section.dataSecretName === undefined ? null : (
        // The name of the data Secret, text: the view never reads it (SPEC-0001, A3).
        <DrawerItem name={capitalized(MACHINE_DETAIL_WORDS.dataSecret)} data-testid={`${of.testIds}-data-secret`}>
          {`${section.dataSecretName}, ${MACHINE_DETAIL_WORDS.dataSecretNote}`}
        </DrawerItem>
      )}
      <FlagRow flag={section.flag} testId={`${of.testIds}-${id}-flag`} of={of} />
    </div>
  );
}
