/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the lists of the kinds of a Cluster share, the page of the Machines (SPEC-0008), those of the MachineDeployments
// and of the MachineSets (SPEC-0009), that of the MachinePools (SPEC-0010), that of the control planes of every
// provider (SPEC-0011), that of the ClusterClasses (SPEC-0012), that of the health checks (SPEC-0013), that of the
// ClusterResourceSets (SPEC-0014) and that of the IP addresses (SPEC-0015), in one place, so that a change of one of
// these rules is made once (SPEC-0010, "Notes and deviations"):
//
// - Around the rows, the head of a column, whether the cluster serves a kind, from the registry of the host and its
//   store of definitions, with the state that the page shows before its list (SPEC-0004, P20), the chip of a filter,
//   that by Cluster among them, in the header of the list (SPEC-0008, P2; SPEC-0009, P10) and the customizer of that
//   header, and what the list says in the place of its rows when it is ready with none (SPEC-0008, "Notes and
//   deviations", the words of the Empty state; SPEC-0009, P15).
// - Behind the rows, the model of a list, which keeps its reads and the indexes of its context for the mount of its page,
//   and what the page does with those reads from its effects.
// - In the rows, the cells that the lists draw alike: an object that the row names, the Cluster among them, but for a
//   ClusterClass, which is of none, the activities, the health, the headline of the status, and a text with the lines
//   of its tooltip; the Status of a MachinePool is a cell of its own (SPEC-0010, "The list"), and a MachineHealthCheck
//   has none (SPEC-0013, P2).
//
// Each takes the kind, the noun and the prefix of the test ids of its page, and the class names of the stylesheet of its
// page, which keeps the rules, but those of the chip, which every page draws alike: `filter-chip.module.scss` has them.
// Which objects are of a Cluster, and which Clusters of a ClusterClass, `src/common/views/cluster-filter.ts` says, and
// which ClusterResourceSets, whose spec names no Cluster, `src/common/views/add-on-filter.ts` (SPEC-0014, P3). The page
// of the Clusters (SPEC-0004) takes the chip and the customizer of the header from here (SPEC-0012, P4). The two pages
// of SPEC-0009 share the whole body of their list, `replica-list.tsx`, over this module. The page of the providers
// (SPEC-0016), whose rows are no objects of a kind, takes from here the head of a column, the state before the list and
// the cells of the activities, of the health and of the headline.

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import React, { useEffect, useState } from "react";
import { availabilityOf, CLUSTER_GROUP, CLUSTER_VERSION } from "../../common/views/availability";
import { contextVersions, indexContext, StatusMemo } from "../../common/views/context";
import { isLoaded } from "../../common/views/read-state";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { HealthLines, MarkLine, MarksCell, MarkView } from "../components/marks";
import { DefinitionReads } from "../reads/definitions";
import { frameContextOf } from "../reads/frame-context";
import { PageReads, storeKey } from "../reads/page-reads";
import { storeOfModel } from "../reads/page-stores";
import { holdProvidersRead } from "../reads/providers-read";
import headStyles from "./column-head.module.scss";
import chipStyles from "./filter-chip.module.scss";

import type { ReactElement, ReactNode } from "react";

import type { Availability } from "../../common/views/availability";
import type { ActivityCell, FlatLine, HealthCell, StatusCell } from "../../common/views/cluster-cells";
import type { ContextIndex, ContextObjects } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { PageStore } from "../reads/page-stores";

type HostObject = Renderer.K8sApi.KubeObject;

const {
  Component: { Icon, Spinner, WithTooltip },
} = Renderer;

// The search of the layout of the host, in its header, by the placeholder that the layout gives it, "Search" and the
// name of its resource (kube-object-list-layout.tsx:274 of Freelens at v2.2.0): the input has no role of its own, and
// the namespace filter beside it holds an input too.
export const SEARCH = 'input[placeholder^="Search"]';

