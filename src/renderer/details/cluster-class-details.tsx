/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterClass (SPEC-0012, "The details of a ClusterClass", P7), in three places:
//
// - the details of the extension, which a row of the page of the ClusterClasses opens: the `Drawer` of the host that
//   the page renders over its list, with the metadata of the host first (SPEC-0004, P6, P32), under the line of the
//   newest Warning of the class and with its events last (SPEC-0017, P1);
// - the panel in the details of the host, registered with `kubeObjectDetailItems` at priority 250, after the metadata
//   of the host, without them and without the events (SPEC-0004, P16; SPEC-0017, P7);
// - the details of the node of the class in the tree of a Cluster, after the metadata and the place of the node
//   (SPEC-0005, P17), whose drawer draws the events.
//
// The sections that are the class's are one content in the three, `ClusterClassSections`, from the pure functions of
// `src/common/views/cluster-class-details.ts`: Status, Clusters, Kubernetes versions, Infrastructure, Control plane,
// Workers, Availability gates, Variables, Patches and Conditions, each left out when it has nothing to show and inside
// an error boundary of its own, keyed by the version of the class. What differs is what the caller gives: the Clusters
// that it counted, those of the namespaces read or the one of the tree, the doors of that section, none in the tree,
// and how a template is drawn (P8): from the page and from the panel, one of a provider that the view read is a link to
// the details of the host, and a KubeadmControlPlaneTemplate a button to its details on the page of the control planes,
// of which nothing is read here; in the tree one that the tree holds is a button to its node; any other is text, with
// why.
//
// Of a variable and of a patch the sections show what `variable-names.ts` read, and nothing else (P1): their two tables
// scroll sideways in a box of their own when the drawer is narrower than what their columns give (P16).
//
// A view of one ClusterClass takes its class, its Clusters and the templates of the providers from the reads of the
// page of the ClusterClasses when that page reads the namespace of the class and follows every kind that it reads
// (SPEC-0004, P19, P34), and otherwise reads them through stores of its own (P14). It evaluates the model with the time
// of each render, and again at the earliest time that a result names. A class that is not there any more keeps what its
// details showed, and says so.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import {
  classTemplateKey,
  classTemplateReadOf,
  clusterClassDetailsOf,
  PATCH_COLUMNS,
  VARIABLE_COLUMNS,
} from "../../common/views/cluster-class-details";
import { readFailuresOf } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { clusterClassRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, extensionOfHandler } from "../../common/views/details-address";
import { conditionCheckText } from "../../common/views/health-check-forms";
import { nextChangeOf } from "../../common/views/next-change";
import { clusterClassStatusSection } from "../../common/views/node-details";
import { metadataOf, textOf, versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { countReadOf, readOnceAt } from "../../common/views/read-state";
import { CONTROL_PLANE_TEMPLATE, classTemplateRuleOf } from "../../common/views/references";
import { templateRows } from "../../common/views/replica-sections";
import { CLUSTER_CLASS_WORDS, REPLICA_WORDS, CLUSTER_CLASS_DETAIL_WORDS as WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { MarkView } from "../components/marks";
import { CLUSTER_CLASS_VIEW_KINDS, ClusterNamespaceRead } from "../reads/cluster-namespace-read";
import { mountedPageSource, readsNamespace } from "../reads/cluster-source";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { ConditionsView, Pending, Section, TextButton, ViewState, viewHostOf } from "./cluster-details-v1beta2";
import { ObjectEvents } from "./events-section";
import { NO_LINKS } from "./kind-details-drawer";
import { NodeStatusView } from "./node-status";
import { duration, MetadataView, useClock } from "./reference-sections";
import { TemplateRowsView, Words } from "./replica-sections";
import { TableBox } from "./table-box";
import { TemplateButton, templateDoorOf } from "./template-door";

import type { ReactElement, ReactNode } from "react";

import type { ClusterClassObject, KubeObjectData } from "../../common/status/index";
import type {
  AppliesToLine,
  ClassClustersSection,
  ClassHealthCheck,
  ClassPatchRow,
  ClassTemplate,
  ClassTemplateObjects,
  ClassTemplateRead,
  ClassTemplateReference,
  ClassVariableGroup,
  ClassVariableRow,
  ClusterClassDetails,
  ControlPlaneClassView,
  NamedTemplate,
  TextWithNote,
  TopologyReason,
  WorkerClassView,
} from "../../common/views/cluster-class-details";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ClusterClassRow, KindObjects } from "../../common/views/context";
import type { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost, ViewKindWords } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary, MaybeLink, Table, TableCell, TableHead, TableRow, WithTooltip },
  Navigation,
} = Renderer;

