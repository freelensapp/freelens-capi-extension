/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a node of the tree of a Cluster other than its root (SPEC-0005, P17, P20), from the pure functions of
// `src/common/views/node-details.ts`: the metadata of the host, the place of the node, its status, the facts of its
// kind and its conditions, each section hidden when it has nothing to show and inside an error boundary of its own, so
// that an error in one leaves the others and the tree. A node of the tree that they name, the object above it, an
// owner that the tree holds, a template, a target, a name in a message, opens its own details in the same drawer, with
// no navigation away (P5); an object of a provider links to the details of the host, at the version of its contract,
// which open over these (SPEC-0001, A6).
//
// The node of a Machine shows, in the place of its status, of the facts of its kind and of its conditions, the sections
// that every view of a Machine shares, those of `machine-details.tsx`, with the links of the tree; its metadata and its
// place stay those of the node (SPEC-0008, P1; SPEC-0005, P17). The node of a MachinePool shows those that every view
// of a MachinePool shares the same way, those of `machine-pool-details.tsx`, the row Topology, which is the pool's own,
// after the rows of its place (SPEC-0010, P1). The nodes of a MachineDeployment and of a MachineSet do the same with
// those of `machine-deployment-details.tsx` and of `machine-set-details.tsx`, the rows Topology and Selector, and the
// Revision of a MachineSet, after the rows of their place (SPEC-0009, P7). The node of a KubeadmControlPlane does the
// same with those of `control-plane-details.tsx`, the rows Topology and Made from after the rows of its place
// (SPEC-0011, P5), and that of a control plane of another provider with those of `other-control-plane-details.tsx`, the
// rows of its own place, the row Tenant of a KamajiControlPlane among them, in the same position (SPEC-0011, P14). The
// node of a
// MachineHealthCheck does the same with those of `machine-health-check-details.tsx`, the rows Topology and Set by after
// the rows of its place, and its targets are links to their nodes, or text with why for one that the tree does not hold
// (SPEC-0013, P6). The node of a ClusterClass
// shows those that every view of a class shares, those of `cluster-class-details.tsx`, which count the Cluster of the
// tree alone (SPEC-0012, P7). The nodes of an IPAddressClaim and of an IPAddress keep the place and the status of a
// node, and show the sections Pool and Address that every view of the two kinds shares, those of
// `ip-address-details.tsx`, after the place, in the place of the facts of their kind (SPEC-0015, P7). The node of a
// ClusterResourceSet shows those that every view of a set shares, those of `cluster-resource-set-details.tsx`, whose
// table has the Cluster of the tree alone (SPEC-0014, "The details of a ClusterResourceSet"). The nodes of a KubeadmConfig
// and of a KubeadmConfigTemplate, whose one view is this one, keep the sections of a node and gain those of
// `bootstrap-details.tsx`: Bootstrap data after the Status of the first, and Kubeadm configuration after the facts of both
// and before the conditions (SPEC-0014, P10, P11).

import { Renderer } from "@freelensapp/extensions";
import { markLinesOf } from "../../common/views/machine-details";
import { versionOf } from "../../common/views/objects";
import { BootstrapDataView, KubeadmConfigurationView } from "./bootstrap-details";
import { NodeClusterClassSections } from "./cluster-class-details";
import styles from "./cluster-details.module.scss";
import {
  AnnotationsRow,
  AnswerView,
  ConditionsView,
  Deprecated,
  HostMeta,
  ManagedFieldsRow,
  Pending,
  Section,
  TextButton,
} from "./cluster-details-v1beta2";
import { NodeClusterResourceSetSections } from "./cluster-resource-set-details";
import { NodeControlPlaneSections } from "./control-plane-details";
import { ObjectEvents } from "./events-section";
import { NodeIpamSections } from "./ip-address-details";
import { NodeMachineDeploymentSections } from "./machine-deployment-details";
import { MarksRow, NodeMachineSections } from "./machine-details";
import { NodeMachineHealthCheckSections } from "./machine-health-check-details";
import { NodeMachinePoolSections } from "./machine-pool-details";
import { NodeMachineSetSections } from "./machine-set-details";
import { NodeStatusView } from "./node-status";
import { HostDetailsLink } from "./reference-sections";

import type { Fact, NodeDetails } from "../../common/views/node-details";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";

const {
  Component: { DrawerItem, DrawerTitle, NamespaceSelectBadge, WithTooltip },
} = Renderer;