// The title of a column, in a flat badge of the host that never expands, as the content of a cell is: a title that its
// column does not hold is cut by the badge with an ellipsis, and the tooltip of the badge carries it whole. The badge
// is in a box of the view, since the host gives it no class: the box leaves the arrow of the sort its room in the
// column that is sorted (`column-head.module.scss`).
export function head(title: string, testId: string) {
  return (
    <div className={headStyles.title}>
      <WithTooltip expandable={false} data-testid={testId}>
        {title}
      </WithTooltip>
    </div>
  );
}

// The versions of its group at which the host registered an API of a kind, from its registry, which sends no request
// (SPEC-0004, P20).
function versionsOf(kind: string, group: string): string[] {
  const versions: string[] = [];

  Renderer.K8sApi.apiManager.getApi((api) => {
    const apiVersion = api.apiVersionWithGroup ?? "";

    if (api.kind === kind && apiVersion.startsWith(`${group}/`)) versions.push(apiVersion.slice(group.length + 1));
    return false;
  });
  return versions;
}

// Whether the cluster serves a kind of Cluster API at `v1beta2`, in the four cases of SPEC-0004, P20, from the APIs
// that the host registers and from its store of definitions, by the name of the definition of the kind (SPEC-0001, A2);
// the group is that of the Clusters unless the kind has another, as the KubeadmControlPlane has.
export function kindAvailability(kind: string, definitionName: string, group = CLUSTER_GROUP): Availability {
  const store = Renderer.K8sApi.crdStore;

  return availabilityOf({
    definitions: store.failedLoading ? "failed" : store.isLoaded ? "loaded" : "loading",
    hasClusterDefinition: store.items.some((definition) => definition.getName() === definitionName),
    clusterVersions: versionsOf(kind, group),
  });
}

// A case of SPEC-0004, P20 in which the page shows no list.
export type NotListed = Exclude<Availability, { state: "list" }>;

// That a cluster serves a kind at older versions alone (SPEC-0004, P20), for its plural and its group, as one text:
// the page of the control planes says it of the KubeadmControlPlanes in a notice over its list (SPEC-0011, "The page
// and its sidebar entry").
export function olderVersionWords(versions: readonly string[], noun: string, group = CLUSTER_GROUP): string {
  return `This cluster serves ${noun} at ${versions.join(", ")} alone, which this extension does not read: it reads ${group}/${CLUSTER_VERSION}, which came with Cluster API v1.11`;
}

// What a state before the list says (SPEC-0004, P20), for a kind and its plural, with the group of the kind, that of the
// Clusters unless it has another, as the IPAddressClaim has (SPEC-0015, "Two pages").
export function kindAvailabilityWords(state: NotListed, kind: string, noun: string, group = CLUSTER_GROUP): ReactNode {
  const served = `${group}/${CLUSTER_VERSION}`;

  switch (state.state) {
    case "checking":
      return "Checking whether this cluster serves Cluster API";
    case "not-installed":
      return (
        <>
          Cluster API is not installed in this cluster: it serves no {kind} at <code>{served}</code>
        </>
      );
    case "older": {
      const [before, after] = olderVersionWords(state.versions, noun, group).split(served);

      return (
        <>
          {before}
          <code>{served}</code>
          {after}
        </>
      );
    }
  }
}

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
export function PageState({
  availability: state,
  title,
  words,
  testIdPrefix,
  classes,
}: {
  availability: NotListed;
  title: string;
  words: ReactNode;
  testIdPrefix: string;
  classes: { readonly page: string; readonly title: string; readonly state: string };
}) {
  return (
    <div className={classes.page} data-testid={`${testIdPrefix}-page`}>
      <h5 className={classes.title}>{title}</h5>
      <div className={classes.state} role="status" data-testid={`${testIdPrefix}-${state.state}`}>
        {words}
      </div>
    </div>
  );
}