// What the states of a view of one ClusterClass say of its kind (SPEC-0004, P25; DESIGN.md, "Words"), with the
// permission that a read of the ClusterClasses of a namespace takes (SPEC-0001, R6.4). A class that is not there, and
// one that was not read, say it in the words of the row Class of the section Topology of a Cluster, whose reader comes
// here from it (SPEC-0012, "The states that are not the happy one").
const CLUSTER_CLASS_VIEW: ViewKindWords = {
  kind: "ClusterClass",
  plural: "ClusterClasses",
  permission: "get, list and watch on clusterclasses of cluster.x-k8s.io",
  notFoundIn: CLUSTER_CLASS_WORDS.notFoundIn,
  notRead: REPLICA_WORDS.notRead,
};

// What begins the test ids of the sections of a class; the Status and the Conditions keep those of every details, and the
// view has the one that every kind gives its own, that of the drawer of its page with `-view` after it.
const TEST_IDS = "capi-class-details";

type Template = ClassTemplate | undefined;
type RenderTemplate = (template: ClassTemplate) => ReactNode;

// What the sections of a class name, as the place that shows them opens it.
export interface ClusterClassLinks {
  readonly messages: MessageLinks;
  // How a template is drawn: a link, a button, or text with why (P8).
  readonly renderTemplate: RenderTemplate;
  // The doors of the section Clusters; none in the tree, which has no button (P7).
  readonly openCluster?: (namespace: string, name: string) => void;
  readonly openClustersOfClass?: () => void;
}

export interface ClusterClassSectionsProps {
  readonly row: ClusterClassRow;
  readonly countedIn: "reads" | "tree";
  // The time at which the row was evaluated.
  readonly now: number;
  readonly links: ClusterClassLinks;
  readonly providers: ProvidersOfNode;
  // The refresh of the ClusterClasses that failed, which the page and the panel say in the Status.
  readonly reads?: readonly ReadFailureView[];
}

// The parts of the rows

// A row of a section, left out when it has nothing to show.
function Row({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    <DrawerItem name={name} data-testid={`${TEST_IDS}-${id}`}>
      {children}
    </DrawerItem>
  );
}

function Noted({ value: { text, tooltip }, testId }: { value: TextWithNote; testId?: string }) {
  return <Words text={text} lines={tooltip} testId={testId} />;
}

// The kind and the name of a template, in words; an inline one has no name.
function templateWords(template: ClassTemplate): string {
  return template.form === "reference" ? `${template.kind} ${template.name}` : `${template.kind}, inline`;
}

// The version of a template, as the class writes it, for the tooltip.
function templateVersion({ apiVersion }: ClassTemplate): readonly string[] {
  return apiVersion === undefined || apiVersion === "" ? [] : [apiVersion];
}

// A template as text, with its version and why it opens nothing in the tooltip (P8).
function TemplateText({ template, why = [] }: { template: ClassTemplate; why?: readonly string[] }) {
  return (
    <Words
      text={templateWords(template)}
      lines={[...templateVersion(template), ...why]}
      testId={`${TEST_IDS}-template-text`}
    />
  );
}

// A template as the caller draws it.
function TemplateOf({ template, render }: { template: ClassTemplate; render: RenderTemplate }) {
  return <span data-testid={`${TEST_IDS}-template`}>{render(template)}</span>;
}

function TemplateRow({
  id,
  name,
  template,
  render,
}: {
  id: string;
  name: string;
  template: Template;
  render: RenderTemplate;
}) {
  return template === undefined ? null : (
    <Row id={id} name={name}>
      <TemplateOf template={template} render={render} />
    </Row>
  );
}

function NameTemplateRow({ id, text, note }: { id: string; text: string | undefined; note: string }) {
  return text === undefined ? null : (
    <Row id={id} name={WORDS.nameTemplate}>
      <Words text={text} lines={[note]} />
    </Row>
  );
}

// The section Clusters ("The details", 3)

// A reason for which a topology is not reconciled, in the tone that the model gives its weight, with its count and the
// Clusters that the model names, each a button to its details where the caller opens them.
function ReasonView({
  reason: { reason, count, tone, clusters, more },
  openCluster,
}: {
  reason: TopologyReason;
  openCluster: ClusterClassLinks["openCluster"];
}) {
  return (
    <span data-testid={`${TEST_IDS}-topology-reason`}>
      <MarkView mark={{ word: reason, tone }} />
      {` ${count}`}
      {clusters.length === 0 ? null : (
        <>
          {" ("}
          {clusters.map(({ namespace, name }, index) => (
            <span key={detailsAddressOf(namespace, name)}>
              {index === 0 ? "" : ", "}
              {openCluster === undefined ? (
                name
              ) : (
                <TextButton
                  onOpen={() => openCluster(namespace, name)}
                  opens={`cluster:${detailsAddressOf(namespace, name)}`}
                >
                  {name}
                </TextButton>
              )}
            </span>
          ))}
          {more === 0 ? "" : `, ${WORDS.more(more)}`}
          {")"}
        </>
      )}
    </span>
  );
}