function capitalized(words: string): string {
  return words === "" ? words : `${words[0].toUpperCase()}${words.slice(1)}`;
}

// The metadata of the host, with the namespace as its badge and the owners as links to their nodes or as text, each
// where the host puts it, and, for the kinds of P20, the annotations in a row of their own (P5, P20).
function MetadataSection({ details, openNode }: { details: NodeDetails; openNode: (node: string) => void }) {
  const { node, metadata } = details;

  if (metadata === undefined || node.form !== "object") return null;

  const object = node.object as unknown as Renderer.K8sApi.KubeObject;
  const { annotations, owners, namespace } = metadata;

  return (
    <div data-testid="capi-node-section-metadata">
      <HostMeta object={object} shown={["creationTimestamp", "deletionTimestamp", "name"]} />
      {namespace === undefined ? null : (
        <DrawerItem name="Namespace" data-testid="capi-details-namespace">
          <NamespaceSelectBadge namespace={namespace} />
        </DrawerItem>
      )}
      <HostMeta
        object={object}
        shown={annotations === undefined ? ["labels", "annotations", "finalizers"] : ["labels"]}
      />
      {annotations === undefined ? null : <AnnotationsRow annotations={annotations} />}
      {annotations === undefined ? null : <HostMeta object={object} shown={["finalizers"]} />}
      {owners.length === 0 ? null : (
        <DrawerItem name="Controlled By" data-testid="capi-details-owners">
          {owners.map((owner, index) => (
            <p key={`${index}-${owner.kind}/${owner.name}`} data-testid="capi-node-owner">
              {`${owner.kind} `}
              {owner.node === undefined ? (
                owner.name
              ) : (
                <TextButton onOpen={() => openNode(owner.node as string)} opens={`node:${owner.node as string}`}>
                  {owner.name}
                </TextButton>
              )}
            </p>
          ))}
        </DrawerItem>
      )}
      <ManagedFieldsRow object={object} />
    </div>
  );
}

// The place of the node: its role, the object above it, a link to its node, and the field by which the tree found it,
// as "Infrastructure machine of Machine m-1, by spec.infrastructureRef"; or why no rule placed it (P7, P17).
function PlaceSection({ details, openNode }: { details: NodeDetails; openNode: (node: string) => void }) {
  const { place } = details;
  const { of } = place;

  return (
    <div data-testid="capi-node-section-place">
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Place" data-testid="capi-node-place">
        {capitalized(place.role)}
        {of === undefined ? null : (
          <>
            {" of "}
            <TextButton onOpen={() => openNode(of.node)} opens={`node:${of.node}`}>
              {of.text}
            </TextButton>
          </>
        )}
        {place.under === undefined ? null : `, under ${place.under}`}
        {place.by === undefined ? null : `, by ${place.by}`}
      </DrawerItem>
      {place.reason === undefined ? null : (
        <DrawerItem name="Why there" data-testid="capi-node-reason">
          {place.reason}
        </DrawerItem>
      )}
      {/* The marks of a Machine, which has no other section Place in the tree (SPEC-0021, P7). */}
      {details.machine === undefined ? null : <MarksRow marks={markLinesOf(details.machine.row.machine)} />}
    </div>
  );
}

// What a node that cannot be read says, with the message of each answer (P12), or the spinner while its kind loads.
function UnreadSection({ details }: { details: NodeDetails }) {
  return (
    <div data-testid="capi-node-section-status">
      <DrawerTitle>Status</DrawerTitle>
      {details.unread === undefined ? (
        <Pending />
      ) : (
        <DrawerItem name="Read" data-testid="capi-node-unread">
          {details.unread.words}
          {details.unread.messages.map((message, index) => (
            <p key={`message-${index}`} className={styles.message}>
              {message}
            </p>
          ))}
        </DrawerItem>
      )}
    </div>
  );
}