// The chip of a filter, in the header of the list (SPEC-0008, P2; SPEC-0009, P10): a button, which a click removes, and
// Enter and Space as they press any button, with what the filter keeps in its words and what it does in its label. It
// tells the page whether it held the focus, so that the page keeps the focus in the header when the chip leaves. Its
// click goes on to the host as any click in the header does, so that details open over the list close on it as on a
// click outside them.
export function FilterChip({
  text,
  label,
  onRemove,
  testId,
}: {
  text: string;
  label: string;
  onRemove: (focused: boolean) => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      className={chipStyles.chip}
      data-testid={testId}
      aria-label={label}
      onClick={(event) => onRemove(document.activeElement === event.currentTarget)}
    >
      <span className={chipStyles.chipText}>{text}</span>
      <Icon small material="close" />
    </button>
  );
}

// The chip of a filter by an object of one kind, with the kind and the name in its words, or the value of the address as
// written when it names none (SPEC-0008, P2; SPEC-0012, P4).
export function KindChip({
  kind,
  name,
  ...chip
}: { kind: string; name: string } & Omit<Parameters<typeof FilterChip>[0], "text" | "label">) {
  return <FilterChip text={`${kind} ${name}`} label={`Remove the filter by ${kind} ${name}`} {...chip} />;
}

// The chip of the filter by Cluster, with the Cluster in its words (SPEC-0008, P2).
export function ClusterChip({
  cluster,
  ...chip
}: { cluster: string } & Omit<Parameters<typeof KindChip>[0], "kind" | "name">) {
  return <KindChip kind="Cluster" name={cluster} {...chip} />;
}

// The count of the header, in the place of which the page puts nothing while the list is not ready, since no read
// has ended that it counts, and "not counted" when a read failed and no row is listed (P25). Every other child of the
// `info` that the layout hands the customizers of a page is kept: the marks of the host follow the count there.
type HeaderInfo = Renderer.Component.HeaderPlaceholders["info"];

export function replaceCount(info: HeaderInfo, count: ReactNode): HeaderInfo {
  if (React.isValidElement<{ children?: ReactNode }>(info) && info.type === React.Fragment) {
    const children = [info.props.children].flat();

    return React.cloneElement(info, undefined, count, ...children.slice(1));
  }
  return <>{count}</>;
}

// The customizer of the header of a list, or none when the header of the host stays as it is: the chip of the filter
// that is on, or the chips of those that are, after the filters of the host, the namespace filter among them (SPEC-0008,
// P2; SPEC-0009, P10), and, in the place of the count, which counts the rows that the list shows, nothing while the list
// is not ready and "not counted" when a read failed and no row is listed (SPEC-0004, P25). The values come from the
// render of the page: the host calls the customizer from its own (AGENTS.md, "Rules That Fail Silently").
export function headerWith({
  header,
  chip,
  testIdPrefix,
}: {
  header: "none" | "count" | "not-counted";
  chip: ReactNode;
  testIdPrefix: string;
}): Renderer.Component.HeaderCustomizer | undefined {
  if (header === "count" && chip === undefined) return undefined;
  return ({ filters, info, ...placeholders }) => ({
    ...placeholders,
    filters:
      chip === undefined ? (
        filters
      ) : (
        <>
          {filters}
          {chip}
        </>
      ),
    info:
      header === "count"
        ? info
        : replaceCount(
            info,
            header === "none" ? null : <span data-testid={`${testIdPrefix}-not-counted`}>not counted</span>,
          ),
  });
}

