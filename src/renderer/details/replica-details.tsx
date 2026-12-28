/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a MachineDeployment and of a MachineSet share (SPEC-0009, "The details", P7), as `replica-list.tsx`
// holds what their lists share: the parts of their sections, and the view of one object, with its states, its clock, its
// reads and the object that is not there any more. A kind gives the view one object, `ReplicaViewSpec`, a constant of its
// module: a component made inside a render would be another one at each render, and would mount again.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { readFailuresOf } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { controlledMachinesOf, machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { readOnceAt } from "../../common/views/read-state";
import { templateRows } from "../../common/views/replica-sections";
import { MACHINE_DEPLOYMENT_DETAIL_WORDS, MACHINE_DETAIL_WORDS } from "../../common/views/words";
import { ClusterNamespaceRead } from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { Section, ViewState } from "./cluster-details-v1beta2";
import { ObjectEvents } from "./events-section";
import { duration, MetadataView, ReferenceValue, useClock } from "./reference-sections";
import { MachineCountsView, ownedMachinesDoorOf, TemplateSectionView, Words } from "./replica-sections";

import type { ComponentType, ReactElement, ReactNode } from "react";

import type { KubeObjectData, MachineSetObject, ObjectStatus } from "../../common/status/index";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { MachineCounts } from "../../common/views/machine-counts";
import type { ClusterPlace, ObjectReference } from "../../common/views/reference-sections";
import type { ReplicaTemplate } from "../../common/views/replica-details";
import type { ViewKinds } from "../reads/cluster-namespace-read";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind, OwnerReference } from "./reference-sections";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary },
} = Renderer;

// The rows that the two kinds share have the words of the first (`words.ts`).
const WORDS = MACHINE_DEPLOYMENT_DETAIL_WORDS;

// The targets of the links that the sections of the two kinds have alike, which the caller gives (P7, P11).
export interface ReplicaLinks {
  // The Cluster of the object: its details on the page of the Clusters, or the root of the tree.
  readonly cluster: (namespace: string, name: string) => ReplicasTarget;
  // Opens a node of the tree of the Cluster of the object, its KubeadmConfigTemplate (P12).
  readonly openNode: (node: string) => void;
  // What the names in a message open.
  readonly messages: MessageLinks;
  // The page of the Machines with the filter by the object of the details, or by a MachineSet of its table, in its
  // namespace (P10); undefined in the tree, where a count is words (P7).
  readonly machines?: (kind: "MachineDeployment" | "MachineSet", name: string) => ReplicasTarget;
  // In the tree alone: the nodes of the two templates, where the tree holds them, and what opens a node.
  readonly nodes?: {
    readonly bootstrap: string | undefined;
    readonly infrastructure: string | undefined;
    readonly open: (node: string) => void;
  };
}

// The selector of the object as written, hidden while unset (fact 2).
export function SelectorItem({
  selector,
  testIds,
}: {
  selector: string | undefined;
  testIds: string;
}): ReactElement | null {
  if (selector === undefined) return null;
  return (
    <DrawerItem name={WORDS.selector} data-testid={`${testIds}-place-selector`}>
      {selector}
    </DrawerItem>
  );
}

// Machines ("The details", 6; P10): the Machines counted by their health, that there are none, or that they were not
// read, with whose Machines they are, `counted`, in the tooltip. The count is a button that opens them on the page of the
// Machines where the caller gives that door, `links.machines`, and words where it gives none, as in the tree (P7).
export function MachinesSectionView({
  machines,
  kind,
  name,
  links,
  counted,
  of,
}: {
  machines: MachineCounts;
  kind: "MachineDeployment" | "MachineSet";
  name: string;
  links: Pick<ReplicaLinks, "machines">;
  counted: string;
  of: DetailsKind;
}): ReactElement {
  return (
    <div data-testid={`${of.testIds}-section-machines`}>
      <DrawerTitle>Machines</DrawerTitle>
      <DrawerItem name="Count" data-testid={`${of.testIds}-machine-count`}>
        <MachineCountsView
          machines={machines}
          kind={kind}
          name={name}
          door={links.machines?.(kind, name)}
          tooltip={[counted]}
          none={<Words text={WORDS.noMachines} lines={[counted]} testId={`${of.testIds}-no-machines`} />}
          of={of}
        />
      </DrawerItem>
    </div>
  );
}