function FactValue({ fact, openNode }: { fact: Fact; openNode: (node: string) => void }) {
  switch (fact.form) {
    case "text":
      return fact.tooltip === undefined ? (
        <>
          {fact.text}
          {fact.deprecated ? <Deprecated /> : null}
        </>
      ) : (
        <WithTooltip tooltip={fact.tooltip} expandable={false} data-testid="capi-node-fact-text">
          {fact.text}
        </WithTooltip>
      );
    case "links":
      return (
        <>
          {fact.links.map((link) => (
            <div key={`${link.node}-${link.field ?? ""}`} data-testid="capi-node-link">
              <TextButton onOpen={() => openNode(link.node)} opens={`node:${link.node}`}>
                {link.text}
              </TextButton>
              {link.field === undefined ? null : `, by ${link.field}`}
            </div>
          ))}
        </>
      );
    case "answer":
      return (
        <>
          <AnswerView answer={fact.answer} />
          {` (${fact.field})`}
        </>
      );
    case "host":
      return <HostDetailsLink text={fact.text} selfLink={fact.selfLink} />;
    case "list":
      return (
        <>
          {fact.items.map((item, index) => (
            <div key={`${index}-${item}`}>{item}</div>
          ))}
        </>
      );
  }
}

// The facts of the kind of the node (P17).
function FactsSection({ details, openNode }: { details: NodeDetails; openNode: (node: string) => void }) {
  return (
    <div data-testid="capi-node-section-facts">
      <DrawerTitle>{details.node.kind}</DrawerTitle>
      {details.facts.map((fact) => (
        <DrawerItem key={fact.name} name={fact.name} data-testid="capi-node-fact">
          <FactValue fact={fact} openNode={openNode} />
        </DrawerItem>
      ))}
    </div>
  );
}

export interface ObjectDetailsProps {
  readonly details: NodeDetails;
  readonly providers?: ProvidersOfNode;
  // What the shared sections of a Machine take of the read of the tree (SPEC-0008, P1): given by the drawer of the
  // tree, which has that read. With none, the node of a Machine shows its status and its conditions as any node.
  readonly machine?: TreeMachineContext;
  // The same, for the shared sections of a MachinePool (SPEC-0010, P1).
  readonly machinePool?: TreeMachineContext;
  // The same, for the shared sections of a MachineDeployment (SPEC-0009, P7).
  readonly machineDeployment?: TreeMachineContext;
  // The same, for the shared sections of a MachineSet (SPEC-0009, P7).
  readonly machineSet?: TreeMachineContext;
  // The same, for the shared sections of a control plane of any provider (SPEC-0011, P5, P14).
  readonly controlPlane?: TreeMachineContext;
  // The same, for the shared sections of a MachineHealthCheck (SPEC-0013, P6).
  readonly healthCheck?: TreeMachineContext;
  // What the names in a message open.
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (P5).
  readonly openNode: (node: string) => void;
}

// The key of the boundaries of the sections of a node: the version of its object, which a watch changes with it, or,
// for a node that is not read, its identity with what the tree says of its read, which its details show.
function keyOf({ node, unread }: NodeDetails): string {
  return node.form === "object" ? versionOf(node.object) : `${node.id} ${unread?.words ?? "pending"}`;
}

