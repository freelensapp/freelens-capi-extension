/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the lists of two kinds share around their rows, the page of the Machines (SPEC-0008) and the page of the
// MachinePools (SPEC-0010), in one place, so that a change of one of these rules is made once: the head of a column,
// whether the cluster serves the kind of the page, from the registry of the host and its store of definitions, with
// the state that the page shows before its list (SPEC-0004, P20), the chip of the filter by Cluster in the header of
// the list (SPEC-0008, P2), and what the list says in the place of its rows when it is ready with none (SPEC-0008,
// "Notes and deviations", the words of the Empty state; SPEC-0009, P15). Each takes the kind, the noun and the prefix
// of the test ids of its page, and the class names of the stylesheet of its page, which keeps the rules.

import { Renderer } from "@freelensapp/extensions";
import { availabilityOf, CLUSTER_GROUP } from "../../common/views/availability";

import type { ReactNode } from "react";

import type { Availability } from "../../common/views/availability";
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

// The versions of the group of Cluster API at which the host registered an API of a kind, from its registry, which
// sends no request (SPEC-0004, P20).
function versionsOf(kind: string): string[] {
  const versions: string[] = [];

  Renderer.K8sApi.apiManager.getApi((api) => {
    const apiVersion = api.apiVersionWithGroup ?? "";

    if (api.kind === kind && apiVersion.startsWith(`${CLUSTER_GROUP}/`)) {
      versions.push(apiVersion.slice(CLUSTER_GROUP.length + 1));
    }
    return false;
  });
  return versions;
}

// Whether the cluster serves a kind of Cluster API at `v1beta2`, in the four cases of SPEC-0004, P20, from the APIs
// that the host registers and from its store of definitions, by the name of the definition of the kind (SPEC-0001, A2).
export function kindAvailability(kind: string, definitionName: string): Availability {
  const store = Renderer.K8sApi.crdStore;

  return availabilityOf({
    definitions: store.failedLoading ? "failed" : store.isLoaded ? "loaded" : "loading",
    hasClusterDefinition: store.items.some((definition) => definition.getName() === definitionName),
    clusterVersions: versionsOf(kind),
  });
}

// A case of SPEC-0004, P20 in which the page shows no list.
export type NotListed = Exclude<Availability, { state: "list" }>;

// What a state before the list says (SPEC-0004, P20), for a kind and its plural.
export function kindAvailabilityWords(state: NotListed, kind: string, noun: string): ReactNode {
  switch (state.state) {
    case "checking":
      return "Checking whether this cluster serves Cluster API";
    case "not-installed":
      return (
        <>
          Cluster API is not installed in this cluster: it serves no {kind} at <code>cluster.x-k8s.io/v1beta2</code>
        </>
      );
    case "older":
      return (
        <>
          This cluster serves {noun} at {state.versions.join(", ")} alone, which this extension does not read: it reads{" "}
          <code>cluster.x-k8s.io/v1beta2</code>, which came with Cluster API v1.11
        </>
      );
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
  classes,
}: {
  text: string;
  label: string;
  onRemove: (focused: boolean) => void;
  testId: string;
  classes: { readonly chip: string; readonly chipText: string };
}) {
  return (
    <button
      type="button"
      className={classes.chip}
      data-testid={testId}
      aria-label={label}
      onClick={(event) => onRemove(document.activeElement === event.currentTarget)}
    >
      <span className={classes.chipText}>{text}</span>
      <Icon small material="close" />
    </button>
  );
}

// The chip of the filter by Cluster, with the Cluster in its words (SPEC-0008, P2).
export function ClusterChip({
  cluster,
  ...chip
}: { cluster: string } & Omit<Parameters<typeof FilterChip>[0], "text" | "label">) {
  return <FilterChip text={`Cluster ${cluster}`} label={`Remove the filter by Cluster ${cluster}`} {...chip} />;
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