function TopologyValue({
  topology: { reconciled, not, reasons, unknown },
  openCluster,
}: {
  topology: ClassClustersSection["topology"];
  openCluster: ClusterClassLinks["openCluster"];
}) {
  return (
    <>
      {`${reconciled} ${WORDS.reconciled}`}
      {not === 0 ? null : (
        <>
          {`; ${not} ${WORDS.notReconciled}: `}
          {reasons.map((reason, index) => (
            <span key={reason.reason}>
              {index === 0 ? "" : ", "}
              <ReasonView reason={reason} openCluster={openCluster} />
            </span>
          ))}
        </>
      )}
      {unknown === 0 ? null : `; ${unknown} ${WORDS.unknown}`}
    </>
  );
}

function ClustersView({
  clusters,
  waits,
  address,
  links: { openCluster, openClustersOfClass },
}: {
  clusters: ClassClustersSection;
  // The status of the Cluster of a tree still waits for an input: the spinner in the place of the counts by health.
  waits: boolean;
  // The address of the class, by which the page of the Clusters filters its rows (P4).
  address: string;
  links: ClusterClassLinks;
}) {
  const { state, why, count, health, label, versionsAsked, topology, where, namespaces } = clusters;
  // A line that names the first three namespaces alone has every one in its tooltip (P4): the lines are blocks, since the
  // host draws a text with a tooltip as one, which HTML allows in no paragraph.
  const said = (line: string) => (line === namespaces?.line ? <Words text={line} lines={[namespaces.every]} /> : line);

  return (
    <div data-testid={`${TEST_IDS}-clusters`}>
      <DrawerTitle>Clusters</DrawerTitle>
      <Row id="use-it" name={WORDS.useIt}>
        {state === "pending" ? (
          <Pending />
        ) : state === "not-read" ? (
          <>
            {REPLICA_WORDS.notRead}
            {why.map((line, index) => (
              <div key={`why-${index}`} className={styles.remark} data-testid={`${TEST_IDS}-clusters-why`}>
                {said(line)}
              </div>
            ))}
          </>
        ) : state === "none" ? (
          count
        ) : (
          <>
            {openClustersOfClass === undefined ? (
              count
            ) : (
              <TextButton
                onOpen={openClustersOfClass}
                opens={`class:${address}`}
                testId={`${TEST_IDS}-open-clusters`}
                label={label}
              >
                {count}
              </TextButton>
            )}
            {": "}
            {waits || health === undefined ? <Pending /> : health}
          </>
        )}
        {where.map((line, index) => (
          <div key={`where-${index}`} className={styles.remark} data-testid={`${TEST_IDS}-counted-where`}>
            {said(line)}
          </div>
        ))}
      </Row>
      {state !== "counted" ? null : (
        <>
          {versionsAsked.length === 0 ? null : (
            <Row id="versions-asked" name={WORDS.versionsAsked}>
              {versionsAsked.map(({ version, count: asked }) => `${version}: ${asked}`).join(", ")}
            </Row>
          )}
          <Row id="topology" name={WORDS.topology}>
            <TopologyValue topology={topology} openCluster={openCluster} />
          </Row>
        </>
      )}
    </div>
  );
}

// Kubernetes versions ("The details", 4)

// The handler that makes the upgrade plan, as the class writes it: a button to the details of its ExtensionConfig, the
// part after the dot, when the text is two DNS labels joined by one, with no read of it, since those details say when
// it is not there; else text (SPEC-0015, P13). The same in the tree, of which an ExtensionConfig is no node.
function PlanFrom({ handler, open }: { handler: string; open: MessageLinks["openExtensionConfig"] }) {
  const extension = extensionOfHandler(handler);

  if (extension === undefined || open === undefined) return <Breakable text={handler} />;
  return (
    <TextButton
      onOpen={() => open(extension)}
      opens={`runtime-extension:${extension}`}
      testId={`${TEST_IDS}-open-extension`}
    >
      <Breakable text={handler} />
    </TextButton>
  );
}

function VersionsView({
  versions: { allowed, noList, planFrom },
  openExtensionConfig,
}: {
  versions: ClusterClassDetails["versions"];
  openExtensionConfig: MessageLinks["openExtensionConfig"];
}) {
  return (
    <div data-testid={`${TEST_IDS}-versions`}>
      <DrawerTitle>Kubernetes versions</DrawerTitle>
      <Row id="allowed" name={WORDS.allowed}>
        {allowed.length > 0 ? allowed.join(", ") : noList}
      </Row>
      {planFrom === undefined ? null : (
        <Row id="plan-from" name={WORDS.upgradePlanFrom}>
          <PlanFrom handler={planFrom} open={openExtensionConfig} />
        </Row>
      )}
    </div>
  );
}

// Infrastructure, Control plane and Workers ("The details", 5 to 7)

function InfrastructureView({
  infrastructure: { template, nameTemplate },
  render,
}: {
  infrastructure: NamedTemplate;
  render: RenderTemplate;
}) {
  return (
    <div data-testid={`${TEST_IDS}-infrastructure`}>
      <DrawerTitle>Infrastructure</DrawerTitle>
      <TemplateRow id="infrastructure-template" name={WORDS.template} template={template} render={render} />
      <NameTemplateRow id="infrastructure-name-template" text={nameTemplate} note={WORDS.nameOfInfrastructure} />
    </div>
  );
}

