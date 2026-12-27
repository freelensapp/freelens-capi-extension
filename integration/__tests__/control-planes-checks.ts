/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the control planes decides from what it reads in the frame of a cluster (SPEC-0011, "Tests", "In
// Freelens, on the definitions and the fixtures"), as pure functions, which their unit test checks with no app. Each
// returns what differs, empty when nothing does. Its name does not match `*.tests.ts`, so Vitest does not collect it as a
// session.

import { controlPlaneRowOf, indexContext, listedControlPlanesOf, StatusMemo } from "../../src/common/views/context";
import { rowCells } from "../../src/common/views/control-plane-cells";
import { controlPlaneMembersOf, memberResultsOf } from "../../src/common/views/control-plane-members";
import { MEMBER_STEPS, memberLayoutOf } from "../../src/common/views/member-columns";
import { CONTROL_PLANE_MEMBER_WORDS } from "../../src/common/views/words";
import { READ_NO_DEPLOYMENT } from "../../test/provider-sources";
import { kubeadmTemplateRequests } from "./cluster-classes-checks";
import { activityProblems, orderProblems, readsOf } from "./machines-checks";
import { kubeadmConfigRequests } from "./request-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ControlPlaneMembers } from "../../src/common/views/control-plane-members";
import type { MemberLayout } from "../../src/common/views/member-columns";
import type { ResolvedReference } from "../../src/common/views/references";
import type { ExpectedControlPlane, ExpectedControlPlaneDetails } from "./control-plane-expectations";
import type { ReadControlPlaneRow, ReadMember, ReadMembersBoxes } from "./control-planes-page";
import type { RecordedRequest } from "./request-checks";

/**
 * The kinds whose objects give the rows of the page and the members, by kind and by the resource that kubectl lists. Read
 * with a jsonpath or by kind, an answer that holds the kubeadm configuration never leaves the memory of the session.
 */
export const CONTROL_PLANE_ROW_KINDS: Readonly<Record<string, string>> = {
  KubeadmControlPlane: "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io",
  KamajiControlPlane: "kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io",
  Cluster: "clusters.v1beta2.cluster.x-k8s.io",
  Machine: "machines.v1beta2.cluster.x-k8s.io",
  MachineHealthCheck: "machinehealthchecks.v1beta2.cluster.x-k8s.io",
};

/** A row as the model and the cells give it to a control plane of objects, with its namespace. */
export interface ModelControlPlaneRow {
  readonly namespace: string;
  readonly expected: ExpectedControlPlane;
}

/** What differs between a row of the list and its expectation, each tone one that its word allows in the window. */
export function controlPlaneRowProblems(read: ReadControlPlaneRow, expected: ExpectedControlPlane): string[] {
  const problems: string[] = [];
  const differs = (what: string, shown: string, wanted: string) => {
    if (shown !== wanted) {
      problems.push(`${expected.name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`);
    }
  };

  differs("the name", read.name, expected.name);
  differs("the Cluster", read.cluster, expected.cluster);
  differs("the Kind", read.kind, expected.kind);
  differs("the Replicas", read.replicas, expected.replicas);
  differs("the Version", read.version, expected.version);
  differs("Initialized", read.initialized, expected.initialized);
  differs("the Condition", read.health, expected.condition);
  if (read.stale !== (expected.stale ?? false)) {
    problems.push(
      `${expected.name}: the Condition is ${read.stale ? "marked" : "not marked"} stale, expected ${expected.stale ? "the mark" : "no mark"}`,
    );
  }
  differs("the Status", read.status, expected.status);
  problems.push(...activityProblems(expected.name, read.activities, expected.activities, expected.blocked));
  return problems;
}

const NONE = { key: undefined, items: [] };
const GROUP = "controlplane.cluster.x-k8s.io";

// How the page resolves a kind of control plane of the fixtures: at the version of its resource and at the contract
// `v1beta2`, with the provider that the label of its definition names.
function resolved(kind: string, provider: string): ResolvedReference {
  const [plural, version] = CONTROL_PLANE_ROW_KINDS[kind].split(".");

  return {
    state: "resolved",
    reference: { apiGroup: GROUP, kind, name: "" },
    apiVersion: `${GROUP}/${version}`,
    plural,
    contract: "v1beta2",
    provider,
  };
}

/** The resolution of each kind of control plane of `CONTROL_PLANE_ROW_KINDS`, by its name. */
export const CONTROL_PLANE_RESOLUTIONS: Readonly<Record<string, ResolvedReference>> = {
  KubeadmControlPlane: resolved("KubeadmControlPlane", "control-plane-kubeadm"),
  KamajiControlPlane: resolved("KamajiControlPlane", "control-plane-kamaji"),
};

// The context that the page gives its rows on objects read back: every kind of `CONTROL_PLANE_ROW_KINDS` read in their
// namespaces and followed, each kind of control plane resolved, and no Deployment of a provider not available.
function contextOf(objects: readonly KubeObject[], now: number) {
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  return indexContext({
    reads: readsOf(Object.keys(CONTROL_PLANE_ROW_KINDS), objects, now),
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    clusterClasses: NONE,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(
      Object.entries(CONTROL_PLANE_RESOLUTIONS).map(([kind, resolution]) => [
        `${GROUP}/${kind}`,
        { key: kind, items: items(kind), resolution },
      ]),
    ),
  });
}

/**
 * The row that the model and the cells of the list give each control plane of objects read back, at a time. As `modelRows`
 * of `machines-checks.ts`, it proves that the page shows what the cells give the objects of the cluster, never that the
 * cells are right.
 */
export function modelControlPlaneRows(objects: readonly KubeObject[], now: number): ModelControlPlaneRow[] {
  const index = contextOf(objects, now);
  const memo = new StatusMemo();

  return listedControlPlanesOf(index).map((listed) => {
    const cells = rowCells(controlPlaneRowOf(index, listed, now, memo));
    const { name = "", namespace = "" } = listed.object.metadata ?? {};
    const blocked = cells.activity.marks.filter(({ state }) => state === "Blocked").map(({ word }) => word);

    if (cells.pending || cells.replicas.setByPending) {
      throw new Error(`The context holds back an input of the ${listed.kind} ${name}`);
    }
    return {
      namespace,
      expected: {
        name,
        cluster: cells.cluster.text,
        kind: cells.kind.text,
        replicas: cells.replicas.text,
        version: cells.version.text,
        initialized: cells.initialized.text,
        activities: cells.activity.marks.map(({ word }) => word),
        ...(blocked.length === 0 ? {} : { blocked }),
        condition: cells.condition.mark?.word ?? "N/A",
        // The mark stale stands beside the health: a cell with none reads N/A alone.
        ...(cells.condition.mark === undefined || cells.condition.stale.length === 0 ? {} : { stale: true }),
        status: cells.status.text,
      },
    };
  });
}

/** A control plane by its namespace and its name. */
export interface NamedControlPlane {
  readonly namespace: string;
  readonly name: string;
}

function membersOf(objects: readonly KubeObject[], { namespace, name }: NamedControlPlane, now: number) {
  const index = contextOf(objects, now);
  const memo = new StatusMemo();
  const listed = listedControlPlanesOf(index).find(
    ({ object: { metadata } }) => metadata?.namespace === namespace && metadata.name === name,
  );

  if (listed === undefined) throw new Error(`The objects hold no control plane ${namespace}/${name}`);

  const row = controlPlaneRowOf(index, listed, now, memo);
  const members = controlPlaneMembersOf(row, memberResultsOf({ index, row, now, memo }));
  const waiting = members.members.filter(({ pending }) => pending);

  if (waiting.length > 0) {
    throw new Error(`The context holds back an input of ${waiting.map((member) => member.name).join(", ")}`);
  }
  return members;
}

/** The rows of the Members that the model gives a KubeadmControlPlane of objects read back, in the order of P10. */
export function modelMembers(
  objects: readonly KubeObject[],
  controlPlane: NamedControlPlane,
  now: number,
): ReadMember[] {
  const { members, columns }: ControlPlaneMembers = membersOf(objects, controlPlane, now);

  return members.map(({ name, version, activity, health, conditions }) => ({
    name,
    version: version.mark === undefined ? version.text : `${version.mark.word} ${version.text}`,
    // An activity before the health, on every member that has one (P10).
    state: [
      ...activity.marks.map(({ word, state }) => (state === undefined ? word : `${word} ${state}`)),
      health.mark?.word ?? "N/A",
      ...(health.stale.length > 0 ? ["stale"] : []),
    ],
    conditions: Object.fromEntries(
      columns.map((type) => {
        const condition = conditions.get(type)?.condition;

        return [
          CONTROL_PLANE_MEMBER_WORDS.conditions[type],
          { weight: condition?.weight, reason: condition?.reason ?? undefined },
        ];
      }),
    ),
  }));
}

/** What the table of the Members of a control plane of objects read back takes at a width of its box, in pixels (P10). */
export function modelMembersLayout(
  objects: readonly KubeObject[],
  controlPlane: NamedControlPlane,
  now: number,
): (boxWidth: number) => MemberLayout {
  const { members, columns } = membersOf(objects, controlPlane, now);

  return (boxWidth) => memberLayoutOf(boxWidth, members, columns);
}

/** What differs between the table of the Members and what the model gives, cell by cell and in its order (P10, P16). */
export function membersProblems(read: readonly ReadMember[], expected: readonly ReadMember[]): string[] {
  const namesOf = (members: readonly ReadMember[]) => members.map(({ name }) => name);
  const cellsOf = ({ version, state, conditions }: ReadMember): Record<string, string> => ({
    Version: version,
    State: state.join(", "),
    ...Object.fromEntries(
      Object.entries(conditions).map(([title, { weight, reason }]) => [
        title,
        weight === undefined ? "N/A" : [weight, ...(reason === undefined ? [] : [reason])].join(" "),
      ]),
    ),
  });

  return [
    ...orderProblems(namesOf(read), namesOf(expected)).map((problem) => `the Members: ${problem}`),
    ...expected.flatMap((wanted) => {
      const shown = read.find(({ name }) => name === wanted.name);

      if (shown === undefined) return [];

      const [cells, wantedCells] = [cellsOf(shown), cellsOf(wanted)];
      const columns = Object.keys(cells).join(", ");
      const wantedColumns = Object.keys(wantedCells).join(", ");

      if (columns !== wantedColumns) return [`${wanted.name}: the columns ${columns}, expected ${wantedColumns}`];
      return Object.entries(wantedCells)
        .filter(([column, text]) => cells[column] !== text)
        .map(
          ([column, text]) =>
            `${wanted.name}: ${column} reads ${JSON.stringify(cells[column])}, expected ${JSON.stringify(text)}`,
        );
    }),
  ];
}

// Two widths of a layout, which are no whole numbers, differ when a pixel or more is between them.
const PIXEL = 1;

/**
 * What breaks P10 in the boxes of the table of the Members at the widths at which they were read, widest first: a drawer
 * that scrolls sideways, a table that scrolls down to its floor or does not under it, a floor wider than the box as the
 * drawer opens, steps that are not the first ones of `MEMBER_STEPS`, that a narrower table gives back, or that are not
 * those of its width by `layoutAt`, a column narrower than what its cells ask for, columns that change under the floor,
 * where the table keeps its widths, a mark, an activity or the end of a name that is cut, a cell of several lines, and
 * parts that touch. The mark of what is stale is the one that may be cut, once the last step is taken.
 */
export function membersBoxesProblems(
  reads: readonly { readonly width: number; readonly boxes: ReadMembersBoxes }[],
  layoutAt?: (boxWidth: number) => MemberLayout,
): string[] {
  if (reads.length === 0) return ["No table was read"];

  const problems: string[] = [];
  let before: readonly string[] = [];

  for (const [place, { width, boxes }] of reads.entries()) {
    const { boxWidth, scrollWidth, floor, steps, widths } = boxes;
    const at = `at ${width} px`;
    const sizes = `a box of ${boxWidth} px, a floor of ${floor} px`;
    const scrolls = scrollWidth > boxWidth + PIXEL;
    const layout = layoutAt?.(boxWidth);

    if (boxes.drawerScrolls) problems.push(`${at}: the drawer scrolls sideways`);
    if (!(floor > 0)) problems.push(`${at}: the table has no floor`);
    // The drawer opens at the widest of the widths, where a table that scrolled would have too wide a floor.
    if (place === 0 && floor > boxWidth) problems.push(`${at}: the floor is wider than the box: ${sizes}`);
    if (boxWidth >= floor && scrolls) problems.push(`${at}: the table scrolls sideways above its floor: ${sizes}`);
    if (boxWidth < floor - PIXEL && !scrolls) {
      problems.push(`${at}: the table does not scroll sideways under its floor: ${sizes}`);
    }
    if (steps.join(" ") !== MEMBER_STEPS.slice(0, steps.length).join(" ")) {
      problems.push(`${at}: the steps ${steps.join(", ")}, not the first ones of ${MEMBER_STEPS.join(", ")}`);
    }
    if (steps.length < before.length) {
      problems.push(`${at}: the steps ${steps.join(", ") || "none"}, and ${before.join(", ")} in a wider box`);
    }
    if (boxWidth < floor && steps.length < MEMBER_STEPS.length) {
      problems.push(`${at}: under its floor with the steps ${steps.join(", ") || "none"} alone: ${sizes}`);
    }
    if (layout !== undefined) {
      if (floor !== layout.floor) problems.push(`${at}: a floor of ${floor} px, expected ${layout.floor} px`);
      if (steps.join(" ") !== layout.steps.join(" ")) {
        problems.push(
          `${at}: the steps ${steps.join(", ") || "none"} in a box of ${boxWidth} px, expected ${layout.steps.join(", ") || "none"}`,
        );
      }

      const { machine, version, state, conditions } = layout.widths;
      const asked = [machine, version, state, ...conditions];

      Object.entries(widths).forEach(([title, shown], index) => {
        if (shown < (asked[index] ?? 0) - PIXEL) {
          problems.push(`${at}: ${title} has ${shown} px, and its cells ask for ${asked[index]} px`);
        }
      });
    }

    // Under the floor the columns keep the widths that they have at it, the last ones read above it.
    const atFloor = reads.slice(0, place).findLast((read) => Math.abs(read.boxes.boxWidth - read.boxes.floor) <= PIXEL);

    if (boxWidth < floor - PIXEL && atFloor !== undefined) {
      for (const [title, shown] of Object.entries(widths)) {
        const kept = atFloor.boxes.widths[title] ?? 0;

        if (Math.abs(shown - kept) > PIXEL) {
          problems.push(`${at}: ${title} has ${shown} px under the floor, and ${kept} px at it`);
        }
      }
    }
    for (const cut of boxes.cutMarks) {
      if (!(cut.endsWith(": stale") && steps.includes("health"))) problems.push(`${at}: ${cut} is cut`);
    }
    problems.push(
      ...boxes.severalLines.map((cell) => `${at}: ${cell} on several lines`),
      ...boxes.overlaps.map((parts) => `${at}: ${parts}`),
    );
    before = steps;
  }
  return problems;
}

/** What differs between the sections of the details of a control plane and what they must say. */
export function controlPlaneDetailsProblems(
  read: Readonly<Record<string, string>>,
  { namespace, name, sections, says, never = {} }: ExpectedControlPlaneDetails,
): string[] {
  const problems: string[] = [];
  const shown = Object.keys(read);

  if (shown.join(", ") !== sections.join(", ")) {
    problems.push(`${namespace}/${name}: the sections ${shown.join(", ")}, expected ${sections.join(", ")}`);
  }
  for (const [section, words] of Object.entries(says)) {
    for (const word of words) {
      if (!(read[section] ?? "").includes(word)) {
        problems.push(
          `${namespace}/${name}: ${section} says ${JSON.stringify(read[section] ?? "nothing")}, expected ${JSON.stringify(word)} in it`,
        );
      }
    }
  }
  for (const [section, words] of Object.entries(never)) {
    for (const word of words) {
      if ((read[section] ?? "").includes(word)) {
        problems.push(
          `${namespace}/${name}: ${section} says ${JSON.stringify(read[section])}, and ${JSON.stringify(word)} must not be in it`,
        );
      }
    }
  }
  return problems;
}

/**
 * The requests for the KubeadmConfigs and for the KubeadmConfigTemplates, of any verb, or for the definition of either by
 * its name: both hold the kubeadm configuration, and the tree alone lists them ("Safety"). Which requests are for each,
 * `kubeadmConfigRequests` and `kubeadmTemplateRequests` say.
 */
export function kubeadmConfigurationRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return [
    ...kubeadmConfigRequests(requests),
    ...kubeadmTemplateRequests(requests).filter(({ url }) => url.includes("kubeadmconfigtemplates")),
  ];
}

/**
 * The requests for the KubeadmControlPlaneTemplates that are not the one `get` of one template that the page allows:
 * every list, every watch, every other verb, a `get` of a name that is not among `opened`, and a request for the
 * definition of the kind by its name (P13, "Safety"). Which requests are for the kind, `kubeadmTemplateRequests` says,
 * whose KubeadmConfigTemplates, which the tree lists, are none of these.
 */
export function templateRequestsNotAllowed<T extends RecordedRequest>(
  requests: readonly T[],
  opened: readonly NamedControlPlane[],
): T[] {
  const allowed = new Set(
    opened.map(
      ({ namespace, name }) => `/apis/${GROUP}/v1beta2/namespaces/${namespace}/kubeadmcontrolplanetemplates/${name}`,
    ),
  );

  return kubeadmTemplateRequests(requests).filter(({ method, url }) => {
    if (!url.includes("kubeadmcontrolplanetemplates")) return false;
    if (method !== "GET" || !URL.canParse(url)) return true;

    const { pathname, search } = new URL(url);

    return search !== "" || !allowed.has(pathname.slice(pathname.indexOf("/apis/")));
  });
}