function TemplateReference({
  title,
  id,
  reference,
  links,
  of,
}: {
  title: string;
  id: "bootstrap" | "infrastructure";
  reference: ObjectReference | undefined;
  links: ReplicaLinks;
  of: DetailsKind;
}) {
  if (reference === undefined) return null;
  return (
    <DrawerItem name={title}>
      <ReferenceValue
        reference={reference}
        node={links.nodes?.[id]}
        links={links}
        testId={`${of.testIds}-${id}-reference`}
        of={of}
      />
    </DrawerItem>
  );
}

// Template ("The details", 7; P11, P12): the rows of the template of the module of SPEC-0010, P2, and after them those of
// the object's own spec, the two references, or the data Secret in the place of the first, and under them what a change
// does, `children`, which each kind says its own way (fact 5).
export function ReplicaTemplateView({
  template,
  kind,
  links,
  of,
  children,
}: {
  template: ReplicaTemplate;
  kind: "MachineDeployment" | "MachineSet";
  links: ReplicaLinks;
  of: DetailsKind;
  children: ReactNode;
}): ReactElement {
  const { fields, machineNames, deletionOrder, bootstrap, dataSecretName, infrastructure } = template;

  return (
    <TemplateSectionView rows={templateRows(kind, fields, duration)} testIds={of.testIds}>
      {machineNames === undefined ? null : (
        <DrawerItem name={WORDS.machineNames} data-testid={`${of.testIds}-machine-names`}>
          <span className={styles.annotation}>{machineNames}</span>
        </DrawerItem>
      )}
      {deletionOrder === undefined ? null : (
        <DrawerItem name={WORDS.deletionOrder} data-testid={`${of.testIds}-deletion-order`}>
          {deletionOrder}
        </DrawerItem>
      )}
      <TemplateReference title="Bootstrap" id="bootstrap" reference={bootstrap} links={links} of={of} />
      {dataSecretName === undefined ? null : (
        // The name of the data Secret, text: the view never reads it (SPEC-0001, A3).
        <DrawerItem name="Bootstrap" data-testid={`${of.testIds}-data-secret`}>
          {`${MACHINE_DETAIL_WORDS.dataSecret} ${dataSecretName}, ${MACHINE_DETAIL_WORDS.dataSecretNote}`}
        </DrawerItem>
      )}
      <TemplateReference title="Infrastructure" id="infrastructure" reference={infrastructure} links={links} of={of} />
      {children}
    </TemplateSectionView>
  );
}

// Remediation ("The details", 8): the bound, `inFlight`, with who remediates under it, or that line alone where there is
// no bound to say.
export function RemediationSectionView({
  inFlight,
  who,
  testIds,
}: {
  inFlight: ReactNode | undefined;
  who: string | undefined;
  testIds: string;
}): ReactElement {
  const remark =
    who === undefined ? null : (
      <p className={styles.remark} data-testid={`${testIds}-remediation-who`}>
        {who}
      </p>
    );

  return (
    <div data-testid={`${testIds}-section-remediation`}>
      <DrawerTitle>Remediation</DrawerTitle>
      {inFlight === undefined ? (
        remark
      ) : (
        <DrawerItem name="In flight" data-testid={`${testIds}-remediation`}>
          {inFlight}
          {remark}
        </DrawerItem>
      )}
    </div>
  );
}

// The reads that a view of one object of the two kinds takes: those of every source, with the objects of the kinds of a
// provider that their templates name, by `group/kind` (P13).
export interface ReplicaSource extends ClusterSource {
  providerObjects(): ReadonlyMap<string, ProviderKindObjects>;
}

// What a view showed of its object, kept for one that is not there any more.
export interface ReplicaShown<Row, Details> {
  readonly row: Row;
  readonly details: Details;
}