// The sections of the details of a node, each inside an error boundary of its own, and the events of its object when the
// node is one (SPEC-0017, P1).
export function ObjectDetails({
  details,
  links,
  openNode,
  machine,
  machinePool,
  machineDeployment,
  machineSet,
  controlPlane,
  healthCheck,
  providers = { lines: [], readOnce: undefined },
}: ObjectDetailsProps) {
  const resetKey = keyOf(details);
  // The node of a Machine that the tree read and evaluated, with the context of the tree for its shared sections.
  const ofMachine = details.machine !== undefined && machine !== undefined ? details.machine : undefined;
  // The node of a MachinePool, the same way.
  const ofPool = details.machinePool !== undefined && machinePool !== undefined ? details.machinePool : undefined;
  // The node of a MachineDeployment, the same way.
  const ofDeployment =
    details.machineDeployment !== undefined && machineDeployment !== undefined ? details.machineDeployment : undefined;
  // The node of a MachineSet, the same way.
  const ofSet = details.machineSet !== undefined && machineSet !== undefined ? details.machineSet : undefined;
  // The node of a control plane of any provider, the same way.
  const ofControlPlane =
    details.controlPlane !== undefined && controlPlane !== undefined ? details.controlPlane : undefined;
  // The node of a MachineHealthCheck, the same way.
  const ofCheck = details.healthCheck !== undefined && healthCheck !== undefined ? details.healthCheck : undefined;
  // The node of a ClusterClass, whose sections take nothing of the read of the tree but its row.
  const ofClass = details.clusterClass;
  // The node of a ClusterResourceSet, the same way.
  const ofResourceSet = details.clusterResourceSet;

  return (
    <div className={styles.details} data-testid="capi-node-details">
      <ObjectEvents object={details.node.form === "object" ? details.node.object : undefined}>
        {details.metadata === undefined ? null : (
          <Section resetKey={resetKey}>
            <MetadataSection details={details} openNode={openNode} />
          </Section>
        )}
        <Section resetKey={resetKey}>
          <PlaceSection details={details} openNode={openNode} />
        </Section>
        {ofMachine !== undefined && machine !== undefined ? (
          // The sections that every view of a Machine shares, each inside its own error boundary (SPEC-0008, P1), keyed
          // by the node: what the sections hold of one Machine, the state of its copy control and of "More", never
          // passes to the Machine whose node the same drawer shows next.
          <NodeMachineSections
            key={details.node.id}
            machine={ofMachine}
            context={machine}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofPool !== undefined && machinePool !== undefined ? (
          // Those that every view of a MachinePool shares, after the rows of the place of the node, keyed the same way
          // (SPEC-0010, P1).
          <NodeMachinePoolSections
            key={details.node.id}
            machinePool={ofPool}
            context={machinePool}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofDeployment !== undefined && machineDeployment !== undefined ? (
          // Those that every view of a MachineDeployment shares, the same way (SPEC-0009, P7).
          <NodeMachineDeploymentSections
            key={details.node.id}
            machineDeployment={ofDeployment}
            context={machineDeployment}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofSet !== undefined && machineSet !== undefined ? (
          // Those that every view of a MachineSet shares, the same way (SPEC-0009, P7).
          <NodeMachineSetSections
            key={details.node.id}
            machineSet={ofSet}
            context={machineSet}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofControlPlane !== undefined && controlPlane !== undefined ? (
          // Those that every view of a control plane shares, of a KubeadmControlPlane or of another provider, in the place
          // of the facts of the node, keyed the same way (SPEC-0011, P5, P14).
          <NodeControlPlaneSections
            key={details.node.id}
            controlPlane={ofControlPlane}
            context={controlPlane}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofCheck !== undefined && healthCheck !== undefined ? (
          // Those that every view of a MachineHealthCheck shares, in the place of the facts of the node, keyed the same
          // way (SPEC-0013, P6).
          <NodeMachineHealthCheckSections
            key={details.node.id}
            healthCheck={ofCheck}
            context={healthCheck}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofClass !== undefined ? (
          // Those that every view of a ClusterClass shares, keyed the same way (SPEC-0012, P7).
          <NodeClusterClassSections
            key={details.node.id}
            row={ofClass}
            templateNode={details.classTemplateNode ?? (() => undefined)}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : ofResourceSet !== undefined ? (
          // Those that every view of a ClusterResourceSet shares, keyed the same way (SPEC-0014).
          <NodeClusterResourceSetSections
            key={details.node.id}
            row={ofResourceSet}
            links={links}
            openNode={openNode}
            providers={providers}
          />
        ) : (
          <>
            <Section resetKey={resetKey}>
              {details.status === undefined ? (
                details.node.form === "object" ? (
                  <Pending />
                ) : (
                  <UnreadSection details={details} />
                )
              ) : (
                <NodeStatusView status={details.status} links={links} providers={providers} />
              )}
            </Section>
            {details.ipam === undefined ? null : (
              <NodeIpamSections
                key={details.node.id}
                ipam={details.ipam}
                links={links}
                openNode={openNode}
                own={details.node.kind === "IPAddress"}
                resetKey={resetKey}
              />
            )}
            {details.bootstrapData === undefined ? null : (
              <Section resetKey={resetKey}>
                <BootstrapDataView section={details.bootstrapData} />
              </Section>
            )}
            {details.facts.length === 0 ? null : (
              <Section resetKey={resetKey}>
                <FactsSection details={details} openNode={openNode} />
              </Section>
            )}
            {details.kubeadmConfiguration === undefined ? null : (
              <Section resetKey={resetKey}>
                <KubeadmConfigurationView rows={details.kubeadmConfiguration} />
              </Section>
            )}
            {details.conditions === undefined || details.conditions.length === 0 ? null : (
              <Section resetKey={resetKey}>
                <ConditionsView conditions={details.conditions} links={links} />
              </Section>
            )}
          </>
        )}
      </ObjectEvents>
    </div>
  );
}