// What the list says in the place of its rows when it is ready with none (SPEC-0008, "The states that are not the
// happy one", Empty): that the namespaces selected hold no object of the kind, followed by what the page adds to
// those words alone, its `children`; with the filter by Cluster, that the Cluster has none in its namespace, which the
// page read, or that the page did not read that namespace, since the namespace filter does not select it or its read
// failed (SPEC-0004, P19, P25; SPEC-0009, P15), the spinner while it loads; and, for a value of `cluster` that names
// no Cluster, the value as written (decided while implementing, under the delegation for M2).
export function FilterEmptyWords({
  filter,
  read,
  noun,
  one,
  testIdPrefix,
  classes,
  children,
}: {
  filter: DetailsAddress;
  read: "pending" | "held" | "outside" | "read";
  noun: string;
  // The singular of the noun, for a kind of which a Cluster has one at most (SPEC-0011, "The states that are not the
  // happy one", Empty).
  one?: string;
  testIdPrefix: string;
  classes: { readonly state: string };
  children?: ReactNode;
}) {
  if (filter.state === "invalid") {
    return (
      <div className={classes.state} role="status" data-testid={`${testIdPrefix}-filter-invalid`}>
        {`The address names no Cluster: the value of cluster is "${filter.value}", which is not <namespace>/<name>.`}
      </div>
    );
  }
  if (filter.state === "closed" || read === "read") {
    return (
      <div className={classes.state} role="status" data-testid={`${testIdPrefix}-empty`}>
        {filter.state === "closed"
          ? `No ${noun} in the selected namespaces`
          : `No ${one ?? noun} of ${filter.name} in ${filter.namespace}`}
        {filter.state === "closed" ? children : null}
      </div>
    );
  }
  if (read === "pending") {
    return (
      <div className={classes.state} data-testid={`${testIdPrefix}-filter-pending`}>
        <Spinner />
      </div>
    );
  }
  return (
    <div className={classes.state} role="status" data-testid={`${testIdPrefix}-filter-${read}`}>
      {read === "outside"
        ? `The namespace ${filter.namespace} of the Cluster ${filter.name} is not selected in the namespace filter, so the page has not read its ${noun}.`
        : `The ${noun} of the namespace ${filter.namespace} could not be read, and are held back until a load of them ends well.`}
    </div>
  );
}

// What a page of a list keeps for its mount: the reads of its stores, the definitions that it read, the results of the
// status model, and the indexes of the context of that model, computed once for each change of their inputs. Its rows
// are the objects of one kind, whose store it holds; a page extends it with what it reads beside its rows.
export class KindListModel<Kind extends HostObject> {
  readonly reads: PageReads;
  readonly definitions = new DefinitionReads();
  readonly memo = new StatusMemo();
  // The store of the kind of the rows, and the key of its reads.
  readonly store: PageStore;
  readonly key: string;
  #index: { readonly reads: ReadsState; readonly versions: string; readonly index: ContextIndex } | undefined;
  // The rows that the list shows, those that the filters of its page keep, by Cluster, by owner or by what else the
  // page filters, which the header of the list counts (SPEC-0008, P2; SPEC-0009, P10).
  readonly #rows: { count: number };

  // The objects of the namespaces that the page has loaded: the rows of the list (SPEC-0004, P19).
  readonly #items = computed(() => this.loadedOf<Kind>(this.store));

  constructor(store: PageStore) {
    this.store = store;
    this.key = storeKey(store);
    // The context of the frame, from the one store that the frame builds for it (SPEC-0004, P34): with the API of
    // Clusters when the host registered it, as the page of the Clusters builds it, else with that of the kind of the
    // rows, of which the store reads nothing but its `context`. The header of the layout counts the rows that the page
    // gives it.
    const rows = { count: 0 };

    this.#rows = rows;
    this.reads = new PageReads(frameContextOf((storeOfModel(Cluster) ?? store).api as ClusterApi), () => rows.count);
  }

  get items(): Kind[] {
    return this.#items.get();
  }

  // The objects that a store of the page holds in the namespaces that the page has loaded, for its rows and for the
  // objects that name another kind that it reads: past the budget of its watches a store holds the objects of every
  // namespace, of those that the filter does not select too (SPEC-0004, P19). None for a kind with no store.
  loadedOf<Loaded extends HostObject>(store: PageStore | undefined): Loaded[] {
    if (store === undefined) return [];

    const key = storeKey(store);

    return (store.items as readonly Loaded[]).filter((object) => isLoaded(this.reads.state, key, object.getNs() ?? ""));
  }

  shows(count: number): void {
    this.#rows.count = count;
  }

  // The indexes of the context of the model, built again only when what they read changes, never at a render or a
  // tick of the timer that changes none of them, and never keyed on the arrays of the stores, which the host changes
  // in place (AGENTS.md, "Rules That Fail Silently").
  indexOf(objects: ContextObjects): ContextIndex {
    const versions = contextVersions(objects);

    if (this.#index === undefined || this.#index.reads !== objects.reads || this.#index.versions !== versions) {
      this.#index = { reads: objects.reads, versions, index: indexContext(objects) };
    }
    return this.#index.index;
  }
}

