/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the lists of the Machines (SPEC-0008), of the MachinePools (SPEC-0010) and of the control planes of every
// provider (SPEC-0011) share, in one place, so that a change of one of these rules is made once. Around the rows: the
// head of a column, whether the cluster serves a kind, from the registry of the host and its store of definitions, with
// the state that the page shows before its list (SPEC-0004, P20), the chip of the filter by Cluster in the header of
// the list (SPEC-0008, P2), and what the list says in the place of its rows when it is ready with none (SPEC-0008,
// "Notes and deviations", the words of the Empty state; SPEC-0009, P15). In the rows: the cells that the lists draw
// alike, the Cluster, the activities, the health and the headline of the status, from what the cells of each page
// compute (`src/common/views/`); the Status of a MachinePool is a cell of its own (SPEC-0010, "The list"). Each takes
// the kind, the noun or the words that are of its page, the prefix of the test ids of its page, and the class names of
// the stylesheet of its page, which keeps the rules.

import { Renderer } from "@freelensapp/extensions";
import { availabilityOf, CLUSTER_GROUP, CLUSTER_VERSION } from "../../common/views/availability";
import { Instant, MarkLine, MarksCell, MarkView, ReadOnce } from "../components/marks";

import type { ReactElement, ReactNode } from "react";

import type { Availability } from "../../common/views/availability";
import type { ActivityCell, HealthCell, StatusCell } from "../../common/views/cluster-cells";
import type { DetailsAddress } from "../../common/views/details-address";

const {
  Component: { Icon, Spinner, WithTooltip },
} = Renderer;

// The search of the layout of the host, in its header, by the placeholder that the layout gives it, "Search" and the
// name of its resource (kube-object-list-layout.tsx:274 of Freelens at v2.2.0): the input has no role of its own, and
// the namespace filter beside it holds an input too.
export const SEARCH = 'input[placeholder^="Search"]';