// Which object a view shows, where, and with what opens.
export interface ReplicaObjectProps {
  readonly namespace: string;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host, which the details of the extension show and the panel leaves to the host (SPEC-0004,
  // P16, P32); and with them the events of the object, for the same reason (SPEC-0017, P7).
  readonly metadata: boolean;
}

export interface ReplicaViewProps<Source extends ReplicaSource> extends ReplicaObjectProps {
  readonly source: Source;
}

// The same from the reads of the page, when the caller has them.
export interface SourcedReplicaViewProps<Source extends ReplicaSource> extends ReplicaObjectProps {
  readonly page?: Source;
}

// The results of the model for the Machines that a MachineSet controls, which its counts rest on, for the time at which
// one of them says something else; none while they are not read.
export function* machineResultsOf(
  index: ContextIndex,
  set: MachineSetObject,
  namespace: string,
  now: number,
  memo: StatusMemo,
): Iterable<Pick<ObjectStatus, "changesAt"> | undefined> {
  const machines = controlledMachinesOf(index, set, "cluster.x-k8s.io", namespace);

  if (typeof machines === "string") return;
  for (const machine of machines) yield machineRowOf(index, machine, now, memo).status;
}

// What a view of one object says of its kind. `Row` and `Details` are the row of the object, with what the status model
// computed for it, and the data of its sections.
export interface ReplicaViewSpec<Data extends KubeObjectData, Source extends ReplicaSource, Row, Details, Links> {
  // The kind, its plural and the permission of a read of it, for the states of the view.
  readonly view: { readonly kind: string; readonly plural: string; readonly permission: string };
  readonly testIds: string;
  // The kinds that the stores of its own read (P13), and those stores as a source of the kind.
  readonly viewKinds: ViewKinds;
  readonly sourceOf: (read: ClusterNamespaceRead) => Source;
  // Whether the reads that a page published are those of the list of the kind.
  readonly isSource: (source: ClusterSource) => source is Source;
  readonly objectsOf: (source: Source) => KindObjects<Data>;
  readonly shownOf: (
    object: Data,
    input: {
      readonly index: ContextIndex;
      readonly now: number;
      readonly memo: StatusMemo;
      readonly kinds: ReadonlyMap<string, ProviderKindObjects>;
    },
  ) => ReplicaShown<Row, Details>;
  // The object and its Cluster, of what the view shows; a kind whose objects are of no Cluster gives none, and has no
  // node of a tree to open (SPEC-0013, P10).
  readonly objectOf: (shown: ReplicaShown<Row, Details>) => Data;
  readonly clusterOf?: (shown: ReplicaShown<Row, Details>) => ClusterPlace;
  // What stands first in the details, before the metadata, for a kind that has it (SPEC-0013, P10, 6).
  readonly firstOf?: (shown: ReplicaShown<Row, Details>) => ReactElement | null;
  // The results of the model that the view shows, for the time at which one of them says something else.
  readonly resultsOf: (
    index: ContextIndex,
    shown: ReplicaShown<Row, Details>,
    now: number,
    memo: StatusMemo,
  ) => Iterable<Pick<ObjectStatus, "changesAt"> | undefined>;
  // The links of the kind, with those that the two kinds have alike already made.
  readonly linksOf: (links: Omit<ReplicaLinks, "messages">, source: Source, namespace: string, host: ViewHost) => Links;
  // The names of the owners in the metadata (SPEC-0004, P32).
  readonly ownerName: (shown: ReplicaShown<Row, Details>, links: Links) => (owner: OwnerReference) => ReactNode;
  // The shared sections of the kind, with the whole section Place.
  readonly Sections: ComponentType<{
    readonly shown: ReplicaShown<Row, Details>;
    readonly links: Links;
    readonly providers: ProvidersOfNode;
    readonly reads: readonly ReadFailureView[];
    // The namespace no longer holds the object, and the view keeps what it showed.
    readonly gone: boolean;
  }>;
}

// The two views of one object of a kind, made once, as the module of the kind loads.
//
// `View` is the state of the object, or its sections, from the reads of a source. Its states are those of a view of one
// Cluster, by the same rule and in the same words (`clusterViewOf`; SPEC-0004, P25; DESIGN.md, "Words"). An object that
// its store still holds after a refresh that failed is shown as it was last read, and its Status says the refresh. One
// that was shown and that its namespace, which was read, no longer holds keeps what it showed, with a line that says that
// it is not there any more ("The states that are not the happy one").
//
// `SourcedView` is the same from the reads of its page when that page reads its namespace and follows every kind that it
// reads (SPEC-0004, P19, P34), and otherwise from stores of its own: the details of the extension take the reads of their
// page, and the panel in the details of the host those of the page that is mounted, when one is and its rows are of the
// kind (P13).
export function replicaViewsOf<Data extends KubeObjectData, Source extends ReplicaSource, Row, Details, Links>(
  spec: ReplicaViewSpec<Data, Source, Row, Details, Links>,
): {
  readonly View: ComponentType<ReplicaViewProps<Source>>;
  readonly SourcedView: ComponentType<SourcedReplicaViewProps<Source>>;
} {
  const { Sections } = spec;

  const View = observer(
    ({ source, namespace, name, host, metadata }: ReplicaViewProps<Source>): ReactElement | null => {
      const [memo] = useState(() => new StatusMemo());
      // What the view showed of the object, kept for one that is not there any more.
      const kept = useRef<{ readonly key: string; readonly shown: ReplicaShown<Row, Details> } | undefined>(undefined);
      const key = detailsAddressOf(namespace, name);
      const objects = spec.objectsOf(source);
      const view = clusterViewOf(source.reads, objects, namespace, name);
      const object = view.state === "found" ? view.cluster : undefined;
      const now = Date.now();
      // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
      const providers = providersObjects();
      let next: number | undefined;

      memo.sweep();

      if (object !== undefined) {
        // The indexes of the source, built again only when what they read changes, and the kinds that the templates name
        // read as the view renders, never behind a memo: no index holds them.
        const index = source.index();
        const shownNow = spec.shownOf(object, { index, now, memo, kinds: source.providerObjects() });

        kept.current = { key, shown: shownNow };
        next = nextChangeOf(spec.resultsOf(index, shownNow, now, memo), now);
      } else if (kept.current?.key !== key) {
        kept.current = undefined;
      }

      // Only a namespace that was read tells that its object is gone: one that could not be read says so instead.
      const shown = object !== undefined || view.state === "not-found" ? kept.current?.shown : undefined;

      // One that is not there any more changes no more: what it showed is kept as it was, with no clock.
      useClock(next, object !== undefined);

      if (shown === undefined) {
        // No object to show: the state of the view, in the words of a view of one Cluster.
        return view.state === "found" ? null : (
          <ViewState namespace={namespace} name={name} view={view} of={spec.view} />
        );
      }

      const data = spec.objectOf(shown);
      const cluster = spec.clusterOf?.(shown);
      const resetKey = versionOf(data);
      // The objects of the kind alone: the kinds of the context are said in the sections that need them.
      const kinds = source.kinds().filter((kind) => kind.key === objects.key);
      const reads = readFailuresOf(source.reads, kinds, namespace);
      const links = spec.linksOf(
        {
          cluster: (clusterNamespace, clusterName) => ({
            open: () => host.openCluster(clusterNamespace, clusterName),
            opens: `cluster:${detailsAddressOf(clusterNamespace, clusterName)}`,
          }),
          // A KubeadmConfigTemplate opens the tree of the Cluster of the object at its node (P11, P12).
          openNode: (node) => {
            if (cluster !== undefined) host.openTree(cluster.namespace, cluster.name, node);
          },
          // The Machines of the object, or of a MachineSet that it controls, are in its namespace (P10).
          machines: (kind, owner) =>
            ownedMachinesDoorOf(host.openOwnedMachines, { group: "cluster.x-k8s.io", kind, namespace, name: owner }),
        },
        source,
        namespace,
        host,
      );

      const sections = (
        <>
          {object === undefined ? (
            <div className={styles.state} role="status" data-testid="capi-details-gone">
              {`This ${spec.view.kind} is not there any more: what it showed is kept until the details close.`}
            </div>
          ) : null}
          {spec.firstOf === undefined ? null : <Section resetKey={resetKey}>{spec.firstOf(shown)}</Section>}
          {metadata ? (
            <Section resetKey={resetKey}>
              <MetadataView
                object={data as unknown as Renderer.K8sApi.KubeObject}
                ownerName={spec.ownerName(shown, links)}
              />
            </Section>
          ) : null}
          <Sections
            shown={shown}
            links={links}
            providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
            reads={reads}
            gone={object === undefined}
          />
        </>
      );

      return (
        <div className={styles.details} data-testid={`${spec.testIds}-details-view`}>
          <ErrorBoundary resetKey={resetKey}>
            {metadata ? <ObjectEvents object={data}>{sections}</ObjectEvents> : sections}
          </ErrorBoundary>
        </div>
      );
    },
  );

  // A view that reads the namespace of its object through stores of its own (P13; SPEC-0004, P31). The reads are made
  // once for the view, and run while it is mounted, from the effect that it opens.
  const OwnView = observer((props: ReplicaObjectProps) => {
    const [read] = useState(() => new ClusterNamespaceRead(props.namespace, props.name, spec.viewKinds));

    useEffect(() => read.start(), [read]);

    return <View {...props} source={spec.sourceOf(read)} />;
  });

  const SourcedView = observer(({ page, ...view }: SourcedReplicaViewProps<Source>): ReactElement => {
    const mounted = mountedPageSource();
    const source = page ?? (mounted !== undefined && spec.isSource(mounted) ? mounted : undefined);

    // Each keyed by the address: what a view holds of one object never passes to the one that the same drawer or the
    // same panel shows next.
    const key = detailsAddressOf(view.namespace, view.name);

    if (source !== undefined && readsNamespace(source, view.namespace)) {
      return <View key={key} {...view} source={source} />;
    }
    return <OwnView key={key} {...view} />;
  });

  return { View, SourcedView };
}