// What a page of a list does with its reads while it is mounted, each from an effect, never from a render.
export function useKindListReads(
  model: { readonly reads: PageReads; readonly definitions: DefinitionReads },
  needs: {
    // The set of the stores of the layout, as `storesKey` writes it, which is the key of the layout too.
    readonly layoutKey: string;
    // The kinds of the objects that the rows name in a reference, `<group>/<kind>`, whose definitions the page reads.
    readonly referenceIds: readonly string[];
    // When the model is evaluated again, as `nextChangeOf` of `src/common/views/next-change.ts` says it.
    readonly next: number | undefined;
  },
): void {
  const { layoutKey, next } = needs;
  const [, setTick] = useState(0);
  const referencesKey = needs.referenceIds.join(" ");
  // The store of definitions failing after the mount sends the GETs that it no longer answers (SPEC-0004, P3).
  const definitionsFailed = Renderer.K8sApi.crdStore.failedLoading;

  useEffect(() => model.reads.followFilter(), [model]);

  // The read of the providers, which every view of the frame holds while it is mounted (SPEC-0006, P20).
  useEffect(() => holdProvidersRead(), []);

  // A store that leaves the set of the page loses what it loaded (SPEC-0004, P19).
  useEffect(() => model.reads.retain(layoutKey.split(" ")), [model, layoutKey]);

  // The GET of a definition that the store of definitions does not give (SPEC-0008, P8; SPEC-0010, "The reads";
  // SPEC-0004, P3).
  useEffect(() => {
    model.definitions.request(
      referencesKey
        .split(" ")
        .filter((id) => id !== "")
        .map((id) => ({ group: id.slice(0, id.lastIndexOf("/")), kind: id.slice(id.lastIndexOf("/") + 1) })),
    );
  }, [model, referencesKey, definitionsFailed]);

  // The model is evaluated again at the earliest time that a result names, and not at every tick.
  useEffect(() => {
    if (next === undefined) return undefined;

    const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next]);
}

// The cells below take in `cellTestId` the prefix of the test ids of the cells of a row, such as `capi-machine`.

// An object that a row names: a link to its details when the view read it, whose click stops at it, so that the row
// does not open its own (SPEC-0004, P6), else text, with why in the tooltip (SPEC-0004, P18). With no tooltip the host
// gives the cell its own text, whole.
export function ReferenceCellView({
  cell,
  open,
  testId,
  classes,
}: {
  cell: { readonly text: string; readonly link: boolean; readonly tooltip: ReactElement | string | undefined };
  open: () => void;
  testId: string;
  classes: { readonly nameButton: string; readonly link: string };
}) {
  return (
    <WithTooltip tooltip={cell.tooltip} expandable={false} data-testid={testId}>
      {cell.link ? (
        <button
          type="button"
          className={`${classes.nameButton} ${classes.link}`}
          data-testid={`${testId}-link`}
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
        >
          {cell.text}
        </button>
      ) : (
        cell.text
      )}
    </WithTooltip>
  );
}

// The Cluster of an object (SPEC-0008, "The list", Cluster), a reference to the page of the Clusters.
export function ClusterCellView({
  cellTestId,
  ...cell
}: { cellTestId: string } & Omit<Parameters<typeof ReferenceCellView>[0], "testId">) {
  return <ReferenceCellView {...cell} testId={`${cellTestId}-cluster`} />;
}

// The lines of a tooltip, each on a line of its own.
export function TooltipLines({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <div key={`line-${index}`}>{line}</div>
      ))}
    </>
  );
}