// The title of a column, in a flat badge of the host that never expands, as the content of a cell is: a title that its
// column does not hold is cut by the badge with an ellipsis, and the tooltip of the badge carries it whole.
export function head(title: string, testId: string) {
  return (
    <WithTooltip expandable={false} data-testid={testId}>
      {title}
    </WithTooltip>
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

// What a state before the list says (SPEC-0004, P20), for a kind of the group of the Clusters and its plural.
export function kindAvailabilityWords(state: NotListed, kind: string, noun: string): ReactNode {
  const served = `${CLUSTER_GROUP}/${CLUSTER_VERSION}`;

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
      const [before, after] = olderVersionWords(state.versions, noun).split(served);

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

// The chip of the filter by Cluster, in the header of the list (SPEC-0008, P2): a button, which a click removes, and
// Enter and Space as they press any button, with the Cluster in its words and what it does in its label. It tells the
// page whether it held the focus, so that the page keeps the focus in the header when the chip leaves. Its click goes
// on to the host as any click in the header does, so that details open over the list close on it as on a click
// outside them.
export function ClusterChip({
  cluster,
  onRemove,
  testId,
  classes,
}: {
  cluster: string;
  onRemove: (focused: boolean) => void;
  testId: string;
  classes: { readonly chip: string; readonly chipText: string };
}) {
  return (
    <button
      type="button"
      className={classes.chip}
      data-testid={testId}
      aria-label={`Remove the filter by Cluster ${cluster}`}
      onClick={(event) => onRemove(document.activeElement === event.currentTarget)}
    >
      <span className={classes.chipText}>{`Cluster ${cluster}`}</span>
      <Icon small material="close" />
    </button>
  );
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
  testIdPrefix,
  classes,
  children,
}: {
  filter: DetailsAddress;
  read: "pending" | "held" | "outside" | "read";
  noun: string;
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
          : `No ${noun} of ${filter.name} in ${filter.namespace}`}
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

// The Cluster of a row (SPEC-0008, SPEC-0010 and SPEC-0011, "The list", Cluster): a link to its details on the page of
// the Clusters when the view read it (SPEC-0004, P6), else text, with why in the tooltip (SPEC-0004, P18). With no
// tooltip the host gives the cell its own text, whole. A click on the link stops at it, so that it opens no details of
// its row.
export function ClusterView({
  cell,
  tooltip,
  open,
  testIdPrefix,
  classes,
}: {
  cell: { readonly text: string; readonly link: boolean };
  tooltip: ReactElement | string | undefined;
  open: () => void;
  testIdPrefix: string;
  classes: { readonly nameButton: string; readonly link: string };
}) {
  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={`${testIdPrefix}-cluster`}>
      {cell.link ? (
        <button
          type="button"
          className={`${classes.nameButton} ${classes.link}`}
          data-testid={`${testIdPrefix}-cluster-link`}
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

// The activities of a row, on one line, with every activity, its state, its duration and why one is Unknown in the
// tooltip of the cell (SPEC-0004, P7; SPEC-0028, P9).
export function ActivityView({ cell, testIdPrefix }: { cell: ActivityCell; testIdPrefix: string }) {
  return (
    <MarksCell
      tooltip={cell.marks.map((mark, index) => <MarkLine key={`${mark.word}-${index}`} mark={mark} />)}
      data-testid={`${testIdPrefix}-activities`}
    >
      {cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid={`${testIdPrefix}-activity`} />
      ))}
    </MarksCell>
  );
}

// The health of a row, on one line, with the word stale, and all of it in the tooltip of the cell, each cause of stale
// with when it began (SPEC-0004, P12), then what the page adds to it, its `children`; N/A for an object to which the
// model gives no health, as one that is deleting, with why, in the words of its page, in the tooltip.
export function ConditionView({
  cell,
  none,
  testIdPrefix,
  children,
}: {
  cell: HealthCell;
  none: ReactElement | string;
  testIdPrefix: string;
  children?: ReactNode;
}) {
  if (cell.mark === undefined) {
    return (
      <WithTooltip tooltip={none} expandable={false} data-testid={`${testIdPrefix}-health`}>
        N/A
      </WithTooltip>
    );
  }

  const tooltip = (
    <>
      <MarkLine mark={cell.mark} />
      {cell.stale.map((cause) => (
        <div key={cause.cause}>
          {`Stale: ${cause.cause}`}
          {cause.detail === undefined ? null : `, ${cause.detail}`}
          {cause.since === undefined ? null : (
            <>
              {", since "}
              <Instant since={cause.since} />
            </>
          )}
          <ReadOnce at={cause.readOnce} />
        </div>
      ))}
      {children}
    </>
  );

  return (
    <MarksCell tooltip={tooltip} data-testid={`${testIdPrefix}-condition`}>
      <MarkView mark={cell.mark} data-testid={`${testIdPrefix}-health`} />
      {cell.stale.length === 0 ? null : (
        <MarkView mark={{ word: "stale", tone: "vague" }} data-testid={`${testIdPrefix}-stale`} />
      )}
    </MarksCell>
  );
}

// The Status of a row whose object has a condition that sums it up: the headline of the message of that condition, else
// its reason, with the whole message in the tooltip, each line as the project nests it (SPEC-0004, P11); N/A while the
// object writes no such condition, with why, in the words of its page, in the tooltip.
export function HeadlineView({
  cell,
  none,
  testIdPrefix,
  classes,
}: {
  cell: StatusCell;
  none: string | undefined;
  testIdPrefix: string;
  classes: { readonly tooltip: string };
}) {
  const tooltip = cell.reported ? (
    <div className={classes.tooltip}>
      {cell.lines.length === 0
        ? cell.text
        : cell.lines.map((line, index) => (
            <div key={`line-${index}`} style={{ paddingLeft: `${line.indentation / 2}em` }}>
              {line.text}
            </div>
          ))}
    </div>
  ) : (
    none
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={`${testIdPrefix}-status`}>
      {cell.text}
    </WithTooltip>
  );
}