// What the class says of the health check of a part (SPEC-0012, "The details", 6): its conditions, counted and one line
// for each, and its trigger, in the forms of a health check (SPEC-0013, P7), and its limit as written.
function HealthCheckRow({
  id,
  healthCheck,
  render,
}: {
  id: string;
  healthCheck: ClassHealthCheck | undefined;
  render: RenderTemplate;
}) {
  if (healthCheck === undefined) return null;

  const { nodeStartupTimeoutSeconds: startup, trigger, maxInFlight, remediation } = healthCheck;
  const lines = (checks: ClassHealthCheck["nodeConditions"]) =>
    checks.map((check, index) => <div key={index}>{conditionCheckText(check, duration)}</div>);

  return (
    <Row id={id} name={WORDS.healthCheck}>
      {startup === undefined ? null : <div>{`${WORDS.nodeStartupTimeout}: ${duration(startup * 1000)}`}</div>}
      <div>{`${WORDS.nodeConditions}: ${healthCheck.nodeConditions.length}`}</div>
      {lines(healthCheck.nodeConditions)}
      <div>{`${WORDS.machineConditions}: ${healthCheck.machineConditions.length}`}</div>
      {lines(healthCheck.machineConditions)}
      {healthCheck.expressions === 0 ? null : <div>{`${WORDS.expressions}: ${healthCheck.expressions}`}</div>}
      {trigger === undefined ? null : <div>{`${WORDS.trigger}: ${trigger}`}</div>}
      {maxInFlight === undefined ? null : <div>{`${WORDS.maxInFlight}: ${maxInFlight}`}</div>}
      {remediation === undefined ? null : (
        <div>
          {`${WORDS.remediationTemplate}: `}
          <TemplateOf template={remediation} render={render} />
        </div>
      )}
    </Row>
  );
}

function ControlPlaneView({ part, render }: { part: ControlPlaneClassView; render: RenderTemplate }) {
  return (
    <div data-testid={`${TEST_IDS}-control-plane`}>
      <DrawerTitle>Control plane</DrawerTitle>
      <TemplateRow id="control-plane-template" name={WORDS.template} template={part.template} render={render} />
      <TemplateRow id="control-plane-machines" name={WORDS.machines} template={part.machines} render={render} />
      <NameTemplateRow id="control-plane-name-template" text={part.nameTemplate} note={WORDS.nameOfControlPlane} />
      <TemplateRowsView rows={templateRows(part.kind, part.fields, duration)} testIds={`${TEST_IDS}-control-plane`} />
      <HealthCheckRow id="control-plane-health-check" healthCheck={part.healthCheck} render={render} />
    </div>
  );
}

function WorkerView({ part, render }: { part: WorkerClassView; render: RenderTemplate }) {
  return (
    <div data-testid={`${TEST_IDS}-worker`}>
      <DrawerTitle size="sub-title">{`${part.of} class ${part.name}`}</DrawerTitle>
      <TemplateRow id="worker-bootstrap" name={WORDS.bootstrap} template={part.bootstrap} render={render} />
      <TemplateRow id="worker-infrastructure" name="Infrastructure" template={part.infrastructure} render={render} />
      {part.failureDomains.length === 0 ? null : (
        <Row id="worker-failure-domains" name={WORDS.failureDomains}>
          {part.failureDomains.join(", ")}
        </Row>
      )}
      <TemplateRowsView rows={templateRows(part.kind, part.fields, duration)} testIds={`${TEST_IDS}-worker`} />
      <NameTemplateRow
        id="worker-name-template"
        text={part.nameTemplate}
        note={part.of === "MachinePool" ? WORDS.nameOfMachinePool : WORDS.nameOfMachineDeployment}
      />
      {part.deletionOrder === undefined ? null : (
        <Row id="worker-deletion-order" name={WORDS.deletionOrder}>
          {part.deletionOrder}
        </Row>
      )}
      {part.strategy === undefined ? null : (
        <Row id="worker-strategy" name={WORDS.strategy}>
          <Noted value={part.strategy} />
        </Row>
      )}
      <HealthCheckRow id="worker-health-check" healthCheck={part.healthCheck} render={render} />
      <Row id="worker-used-by" name={WORDS.usedBy}>
        {part.usedBy === undefined ? <Pending /> : <Noted value={part.usedBy} />}
      </Row>
    </div>
  );
}

function WorkersView({ workers, render }: { workers: readonly WorkerClassView[]; render: RenderTemplate }) {
  return (
    <div data-testid={`${TEST_IDS}-workers`}>
      <DrawerTitle>Workers</DrawerTitle>
      {workers.map((part) => (
        <WorkerView key={`${part.of}/${part.name}`} part={part} render={render} />
      ))}
    </div>
  );
}