// A cell of one text, with lines of its own in the tooltip and no mark: the versions of the kinds with replicas and the
// Revision of a MachineSet (SPEC-0009, P3, P4), the Kind, the Version and Initialized of a control plane (SPEC-0011,
// "The list", P8), the Clusters, the two references and the Workers of a ClusterClass (SPEC-0012, "The list"), the
// Targets and the Unhealthy of a MachineHealthCheck (SPEC-0013, P2), the Clusters, the Resources and the Strategy of a
// ClusterResourceSet (SPEC-0014, P2), and the Pool and the Address of an IPAddressClaim (SPEC-0015, P2). A list may
// give its text as a link, its child. With no line the host gives the cell its own text, whole.
export function LinesCellView({
  cell,
  testId,
  classes,
  children,
}: {
  cell: { readonly text: string; readonly tooltip: readonly string[] };
  testId: string;
  classes: { readonly tooltip: string };
  children?: ReactElement;
}) {
  const tooltip =
    cell.tooltip.length === 0 ? undefined : (
      <div className={classes.tooltip}>
        <TooltipLines lines={cell.tooltip} />
      </div>
    );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={testId}>
      {children ?? cell.text}
    </WithTooltip>
  );
}

// The activities, on one line, with every activity, its state, its duration and, when the model says it, why it reads
// Unknown, in the tooltip of the cell, followed by what the page adds to it, its `children`.
export function ActivityCellView({
  cell,
  children,
  cellTestId,
}: {
  cell: ActivityCell;
  children?: ReactNode;
  cellTestId: string;
}) {
  return (
    <MarksCell
      tooltip={
        <>
          {cell.marks.map((mark, index) => (
            <MarkLine key={`${mark.word}-${index}`} mark={mark} />
          ))}
          {children}
        </>
      }
      data-testid={`${cellTestId}-activities`}
    >
      {cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid={`${cellTestId}-activity`} />
      ))}
    </MarksCell>
  );
}

// The health, on one line, with the word stale, and all of it in the tooltip of the cell, each cause of stale with when
// it began (SPEC-0004, P12), then what the list adds to those lines, its `children`; N/A for an object with no health,
// with why, `none`, in the tooltip.
export function HealthCellView({
  cell,
  none,
  children,
  cellTestId,
}: {
  cell: HealthCell;
  none: ReactElement | string;
  children?: ReactNode;
  cellTestId: string;
}) {
  if (cell.mark === undefined) {
    return (
      <WithTooltip tooltip={none} expandable={false} data-testid={`${cellTestId}-health`}>
        N/A
      </WithTooltip>
    );
  }

  const tooltip = (
    <>
      <HealthLines cell={cell} />
      {children}
    </>
  );

  return (
    <MarksCell tooltip={tooltip} data-testid={`${cellTestId}-condition`}>
      <MarkView mark={cell.mark} data-testid={`${cellTestId}-health`} />
      {cell.stale.length === 0 ? null : (
        <MarkView mark={{ word: "stale", tone: "vague" }} data-testid={`${cellTestId}-stale`} />
      )}
    </MarksCell>
  );
}

// The lines of a message of the project, one after the other, each nested by its indentation (SPEC-0004, P11).
export function MessageLines({ lines }: { lines: readonly FlatLine[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <div key={`line-${index}`} style={{ paddingLeft: `${line.indentation / 2}em` }}>
          {line.text}
        </div>
      ))}
    </>
  );
}

// The Status of an object: the headline of the message of the condition that sums it up, else its reason, with the
// whole message in the tooltip, each line as the project nests it (SPEC-0004, P11), and N/A while the object writes no
// such condition, with why, `none`, in the tooltip; or, for a MachineSet, which no condition sums up, what its health
// rests on, with its lines nested alike (SPEC-0009, "The lists", Status).
export function HeadlineCellView({
  cell,
  none,
  cellTestId,
  classes,
}: {
  cell: StatusCell;
  none: string | undefined;
  cellTestId: string;
  classes: { readonly tooltip: string };
}) {
  const tooltip = cell.reported ? (
    <div className={classes.tooltip}>{cell.lines.length === 0 ? cell.text : <MessageLines lines={cell.lines} />}</div>
  ) : (
    none
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={`${cellTestId}-status`}>
      {cell.text}
    </WithTooltip>
  );
}
