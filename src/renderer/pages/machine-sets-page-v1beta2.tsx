/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the MachineSets at v1beta2 (SPEC-0009, "The pages and their sidebar entries", "The lists", "The reads",
// "The states that are not the happy one"): what is its own, given to the page and the list that the MachineDeployments
// and the MachineSets share (`replica-list.tsx`). Its rows are made by the cells of `machine-set-cells.ts` from a row
// that `machineSetRowOf` computes: beside the columns of the MachineDeployments but the Up to date, the
// MachineDeployment that controls the MachineSet and its Revision, with the word Current or Old (P4).
//
// Beside the MachineSets the page reads the Clusters, the MachineDeployments, the Machines, the MachineHealthChecks,
// and the kinds of template of a provider that the MachineSets read name, each at the version of its contract through
// the definitions read by name (SPEC-0004, P3), of which the list shows nothing and the details show their links, and
// never a KubeadmConfigTemplate, whose list returns, in clear, the content of the files that the spec of each holds
// (P12). Its details are the view of one MachineSet over the reads of the page, which the page publishes while it is
// mounted: the panel of a MachineSet in the details of the host takes them when they cover its namespace (P13;
// SPEC-0004, P16).

import { observer } from "mobx-react";
import { machineSetRowOf } from "../../common/views/context";
import { rowCells } from "../../common/views/machine-set-cells";
import { MachineSet } from "../api/machine-set/machine-set-v1beta2";
import { MachineSetDetailsDrawer } from "../details/machine-set-details-drawer";
import { machineSetPageKinds, machineSetsKind } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { objectsOf } from "./clusters-page-v1beta2";
import { head as columnHead, LinesCellView, ReferenceCellView, TooltipLines } from "./kind-list";
import styles from "./machine-sets-page.module.scss";
import { ReplicaPage, ReplicaPageSource, replicaDetailsOf } from "./replica-list";

import type { MachineSetObject } from "../../common/status/index";
import type { ContextObjects, KindObjects, MachineSetRow } from "../../common/views/context";
import type { MachineSetRowCells, OwnerCell } from "../../common/views/machine-set-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { MachineSetSource } from "../details/machine-set-details";
import type { MachineSetPageKinds } from "../reads/page-stores";
import type { KindListModel } from "./kind-list";
import type { ReplicaListSpec, ReplicaPageProps } from "./replica-list";

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachineSetsTable";

// The prefix of the test ids of the page, and that of the cells of a row, for the parts that the lists share too.
const PAGE_TEST_ID = "capi-machine-sets";
const CELL_TEST_ID = "capi-machine-set";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0009, "The lists"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  {
    title: head("MachineDeployment"),
    id: "machine-deployment",
    sortBy: "machineDeployment",
    className: styles.machineDeployment,
  },
  { title: head("Revision"), id: "revision", sortBy: "revision", className: styles.revision },
  { title: head("Replicas"), id: "replicas", sortBy: "replicas", className: styles.replicas },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (SPEC-0009, "What the view reads"). The model of a MachineSet takes its Cluster, the Machines
// that it controls, the MachineHealthChecks of its namespace and the read of the providers (SPEC-0003, "What it takes
// and returns"); the MachineDeployments give the row its owner and its revision (P4), and are no input of the model.
// The MachinePools, the ClusterClasses and the control planes, which no rule of its model reads, are given as not
// served, so that the indexes build nothing of them.
function contextObjectsOf(
  reads: ReadsState,
  kinds: MachineSetPageKinds,
  sets: KindObjects<MachineSetObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: sets,
    machineDeployments: objectsOf(kinds.machineDeployments),
    machinePools: NONE,
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// The MachineDeployment of a MachineSet (SPEC-0009, P4, P11): a link that opens its details on the page of the
// MachineDeployments (SPEC-0004, P6), or text, Stand-alone among them, with the whole name and why in the tooltip.
function MachineDeploymentView({ cell, open }: { cell: OwnerCell; open: () => void }) {
  const tooltip = (
    <div className={styles.tooltip}>
      <TooltipLines lines={cell.tooltip} />
    </div>
  );

  return (
    <ReferenceCellView
      cell={{ text: cell.text, link: cell.link, tooltip }}
      open={open}
      testId={`${CELL_TEST_ID}-machine-deployment`}
      classes={styles}
    />
  );
}

// The reads of the page (`ReplicaPageSource`), with the MachineSets as its `machineSets`, by which a view of one
// MachineSet knows them: it has no `machineDeployments`, the member of the page of the MachineDeployments, though it
// reads that kind for the owner of each MachineSet, and none of those of the other pages.
export class MachineSetPageSource
  extends ReplicaPageSource<MachineSet, MachineSetPageKinds>
  implements MachineSetSource
{
  constructor(model: KindListModel<MachineSet>) {
    super(model, MACHINE_SETS);
  }

  machineSets(): KindObjects<MachineSetObject> {
    return this.rows();
  }
}

const MACHINE_SETS: ReplicaListSpec<MachineSet, MachineSetPageKinds, MachineSetRow, MachineSetRowCells> = {
  model: MachineSet,
  definition: "machinesets.cluster.x-k8s.io",
  noun: "MachineSets",
  // "Machine Sets", the title of the sidebar entry too (SPEC-0009, "The pages and their sidebar entries").
  title: MachineSet.crd.title,
  tableId: TABLE_ID,
  pageTestId: PAGE_TEST_ID,
  cellTestId: CELL_TEST_ID,
  nameAttribute: "data-capi-machine-set",
  classes: styles,
  columns: COLUMNS,
  own: {
    machineDeployment: {
      view: ({ machineDeployment }, { namespace, doors }) => (
        <MachineDeploymentView
          cell={machineDeployment}
          open={() => doors.openMachineDeployment(namespace, machineDeployment.text)}
        />
      ),
      sort: ({ machineDeployment }) => machineDeployment.sort,
    },
    // The highest first (P4).
    revision: {
      view: ({ revision }) => <LinesCellView cell={revision} testId={`${CELL_TEST_ID}-revision`} classes={styles} />,
      sort: ({ revision }) => revision.sort,
    },
  },
  rowsKind: machineSetsKind,
  kindsOf: machineSetPageKinds,
  contextOf: contextObjectsOf,
  rowOf: (index, set, now, memo) => machineSetRowOf(index, set as unknown as MachineSetObject, now, memo),
  cellsOf: rowCells,
  details: replicaDetailsOf((model) => new MachineSetPageSource(model), MachineSetDetailsDrawer),
};

export type MachineSetsPageProps = ReplicaPageProps;

// The page of the MachineSets.
export const MachineSetsPage = observer((props: MachineSetsPageProps) => (
  <ReplicaPage {...props} spec={MACHINE_SETS} />
));