// Availability gates ("The details", 8), in the words of the readiness gates of a template, with no state.
function GatesView({ gates }: { gates: ClusterClassDetails["availabilityGates"] }) {
  return (
    <div data-testid={`${TEST_IDS}-availability-gates`}>
      <DrawerTitle>Availability gates</DrawerTitle>
      <Row id="gates" name="Conditions">
        {gates.map(({ type, polarity }) => (
          <div key={type}>{`${type}, polarity ${polarity}`}</div>
        ))}
        <p className={styles.remark}>{WORDS.gatesNote}</p>
      </Row>
    </div>
  );
}

// The two tables ("The details", 9 and 10; P16)

const COLUMN_CLASSES: Readonly<
  Record<(typeof VARIABLE_COLUMNS)[number]["id"] | (typeof PATCH_COLUMNS)[number]["id"], string>
> = {
  name: styles.className,
  required: styles.required,
  type: styles.schemaType,
  "defined-by": styles.definedBy,
  conflict: styles.conflict,
  form: styles.form,
  enabled: styles.enabled,
  "applies-to": styles.appliesTo,
};

// A name that its column may cut, whole in its tooltip.
function CutName({ name }: { name: string }) {
  return (
    <WithTooltip tooltip={name} expandable={false} data-testid={`${TEST_IDS}-name`}>
      {name}
    </WithTooltip>
  );
}

function variableCells(row: ClassVariableRow): Record<(typeof VARIABLE_COLUMNS)[number]["id"], ReactNode> {
  return {
    name: <CutName name={row.name} />,
    required: <Noted value={row.required} />,
    type: <Noted value={row.type} />,
    "defined-by": <Noted value={row.definedBy} />,
    conflict: <Noted value={row.conflict} />,
  };
}

function VariablesTable({ group: { heading, rows } }: { group: ClassVariableGroup }) {
  return (
    <TableBox label={heading === undefined ? "Variables" : `Variables, ${heading}`} testIds={TEST_IDS}>
      <Table className={`${styles.table} ${styles.classVariables}`} scrollable={false}>
        <TableHead flat sticky={false}>
          {VARIABLE_COLUMNS.map(({ id, title }) => (
            <TableCell key={id} className={COLUMN_CLASSES[id]}>
              {title}
            </TableCell>
          ))}
        </TableHead>
        {rows.map((row) => {
          const cells = variableCells(row);

          return (
            <TableRow key={row.name} data-testid={`${TEST_IDS}-variable`}>
              {VARIABLE_COLUMNS.map(({ id }) => (
                <TableCell key={id} className={COLUMN_CLASSES[id]}>
                  {cells[id]}
                </TableCell>
              ))}
            </TableRow>
          );
        })}
      </Table>
    </TableBox>
  );
}

function VariablesView({ groups }: { groups: readonly ClassVariableGroup[] }) {
  return (
    <div data-testid={`${TEST_IDS}-variables`}>
      <DrawerTitle>Variables</DrawerTitle>
      {groups.map((group) => (
        <div key={group.heading ?? ""} data-testid={`${TEST_IDS}-variable-group`}>
          {group.heading === undefined ? null : <DrawerTitle size="sub-title">{group.heading}</DrawerTitle>}
          {group.note === undefined ? null : <p className={styles.remark}>{group.note}</p>}
          <VariablesTable group={group} />
        </div>
      ))}
      <p className={styles.remark}>{WORDS.variablesNote}</p>
    </div>
  );
}

// A definition of an inline patch: its kind, the version, which leaves the line first when the table is narrow, and the
// parts that it matches. The line wraps and none of its words is cut, the names of the classes among them (P16, "Notes
// and deviations"). The tooltip holds the whole line.
function AppliesToLineView({ line: { kind, apiVersion, parts, tooltip } }: { line: AppliesToLine }) {
  return (
    <Words
      text={
        <span className={styles.patchLine}>
          {kind}
          {apiVersion === undefined ? null : <span className={styles.patchVersion}>{` (${apiVersion})`}</span>}
          {parts.length === 0 ? null : `: ${parts.join("; ")}`}
        </span>
      }
      lines={tooltip}
      testId={`${TEST_IDS}-applies-to`}
    />
  );
}

function AppliesToValue({ value }: { value: ClassPatchRow["appliesTo"] }) {
  if ("text" in value) return <Noted value={value} />;

  return (
    <div className={styles.patchLines}>
      {value.lines.map((line, index) => (
        <AppliesToLineView key={`line-${index}`} line={line} />
      ))}
      {value.more === 0 ? null : (
        <Words text={WORDS.more(value.more)} lines={value.tooltip} testId={`${TEST_IDS}-applies-to-more`} />
      )}
    </div>
  );
}

function patchCells(row: ClassPatchRow): Record<(typeof PATCH_COLUMNS)[number]["id"], ReactNode> {
  return {
    name: <CutName name={row.name} />,
    form: <Noted value={row.form} />,
    enabled: <Noted value={row.enabled} />,
    "applies-to": <AppliesToValue value={row.appliesTo} />,
  };
}

