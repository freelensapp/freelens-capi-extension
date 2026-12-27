/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a provider after its Summary (SPEC-0016, "The details", 2 to 6): Controller, Install and
// upgrade, once for each object of the operator, Inventory, Kinds and Clusters, over the pure functions of
// `src/common/views/provider-details.ts`. Each is a component inside an error boundary of its own, and makes its data
// there, so that what throws takes its section alone. No object of the operator nor of the inventory opens in the details
// of the host: each is text with a copy control, but a Deployment, which is a link (P10).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useRef } from "react";
import { detailsAddressOf } from "../../common/views/details-address";
import {
  clustersSectionOf,
  controllerSectionOf,
  installSectionsOf,
  inventorySectionOf,
  kindsSectionOf,
} from "../../common/views/provider-details";
import { PROVIDER_DETAILS_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { MarkView } from "../components/marks";
import { Words } from "../pages/provider-parts";
import { providerDeploymentLink } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { ConditionsView, ConditionValue, Pending, Section, Since, TextButton } from "./cluster-details-v1beta2";
import { NO_LINKS } from "./kind-details-drawer";
import { CopyButton, selectContent, TableBox } from "./reference-sections";

import type { ReactElement, ReactNode } from "react";

import type { ServedReads } from "../../common/views/provider-cells";
import type { InstallCondition, InstallSection } from "../../common/views/provider-details";
import type { ProviderOperatorObject, ProviderRow } from "../../common/views/provider-rows";
import type { ViewHost } from "./cluster-details-v1beta2";

const {
  Component: { DrawerItem, DrawerTitle, KubeObjectAge, MaybeLink, Table, TableCell, TableHead, TableRow },
  Navigation,
} = Renderer;

const TEST_IDS = "capi-provider-details";
const WORDS = PROVIDER_DETAILS_WORDS;

// A field that an object leaves out, in a cell of a table, which is never empty.
const ABSENT = "-";

// How many Clusters the section draws before their table scrolls in its own box ("The details", 6).
const CLUSTERS_SHOWN = 20;

export interface ProviderSectionsProps {
  readonly row: ProviderRow;
  // How the page read the Clusters and the Machines, for the section Clusters.
  readonly served: ServedReads;
  readonly host: Pick<ViewHost, "openCluster" | "openPage">;
}

// Why a section has no row, a line for each reason.
function None({ lines, testId }: { lines: readonly string[]; testId: string }) {
  return (
    <div className={styles.note} data-testid={`${testId}-none`}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

// The text of an object that no link opens, with its copy control, which selects the text where the frame has no
// clipboard (P10).
function CopiedText({ text }: { text: string }) {
  const value = useRef<HTMLSpanElement>(null);
  const select = () => selectContent(value.current);

  return (
    <>
      <span ref={value} className={styles.annotation}>
        <Breakable text={text} />
      </span>
      <CopyButton text={text} label={`Copy ${text}`} select={select} testId={`${TEST_IDS}-copy`} />
    </>
  );
}

// A column of a table of a section: its title, and the class that gives its width.
interface Column {
  readonly title: string;
  readonly className: string;
}

const DEPLOYMENT_COLUMNS: readonly Column[] = [
  { title: "Name", className: styles.wide },
  { title: "Namespace", className: styles.middle },
  { title: "Available", className: styles.wide },
  { title: "Available replicas", className: styles.middle },
];

const INVENTORY_COLUMNS: readonly Column[] = [
  { title: "Name", className: styles.wide },
  { title: "Namespace", className: styles.middle },
  { title: "Type", className: styles.wide },
  { title: "Provider name", className: styles.middle },
  { title: "Version", className: styles.narrow },
  { title: "Age", className: styles.narrow },
];

const KIND_COLUMNS: readonly Column[] = [
  { title: "Kind", className: styles.wide },
  { title: "Group", className: styles.wide },
  { title: "Served versions", className: styles.middle },
  { title: "Storage version", className: styles.narrow },
  { title: "Contract", className: styles.middle },
];

const CLUSTER_COLUMNS: readonly Column[] = [
  { title: "Name", className: styles.wide },
  { title: "Namespace", className: styles.wide },
];

// A row of such a table, with its cells in the order of the columns. It is called, never drawn as a component: the Table
// of the host draws the elements `TableRow` that it is given and nothing of a component around one (AGENTS.md, "Rules
// That Fail Silently"). The host lays out a cell as a flexible box, in which the parts of a name that may break would
// stand as columns, so each cell is one element.
function tableRowOf(
  columns: readonly Column[],
  key: string,
  testId: string,
  cells: readonly ReactNode[],
): ReactElement {
  return (
    <TableRow key={key} data-testid={testId}>
      {columns.map(({ title, className }, index) => (
        <TableCell key={title} className={className}>
          <div className={styles.partLines}>{cells[index]}</div>
        </TableCell>
      ))}
    </TableRow>
  );
}

// The table of a section, in the box that scrolls sideways alone under the floor of the table.
function SectionTable({
  label,
  testId,
  columns,
  className,
  rows,
}: {
  label: string;
  testId: string;
  columns: readonly Column[];
  className?: string;
  rows: readonly ReactElement[];
}) {
  return (
    <TableBox label={label} testIds={testId}>
      <Table
        className={[styles.table, styles.providerRows, className].filter(Boolean).join(" ")}
        scrollable={false}
        data-testid={`${testId}-table`}
      >
        <TableHead flat sticky={false}>
          {columns.map(({ title, className: column }) => (
            <TableCell key={title} className={column}>
              {title}
            </TableCell>
          ))}
        </TableHead>
        {rows}
      </Table>
    </TableBox>
  );
}

// Controller (2; P10): the Deployments, each a link to its details of the host, where its Pods and its logs are, and the
// line of the overview where they and the operator disagree (SPEC-0006, P10). Its test id is not that of the mark
// Controller of the Summary.
function ControllerSectionView({ row }: { row: ProviderRow }) {
  const { deployments, none, disagree } = controllerSectionOf(row);
  const testId = `${TEST_IDS}-deployments`;

  return (
    <div data-testid={testId}>
      <DrawerTitle>Controller</DrawerTitle>
      {deployments.length === 0 ? (
        <None lines={none} testId={testId} />
      ) : (
        <SectionTable
          label="Controller"
          testId={testId}
          columns={DEPLOYMENT_COLUMNS}
          rows={deployments.map((deployment) =>
            tableRowOf(
              DEPLOYMENT_COLUMNS,
              detailsAddressOf(deployment.namespace, deployment.name),
              `${TEST_IDS}-deployment`,
              [
                <MaybeLink
                  key="name"
                  to={Navigation.getDetailsUrl(providerDeploymentLink(deployment))}
                  onClick={(event) => event.stopPropagation()}
                >
                  <Breakable text={deployment.name} />
                </MaybeLink>,
                <Breakable key="namespace" text={deployment.namespace} />,
                <span key="available">
                  <Breakable text={deployment.available} />
                  <Since since={deployment.since} />
                </span>,
                deployment.replicas,
              ],
            ),
          )}
        />
      )}
      {disagree === undefined ? null : (
        <div className={styles.remark} data-testid={`${testId}-disagree`}>
          {disagree}
        </div>
      )}
    </div>
  );
}

// One of the four conditions of the operator (P7): the condition where it is written, with the lines beside it, or the
// line in its place. Its message names no object that a view of the extension opens.
function InstallConditionRow({ condition }: { condition: InstallCondition }) {
  const { name, view, remarks, tooltip } = condition;

  return (
    <DrawerItem
      name={<Words text={name} tooltip={tooltip} testId={`${TEST_IDS}-condition-name`} />}
      className={styles.condition}
      data-testid={`${TEST_IDS}-condition`}
    >
      {view === undefined ? null : <ConditionValue view={view} links={NO_LINKS} />}
      {remarks.map((remark) => (
        <div key={remark} className={view === undefined ? undefined : styles.remark}>
          {remark}
        </div>
      ))}
    </DrawerItem>
  );
}

// The settings of the closed list of P9, a row for each, with a copy control for each object that is text (P10). The
// cluster may write one name twice, so the key of a line holds its place too.
function OptionsView({ options }: Pick<InstallSection, "options">) {
  if (options.length === 0) return null;
  return (
    <>
      <DrawerTitle size="sub-title">Settings</DrawerTitle>
      {options.map(({ id, name, lines, copy }) => (
        <DrawerItem key={id} name={name} data-testid={`${TEST_IDS}-setting`}>
          {lines.map((line, index) => (
            <div key={`${index}-${line}`} className={styles.annotation}>
              {copy ? <CopiedText text={line} /> : line}
            </div>
          ))}
        </DrawerItem>
      ))}
    </>
  );
}

// Install and upgrade (3; P7, P9) of one object of the operator, which the title names where there are two.
function InstallSectionView({ row, object }: { row: ProviderRow; object: ProviderOperatorObject }) {
  return installSectionsOf({ ...row, operators: [object] }).map((section) => (
    <div key={section.object} data-testid={`${TEST_IDS}-install`}>
      <DrawerTitle>
        {row.operators.length === 1 ? "Install and upgrade" : `Install and upgrade: ${section.object}`}
      </DrawerTitle>
      <DrawerItem name="Object" data-testid={`${TEST_IDS}-install-object`}>
        <CopiedText text={section.object} />
      </DrawerItem>
      <DrawerItem name={WORDS.installed} data-testid={`${TEST_IDS}-installed`}>
        {section.installed}
      </DrawerItem>
      <DrawerItem name={WORDS.wanted}>
        <Words text={section.wanted.text} tooltip={section.wanted.tooltip} testId={`${TEST_IDS}-wanted`} />
      </DrawerItem>
      {section.generation === undefined ? null : (
        <DrawerItem name="Generation" data-testid={`${TEST_IDS}-generation`}>
          <MarkView mark={{ word: "stale", tone: "vague" }} />
          {` ${section.generation}`}
        </DrawerItem>
      )}
      {section.unwritten === undefined ? (
        section.conditions.map((condition) => <InstallConditionRow key={condition.type} condition={condition} />)
      ) : (
        <div className={styles.note} data-testid={`${TEST_IDS}-unwritten`}>
          {section.unwritten}
        </div>
      )}
      {section.others.length === 0 ? null : <ConditionsView conditions={section.others} links={NO_LINKS} />}
      <OptionsView options={section.options} />
    </div>
  ));
}

// Inventory (4; P10): the entries of clusterctl, with the namespace that an entry watches where it is set.
function InventorySectionView({ row }: { row: ProviderRow }) {
  const { entries, none } = inventorySectionOf(row);
  const testId = `${TEST_IDS}-inventory`;

  return (
    <div data-testid={testId}>
      <DrawerTitle>Inventory</DrawerTitle>
      {entries.length === 0 ? (
        <None lines={none} testId={testId} />
      ) : (
        <SectionTable
          label="Inventory"
          testId={testId}
          columns={INVENTORY_COLUMNS}
          className={styles.providerInventory}
          rows={entries.map(({ namespace, name, type, providerName, version, watchedNamespace, createdAt }) =>
            tableRowOf(INVENTORY_COLUMNS, detailsAddressOf(namespace, name), `${TEST_IDS}-entry`, [
              <CopiedText key="name" text={name} />,
              <span key="namespace">
                <Breakable text={namespace} />
                {watchedNamespace === undefined ? null : (
                  <Words
                    text={`${WORDS.watchedNamespace} ${watchedNamespace}`}
                    tooltip={WORDS.watchedNamespaceNote}
                    testId={`${TEST_IDS}-watched-namespace`}
                  />
                )}
              </span>,
              <Breakable key="type" text={type ?? ABSENT} />,
              <Breakable key="provider-name" text={providerName ?? ABSENT} />,
              <Breakable key="version" text={version ?? ABSENT} />,
              createdAt === undefined ? (
                ABSENT
              ) : (
                <KubeObjectAge key="age" object={{ metadata: { creationTimestamp: createdAt } }} />
              ),
            ]),
          )}
        />
      )}
    </div>
  );
}

// Kinds (5; P8): the definitions that carry the label; a kind with a page of the extension opens it (P14).
function KindsSectionView({ row, openPage }: { row: ProviderRow; openPage: ViewHost["openPage"] }) {
  const { kinds, none } = kindsSectionOf(row);
  const testId = `${TEST_IDS}-kinds`;

  return (
    <div data-testid={testId}>
      <DrawerTitle>Kinds</DrawerTitle>
      {kinds.length === 0 ? (
        <None lines={none} testId={testId} />
      ) : (
        <SectionTable
          label="Kinds"
          testId={testId}
          columns={KIND_COLUMNS}
          className={styles.providerKinds}
          rows={kinds.map(({ kind, group, served, storage, contract, page }) =>
            tableRowOf(KIND_COLUMNS, `${group}/${kind}`, `${TEST_IDS}-kind`, [
              page === undefined ? (
                <Breakable key="kind" text={kind} />
              ) : (
                <TextButton key="kind" onOpen={() => openPage(page)} opens={`page:${page}`}>
                  <Breakable text={kind} />
                </TextButton>
              ),
              <Breakable key="group" text={group} />,
              served,
              storage,
              <Words
                key="contract"
                text={contract.text}
                tooltip={contract.tooltip}
                testId={`${TEST_IDS}-kind-contract`}
              />,
            ]),
          )}
        />
      )}
    </div>
  );
}

function ClustersContent({ row, served, host, testId }: ProviderSectionsProps & { testId: string }) {
  const section = clustersSectionOf(row, served);

  switch (section.state) {
    case "pending":
      return <Pending />;
    case "every":
      return (
        <TextButton onOpen={() => host.openPage("clusters")} opens="page" testId={`${TEST_IDS}-every-cluster`}>
          {WORDS.everyCluster}
        </TextButton>
      );
    case "none":
      return <None lines={[section.text, ...section.why]} testId={testId} />;
    case "served":
      return (
        <div className={section.clusters.length > CLUSTERS_SHOWN ? styles.longRows : undefined}>
          <SectionTable
            label="Clusters"
            testId={testId}
            columns={CLUSTER_COLUMNS}
            rows={section.clusters.map(({ namespace, name }) => {
              const address = detailsAddressOf(namespace, name);

              return tableRowOf(CLUSTER_COLUMNS, address, `${TEST_IDS}-cluster`, [
                <TextButton key="name" onOpen={() => host.openCluster(namespace, name)} opens={`cluster:${address}`}>
                  <Breakable text={name} />
                </TextButton>,
                <Breakable key="namespace" text={namespace} />,
              ]);
            })}
          />
        </div>
      );
  }
}

// Clusters (6; P11, P14): those that the provider serves in the namespaces selected, every Cluster for the core, or why
// none is counted, in the words of the column.
function ClustersSectionView(props: ProviderSectionsProps) {
  const testId = `${TEST_IDS}-clusters`;

  return (
    <div data-testid={testId}>
      <DrawerTitle>Clusters</DrawerTitle>
      <ClustersContent {...props} testId={testId} />
    </div>
  );
}

export const ProviderSections = observer(({ row, served, host }: ProviderSectionsProps) => {
  // What every section is made of, so that one that failed is drawn again as soon as any of it changes. It is not the
  // data of the section, which is made inside the boundary and may be what throws.
  const resetKey = JSON.stringify([row, served]);

  return (
    <>
      <Section resetKey={resetKey}>
        <ControllerSectionView row={row} />
      </Section>
      {row.operators.map((object) => (
        <Section key={`${object.kind}/${object.namespace}/${object.name}`} resetKey={resetKey}>
          <InstallSectionView row={row} object={object} />
        </Section>
      ))}
      <Section resetKey={resetKey}>
        <InventorySectionView row={row} />
      </Section>
      <Section resetKey={resetKey}>
        <KindsSectionView row={row} openPage={host.openPage} />
      </Section>
      <Section resetKey={resetKey}>
        <ClustersSectionView row={row} served={served} host={host} />
      </Section>
    </>
  );
});
