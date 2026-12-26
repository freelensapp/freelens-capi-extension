/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the MachineDeployments at v1beta2 (SPEC-0009, "The pages and their sidebar entries", "The lists", "The
// reads", "The states that are not the happy one"): what is its own, given to the page and the list that the
// MachineDeployments and the MachineSets share (`replica-list.tsx`). Its rows are made by the cells of
// `machine-deployment-cells.ts` from a row that `machineDeploymentRowOf` computes.
//
// Beside the MachineDeployments the page reads the Clusters, the MachineSets, the Machines, the MachineHealthChecks,
// and the kinds of template of a provider that the MachineDeployments read name, each at the version of its contract
// through the definitions read by name (SPEC-0004, P3), of which the list shows nothing and the details show their
// links, and never a KubeadmConfigTemplate, whose list returns, in clear, the content of the files that the spec of
// each holds (P12). Its details are the view of one MachineDeployment over the reads of the page, which the page
// publishes while it is mounted: the panel of a MachineDeployment in the details of the host takes them when they cover
// its namespace (P13; SPEC-0004, P16).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useState } from "react";
import { machineDeploymentRowOf } from "../../common/views/context";
import { rowCells } from "../../common/views/machine-deployment-cells";
import { MACHINE_DEPLOYMENT_WORDS } from "../../common/views/words";
import { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import { MachineDeploymentDetailsDrawer } from "../details/machine-deployment-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { machineDeploymentPageKinds, machineDeploymentsKind } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, providerObjectsOf } from "./clusters-page-v1beta2";
import { head as columnHead, MessageLines } from "./kind-list";
import styles from "./machine-deployments-page.module.scss";
import { ReplicaPage } from "./replica-list";

import type { ClusterObject, KubeObjectData, MachineDeploymentObject } from "../../common/status/index";
import type {
  ContextIndex,
  ContextObjects,
  KindObjects,
  MachineDeploymentRow,
  ProviderKindObjects,
} from "../../common/views/context";
import type { MachineDeploymentRowCells } from "../../common/views/machine-deployment-cells";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { MachineDeploymentSource } from "../details/machine-deployment-details";
import type { DefinitionReads } from "../reads/definitions";
import type { MachineDeploymentPageKinds } from "../reads/page-stores";
import type { KindListModel } from "./kind-list";
import type { ReadsDetailsProps, ReplicaListSpec, ReplicaPageProps } from "./replica-list";

const {
  Component: { WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachineDeploymentsTable";

// The prefix of the test ids of the page, and that of the cells of a row, for the parts that the lists share too.
const PAGE_TEST_ID = "capi-machine-deployments";
const CELL_TEST_ID = "capi-machine-deployment";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0009, "The lists"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Replicas"), id: "replicas", sortBy: "replicas", className: styles.replicas },
  { title: head(MACHINE_DEPLOYMENT_WORDS.upToDate), id: "up-to-date", sortBy: "upToDate", className: styles.upToDate },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (SPEC-0009, "What the view reads"). The model of a MachineDeployment takes its Cluster, the
// Machines of the MachineSets that it controls, the MachineHealthChecks of its namespace and the read of the providers
// (SPEC-0003, "What it takes and returns"). The MachinePools, the ClusterClasses and the control planes, which no rule
// of its model reads, are given as not served, so that the indexes build nothing of them.
function contextObjectsOf(
  reads: ReadsState,
  kinds: MachineDeploymentPageKinds,
  deployments: KindObjects<MachineDeploymentObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: objectsOf(kinds.machineSets),
    machineDeployments: deployments,
    machinePools: NONE,
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// The reads of the page, as the details of the extension and the panel of a MachineDeployment in the details of the host
// take them (SPEC-0009, P13; SPEC-0004, P31): the MachineDeployments and the kinds of template of a provider that they
// name, with what every source gives. A view tells whose reads a mounted page publishes by its members: the
// MachineDeployments of this page are its `machineDeployments`, by which a view of one Cluster leaves these reads alone,
// and it has none of the members of the other pages, the `machines` of that of the Machines, the `machinePools` of that
// of the MachinePools and the `clusterClasses` of that of the ClusterClasses.
export class MachineDeploymentPageSource implements MachineDeploymentSource {
  readonly #model: KindListModel<MachineDeployment>;

  constructor(model: KindListModel<MachineDeployment>) {
    this.#model = model;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  // What the page reads beside its rows, as the render of the list computes it, from every MachineDeployment that the
  // page read, whatever the filter by Cluster shows of them.
  #kinds(): MachineDeploymentPageKinds {
    const { items, store, definitions } = this.#model;

    return machineDeploymentPageKinds(items as unknown as readonly KubeObjectData[], store, definitions);
  }

  clusters(): KindObjects<ClusterObject> {
    return objectsOf(this.#kinds().clusters);
  }

  machineDeployments(): KindObjects<MachineDeploymentObject> {
    const { key, store } = this.#model;

    return { key, items: store.items as unknown as readonly MachineDeploymentObject[] };
  }

  providerObjects(): ReadonlyMap<string, ProviderKindObjects> {
    return providerObjectsOf(this.#kinds().templates);
  }

  objects(): ContextObjects {
    return contextObjectsOf(this.reads, this.#kinds(), this.machineDeployments());
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  kinds(): (KindDescriptor & { readonly key: string })[] {
    const { key, store } = this.#model;

    return [{ ...machineDeploymentsKind(store), key }, ...noticeKindsOf(this.#kinds(), store)];
  }
}

// The details over the list, the view of one MachineDeployment over the reads of the page, which the page publishes
// while it is mounted (SPEC-0009, P13; SPEC-0004, P16, P31): the list mounts this component with itself, whether the
// details are open or closed.
const Details = observer(({ model, ...props }: ReadsDetailsProps<MachineDeployment>) => {
  const [source] = useState(() => new MachineDeploymentPageSource(model));

  useEffect(() => publishPageSource(source), [source]);

  return <MachineDeploymentDetailsDrawer {...props} page={source} />;
});

// The up-to-date Machines of the desired (SPEC-0009, P2), and in the tooltip what the status model returns of those
// that are not: an activity under its own word, with the lines of the message that it carries, the message of the
// current MachineSet under its words, or a sentence alone. With nothing to say the cell gives the host no tooltip.
function UpToDateView({ cell }: { cell: MachineDeploymentRowCells["upToDate"] }) {
  const tooltip =
    cell.tooltip.length === 0 ? undefined : (
      <div className={styles.tooltip}>
        {cell.tooltip.map((part, index) => (
          <div key={`part-${index}`}>
            {part.head === undefined ? null : <div>{part.head}</div>}
            <MessageLines lines={part.lines} />
          </div>
        ))}
      </div>
    );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={`${CELL_TEST_ID}-up-to-date`}>
      {cell.text}
    </WithTooltip>
  );
}

const MACHINE_DEPLOYMENTS: ReplicaListSpec<
  MachineDeployment,
  MachineDeploymentPageKinds,
  MachineDeploymentRow,
  MachineDeploymentRowCells
> = {
  model: MachineDeployment,
  definition: "machinedeployments.cluster.x-k8s.io",
  noun: "MachineDeployments",
  // "Machine Deployments", the title of the sidebar entry too (SPEC-0009, "The pages and their sidebar entries").
  title: MachineDeployment.crd.title,
  tableId: TABLE_ID,
  pageTestId: PAGE_TEST_ID,
  cellTestId: CELL_TEST_ID,
  nameAttribute: "data-capi-machine-deployment",
  classes: styles,
  columns: COLUMNS,
  own: {
    // By its pair, as the Replicas (P6).
    upToDate: {
      view: (cells) => <UpToDateView cell={cells.upToDate} />,
      sort: (cells) => [...cells.upToDate.sort],
    },
  },
  rowsKind: machineDeploymentsKind,
  kindsOf: machineDeploymentPageKinds,
  contextOf: contextObjectsOf,
  rowOf: (index, deployment, now, memo) =>
    machineDeploymentRowOf(index, deployment as unknown as MachineDeploymentObject, now, memo),
  cellsOf: rowCells,
  details: { from: "reads", Drawer: Details },
};

export type MachineDeploymentsPageProps = ReplicaPageProps;

// The page of the MachineDeployments.
export const MachineDeploymentsPage = observer((props: MachineDeploymentsPageProps) => (
  <ReplicaPage {...props} spec={MACHINE_DEPLOYMENTS} />
));