function PatchesView({ rows }: { rows: readonly ClassPatchRow[] }) {
  return (
    <div data-testid={`${TEST_IDS}-patches`}>
      <DrawerTitle>Patches</DrawerTitle>
      <p className={styles.remark}>{WORDS.patchesOrder}</p>
      <TableBox label="Patches" testIds={TEST_IDS}>
        <Table className={`${styles.table} ${styles.classPatches}`} scrollable={false}>
          <TableHead flat sticky={false}>
            {PATCH_COLUMNS.map(({ id, title }) => (
              <TableCell key={id} className={COLUMN_CLASSES[id]}>
                {title}
              </TableCell>
            ))}
          </TableHead>
          {rows.map((row, index) => {
            const cells = patchCells(row);

            return (
              <TableRow key={`${index}-${row.name}`} data-testid={`${TEST_IDS}-patch`}>
                {PATCH_COLUMNS.map(({ id }) => (
                  <TableCell key={id} className={COLUMN_CLASSES[id]}>
                    {cells[id]}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </Table>
      </TableBox>
      <p className={styles.remark}>{WORDS.patchesNote}</p>
    </div>
  );
}

// The sections 2 to 11 of the details, the class's own, one content wherever its details open and one component, which a
// caller can wrap (P7), each left out when it has nothing to show and inside an error boundary of its own.
export function ClusterClassSections({ row, countedIn, now, links, providers, reads }: ClusterClassSectionsProps) {
  const { clusterClass } = row;
  const details = clusterClassDetailsOf(row, countedIn, now);
  const resetKey = versionOf(clusterClass);
  const render = links.renderTemplate;
  const { namespace, name } = metadataOf(clusterClass) ?? {};
  const section = (children: ReactElement) => <Section resetKey={resetKey}>{children}</Section>;

  return (
    <>
      {section(
        <NodeStatusView
          status={clusterClassStatusSection(row)}
          links={links.messages}
          providers={providers}
          reads={reads}
          testId="capi-details-section-status"
        />,
      )}
      {section(
        <ClustersView
          clusters={details.clusters}
          waits={row.clustersRead.state === "loading"}
          address={detailsAddressOf(textOf(namespace) ?? "", textOf(name) ?? "")}
          links={links}
        />,
      )}
      {section(<VersionsView versions={details.versions} openExtensionConfig={links.messages.openExtensionConfig} />)}
      {details.infrastructure === undefined
        ? null
        : section(<InfrastructureView infrastructure={details.infrastructure} render={render} />)}
      {details.controlPlane === undefined
        ? null
        : section(<ControlPlaneView part={details.controlPlane} render={render} />)}
      {details.workers.length === 0 ? null : section(<WorkersView workers={details.workers} render={render} />)}
      {details.availabilityGates.length === 0 ? null : section(<GatesView gates={details.availabilityGates} />)}
      {details.variableGroups.length === 0 ? null : section(<VariablesView groups={details.variableGroups} />)}
      {details.patchRows.length === 0 ? null : section(<PatchesView rows={details.patchRows} />)}
      {details.conditions === undefined || details.conditions.length === 0
        ? null
        : section(<ConditionsView conditions={details.conditions} links={links.messages} />)}
    </>
  );
}

// The node of the class in the tree of a Cluster

export interface NodeClusterClassSectionsProps {
  // The row of the class, whose Clusters are the one of the tree.
  readonly row: ClusterClassRow;
  // The node of the tree of a template, when the tree holds it.
  readonly templateNode: (apiVersion: string, kind: string, name: string) => string | undefined;
  // What the names in a message open, in the tree.
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a class, after its metadata and its place, which are those of the node (P7;
// SPEC-0005, P17). They count the Cluster of the tree alone, with no button, and a template is a button to its node
// when the tree holds it, and otherwise text: its kind has no view of its own (SPEC-0014, P9), or it opens from the page
// of the class (P8).
export function NodeClusterClassSections({
  row,
  templateNode,
  links,
  openNode,
  providers,
}: NodeClusterClassSectionsProps) {
  const renderTemplate = (template: ClassTemplate) => {
    const { kind, apiVersion } = template;

    if (template.form === "inline") return <TemplateText template={template} />;

    const node = templateNode(template.apiVersion, kind, template.name);

    if (node !== undefined) {
      return (
        <>
          {`${kind} `}
          <TextButton onOpen={() => openNode(node)} opens={`node:${node}`}>
            {template.name}
          </TextButton>
        </>
      );
    }
    return (
      <TemplateText
        template={template}
        why={[
          classTemplateRuleOf(apiVersion ?? "", kind) === "bootstrap-template"
            ? WORDS.noViewOfItsOwn
            : WORDS.noNodeOfTree,
        ]}
      />
    );
  };

  return (
    <ClusterClassSections
      row={row}
      countedIn="tree"
      now={Date.now()}
      links={{ messages: links, renderTemplate }}
      providers={providers}
    />
  );
}

// The view of one ClusterClass, on the page of the ClusterClasses and in the panel

// Where the view of one class takes its reads from: a page, or stores of its own (P14).
export interface ClusterClassSource extends ClusterSource {
  clusterClasses(): KindObjects<KubeObjectData>;
  classTemplates(): ReadonlyMap<string, ClassTemplateObjects>;
}

export interface ClusterClassViewProps {
  readonly source: ClusterClassSource;
  readonly namespace: string;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host, which the details of the extension show and the panel leaves to the host; and with them
  // the events of the class, for the same reason (SPEC-0017, P7).
  readonly metadata: boolean;
  // Told the class that the view shows, of its reads, and undefined for none, one that is not there any more among them:
  // the drawer offers its action on it with no read of its own (SPEC-0024, P1).
  readonly onShown?: (clusterClass: KubeObjectData | undefined) => void;
}

// A template as the page and the panel show it (P8): one of a provider that the view read links to the details of the
// host, at the version that the class names, over the details of the extension, and says why where it was not read; a
// kind of Cluster API never opens the details of the host (SPEC-0001, A7). Of these, a KubeadmControlPlaneTemplate is a
// button to its details on the page of the control planes, in the namespace of the class, whatever version the class
// names: this view reads nothing of it, before the click or after it, and those details say when it is not there. Any
// other is text.
function HostTemplate({
  template,
  openControlPlane,
  ...rest
}: Omit<ProviderTemplateProps, "template"> & {
  template: ClassTemplate;
  openControlPlane: ViewHost["openControlPlane"];
}) {
  if (template.form === "inline") return <TemplateText template={template} />;

  const rule = classTemplateRuleOf(template.apiVersion, template.kind);

  if (rule === "provider") return <ProviderTemplate template={template} {...rest} />;
  if (rule === "control-plane-template") {
    const { name } = template;
    const { group, kind } = CONTROL_PLANE_TEMPLATE;

    return (
      <TemplateButton
        text={templateWords(template)}
        name={name}
        door={templateDoorOf(openControlPlane, { group, kind, namespace: rest.namespace, name })}
        lines={templateVersion(template)}
      />
    );
  }
  return <TemplateText template={template} why={rule === "bootstrap-template" ? [WORDS.noViewOfItsOwn] : []} />;
}

interface ProviderTemplateProps {
  readonly template: ClassTemplateReference;
  readonly source: ClusterClassSource;
  readonly namespace: string;
  // The class is not there any more: its templates stay as they were last read.
  readonly gone: boolean;
}

// An observer of its own: the items of the kind of the template are read here, as it renders, so that a template that
// comes or goes draws its row again and nothing else. It keeps what it last read of its template, which it shows once
// the class is gone and the source lets go of the kinds that the class named, as the other rows keep what they showed.
const ProviderTemplate = observer(({ template, source, namespace, gone }: ProviderTemplateProps) => {
  const key = classTemplateKey(template.apiVersion, template.kind);
  const id = `${key}/${template.name}`;
  const last = useRef<{ readonly id: string; readonly read: ClassTemplateRead } | undefined>(undefined);
  const templates = source.classTemplates();

  if (last.current?.id !== id || (!gone && templates.has(key))) {
    last.current = { id, read: classTemplateReadOf(source.reads, templates, namespace, template) };
  }

  const { read } = last.current;

  if (read.state === "pending") {
    return (
      <>
        {`${template.kind} ${template.name} `}
        <Pending />
      </>
    );
  }
  if (read.state === "unread") {
    return <TemplateText template={template} why={read.why} />;
  }

  const selfLink = textOf(metadataOf(read.object)?.selfLink);

  if (selfLink === undefined || selfLink === "") return <TemplateText template={template} />;
  return (
    <>
      {`${template.kind} `}
      <MaybeLink to={Navigation.getDetailsUrl(selfLink)} onClick={(event) => event.stopPropagation()}>
        {template.name}
      </MaybeLink>
    </>
  );
});

// What a view showed of its class, kept for one that is not there any more.
interface Shown {
  readonly key: string;
  readonly row: ClusterClassRow;
  readonly now: number;
}

// The view of one class: its state, or its sections, from the reads of a source. Its states are those of a view of one
// Cluster, by the same rule and in the same words (`clusterViewOf`; SPEC-0004, P25). A class that was shown and that
// its namespace, which was read, no longer holds keeps what it showed, with a line that says that it is not there any
// more ("The states that are not the happy one").
export const ClusterClassView = observer(
  ({ source, namespace, name, host, metadata, onShown }: ClusterClassViewProps) => {
    const [memo] = useState(() => new StatusMemo());
    const kept = useRef<Shown | undefined>(undefined);
    const key = detailsAddressOf(namespace, name);
    const view = clusterViewOf(source.reads, source.clusterClasses(), namespace, name);
    const clusterClass = view.state === "found" ? view.cluster : undefined;
    const now = Date.now();
    // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
    const providers = providersObjects();

    memo.sweep();

    useEffect(() => {
      onShown?.(clusterClass);
      return () => onShown?.(undefined);
    }, [clusterClass, onShown]);

    if (clusterClass !== undefined) {
      const clustersRead = countReadOf(source.reads, source.objects().clusters?.key);

      kept.current = {
        key,
        row: clusterClassRowOf(source.index(), clusterClass as ClusterClassObject, now, memo, clustersRead),
        now,
      };
    } else if (kept.current?.key !== key) {
      kept.current = undefined;
    }

    // Only a namespace that was read tells that its class is gone: one that could not be read says so instead.
    const shown = clusterClass !== undefined || view.state === "not-found" ? kept.current : undefined;

    // The model is evaluated again when the class or one of its Clusters says something else; a class that is not there
    // any more changes no more.
    useClock(
      clusterClass === undefined || shown === undefined
        ? undefined
        : nextChangeOf([shown.row.status, ...shown.row.clusters.map(({ status }) => status)], now),
      clusterClass !== undefined,
    );

    if (shown === undefined) {
      return view.state === "found" ? null : (
        <ViewState namespace={namespace} name={name} view={view} of={CLUSTER_CLASS_VIEW} />
      );
    }

    const { row } = shown;
    const resetKey = versionOf(row.clusterClass);
    // The ClusterClasses alone: the reads of the Clusters and of the templates are said in the rows that need them.
    const classesKey = source.clusterClasses().key;
    const classes = source.kinds().filter((kind) => kind.key === classesKey);
    const links: ClusterClassLinks = {
      // A name in a message of a class opens nothing: its templates open from their rows.
      messages: { ...NO_LINKS, openProvider: host.openProvider, openExtensionConfig: host.openExtensionConfig },
      renderTemplate: (template) => (
        <HostTemplate
          template={template}
          source={source}
          namespace={namespace}
          gone={clusterClass === undefined}
          openControlPlane={host.openControlPlane}
        />
      ),
      openCluster: host.openCluster,
      openClustersOfClass: () => host.openClustersOfClass(namespace, name),
    };

    const sections = (
      <>
        {clusterClass === undefined ? (
          <div className={styles.state} role="status" data-testid="capi-details-gone">
            This ClusterClass is not there any more: what it showed is kept until the details close.
          </div>
        ) : null}
        {metadata ? (
          <Section resetKey={resetKey}>
            <MetadataView object={row.clusterClass as unknown as ClusterClass} />
          </Section>
        ) : null}
        <ClusterClassSections
          row={row}
          countedIn="reads"
          now={shown.now}
          links={links}
          providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
          reads={readFailuresOf(source.reads, classes, namespace)}
        />
      </>
    );

    return (
      <div className={styles.details} data-testid="capi-cluster-class-details-view">
        <ErrorBoundary resetKey={resetKey}>
          {metadata ? <ObjectEvents object={row.clusterClass}>{sections}</ObjectEvents> : sections}
        </ErrorBoundary>
      </div>
    );
  },
);

// The view with stores of its own (P14), in the namespace of the class alone, which its mount and its unmount bound.
const OwnClusterClassView = observer((props: Omit<ClusterClassViewProps, "source">) => {
  const [read] = useState(() => new ClusterNamespaceRead(props.namespace, props.name, CLUSTER_CLASS_VIEW_KINDS));

  useEffect(() => read.start(), [read]);

  return <ClusterClassView {...props} source={read} />;
});

// Whether the reads that a page published are those of the list of the ClusterClasses, which alone gives them beside
// the members of every source.
function isSourceOfClusterClasses(source: ClusterSource): source is ClusterClassSource {
  return "clusterClasses" in source && "classTemplates" in source;
}

// The view from the reads of the page of the ClusterClasses when it reads the namespace of the class and follows every
// kind that it reads, by the rule of a view of one Cluster (SPEC-0004, P16, P19, P34), and otherwise from stores of its
// own: past the budget of its watches the page may follow the classes and not their Clusters or their templates.
export const SourcedClusterClassView = observer(
  (props: Omit<ClusterClassViewProps, "source"> & { readonly page?: ClusterClassSource }) => {
    const { page, ...view } = props;
    const mounted = mountedPageSource();
    const source = page ?? (mounted !== undefined && isSourceOfClusterClasses(mounted) ? mounted : undefined);
    // Keyed by the address: what a view keeps of one class never passes to the class that the same drawer or the same
    // panel shows next.
    const key = detailsAddressOf(view.namespace, view.name);

    if (source !== undefined && readsNamespace(source, view.namespace)) {
      return <ClusterClassView key={key} {...view} source={source} />;
    }
    return <OwnClusterClassView key={key} {...view} />;
  },
);

export interface ClusterClassPanelProps extends Renderer.Component.KubeObjectDetailsProps<ClusterClass>, ViewHost {}

// The panel in the details of the host (SPEC-0004, P16): the same content, after the metadata of the host, without them
// and without the events (SPEC-0017, P7). It reads the namespace and the name of the object that the host hands it, and
// shows the class from its reads, never that object, since it also counts the Clusters of the class and reads its
// templates.
export const ClusterClassPanel = observer(({ object, ...props }: ClusterClassPanelProps) => (
  <SourcedClusterClassView
    namespace={object.getNs() ?? ""}
    name={object.getName()}
    host={viewHostOf(props)}
    metadata={false}
  />
));
