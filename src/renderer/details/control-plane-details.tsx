/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a KubeadmControlPlane that are the control plane's (SPEC-0011, P5, "The details of a
// KubeadmControlPlane"): one component over the data of `src/common/views/control-plane-details.ts`, which the drawer of
// the page of the control planes renders after the metadata, the panel in the details of the host without them, and the
// details of its node in the tree after the rows of the place of the node. The Status is that of a node of the tree
// (`node-status.tsx`), Replicas, Versions and Template those of the kinds with replicas (`replica-sections.tsx`;
// SPEC-0010, P2), the Members, the Machines that it controls, in `control-plane-members.tsx` (P10), Rollout,
// Remediation and Certificates in `control-plane-rollout.tsx` (P12). What differs is what the caller gives, the targets
// of the links, `ControlPlaneLinks`. No mark of state is derived here (SPEC-0003, "How a view uses it").

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useState } from "react";
import { clusterStatusesOf } from "../../common/views/action-facts";
import { StatusMemo } from "../../common/views/context";
import { controlPlaneDetailsOf } from "../../common/views/control-plane-details";
import { nameOf, versionOf } from "../../common/views/objects";
import { otherControlPlaneDetailsOf } from "../../common/views/other-control-plane-details";
import { isKubeadmControlPlane } from "../../common/views/references";
import { templateRows } from "../../common/views/replica-sections";
import { controlPlaneScalingOf, goneScaling } from "../../common/views/scaling";
import { addressOf } from "../../common/views/tree-address";
import { controlPlaneNodeUnit } from "../../common/views/tree-cells";
import { CONTROL_PLANE_DETAIL_WORDS } from "../../common/views/words";
import { serverAhead } from "../writes/server-clock";
import styles from "./cluster-details.module.scss";
import { ConditionsView, Lines, Section } from "./cluster-details-v1beta2";
import { MembersView } from "./control-plane-members";
import { ControlPlanePlaceView } from "./control-plane-place";
import {
  MemberCertificatesView,
  OF_CONTROL_PLANE,
  RemediationView,
  RolloutView,
  TEST_IDS,
} from "./control-plane-rollout";
import { NodeStatusView } from "./node-status";
import { OtherControlPlaneSections } from "./other-control-plane-details";
import { duration, ReferenceValue, useClock } from "./reference-sections";
import { ReplicasSectionView, TemplateSectionView, TopologyItem, VersionsSectionView, Words } from "./replica-sections";
import { TemplateButton } from "./template-door";

import type { ReactElement } from "react";

import type { ReadFailureView } from "../../common/views/cluster-details";
import type {
  ControlPlaneDetails,
  ControlPlaneDetailsInput,
  ControlPlanePlace,
  ControlPlaneTemplate,
  MadeFromTemplate,
} from "../../common/views/control-plane-details";
import type { ControlPlaneOfNode } from "../../common/views/node-details";
import type { OtherControlPlaneDetails } from "../../common/views/other-control-plane-details";
import type { OwnerAddress } from "../../common/views/owner-address";
import type { Scaling } from "../../common/views/scaling";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { MembersLinks } from "./control-plane-members";
import type { TreeMachineContext } from "./machine-details";
import type { ProvidersOfNode } from "./node-status";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem },
} = Renderer;

const CORE = "cluster.x-k8s.io";

// The targets of the links of the shared sections, which the caller gives (P5): the page opens the views of the
// extension, the tree its nodes. Those of the Members are among them (P10, P11): the count of the Machines, one of them,
// and the names in a message.
export interface ControlPlaneLinks extends MembersLinks {
  // The Cluster of the control plane: its details on the page of the Clusters, or the root of the tree.
  readonly cluster: (namespace: string, name: string) => ReplicasTarget;
  // The details of the KubeadmControlPlaneTemplate that it was made from (P13); undefined in the tree, where the row is
  // text (P5).
  readonly template: ((template: OwnerAddress) => ReplicasTarget) | undefined;
  // Opens a node of the tree of the Cluster of the control plane.
  readonly openNode: (node: string) => void;
  // In the tree alone: the node of the template of the infrastructure machines, where the tree holds it, and what opens
  // a node (SPEC-0005, P5). With none, the template links to the details of the host.
  readonly nodes?: {
    readonly infrastructure: string | undefined;
    readonly open: (node: string) => void;
  };
}

// Place ("The details", 3)

// Why the template that the control plane was made from opens nothing where the row is text: in the tree, that it is no
// node of it, and where it opens, for one that the page opens (P5); elsewhere, that the view does not know the namespace
// of the template (P13). Nothing for a template of another kind, which no view opens.
function whyMadeFromIsText(template: MadeFromTemplate | undefined, inTree: boolean): readonly string[] {
  if (inTree) {
    return [
      CONTROL_PLANE_DETAIL_WORDS.madeFromNoNode,
      ...(template?.state === "known" ? [CONTROL_PLANE_DETAIL_WORDS.madeFromOnPage] : []),
    ];
  }
  return template?.state === "unknown" ? template.why : [];
}

// The template that the control plane was made from, with its group in the tooltip: a button that opens its details, for
// a KubeadmControlPlaneTemplate whose namespace the view knows, and text otherwise, with why, as in the tree, which gives
// no door (P5, P13).
function MadeFromItem({
  place: { madeFrom, madeFromTemplate },
  doorOf,
}: {
  place: ControlPlanePlace;
  doorOf: ControlPlaneLinks["template"];
}) {
  if (madeFrom === undefined) return null;

  const { text, group } = madeFrom;
  const ofGroup = group === undefined ? [] : [CONTROL_PLANE_DETAIL_WORDS.madeFromGroup(group)];

  return (
    <DrawerItem name={CONTROL_PLANE_DETAIL_WORDS.madeFrom} data-testid={`${TEST_IDS}-place-made-from`}>
      {doorOf !== undefined && madeFromTemplate?.state === "known" ? (
        <TemplateButton
          text={text}
          name={madeFromTemplate.address.name}
          door={doorOf(madeFromTemplate.address)}
          lines={ofGroup}
        />
      ) : (
        <Words text={text} lines={[...ofGroup, ...whyMadeFromIsText(madeFromTemplate, doorOf === undefined)]} />
      )}
    </DrawerItem>
  );
}

// The rows of Place that are the object's own, which every place shows (P5).
function OwnPlaceRows({ place, links }: { place: ControlPlanePlace; links: ControlPlaneLinks }) {
  return (
    <>
      <TopologyItem topology={place.topology} testIds={TEST_IDS} />
      <MadeFromItem place={place} doorOf={links.template} />
    </>
  );
}

function PlaceView({ place, links }: { place: ControlPlanePlace; links: ControlPlaneLinks }) {
  return (
    <ControlPlanePlaceView place={place} cluster={links.cluster}>
      <OwnPlaceRows place={place} links={links} />
    </ControlPlanePlaceView>
  );
}

// Template ("The details", 10)

// The rows of the object's own spec, after those of its machine template: the template of the infrastructure machines,
// with the message of a `ScalingUp` that is `False` nested under it (fact 10); the template of the names of its
// Machines; that the kubeadm configuration is not shown (P4); and what a change of the spec does to the Machines.
function OwnTemplateRows({ template, links }: { template: ControlPlaneTemplate; links: ControlPlaneLinks }) {
  const { infrastructure, infrastructureLines, machineNames } = template;

  return (
    <>
      {infrastructure === undefined && infrastructureLines.length === 0 ? null : (
        <DrawerItem name={CONTROL_PLANE_DETAIL_WORDS.infrastructure} data-testid={`${TEST_IDS}-infrastructure`}>
          {infrastructure === undefined ? (
            "N/A"
          ) : (
            <ReferenceValue
              reference={infrastructure}
              node={links.nodes?.infrastructure}
              links={links}
              testId={`${TEST_IDS}-infrastructure-reference`}
              of={OF_CONTROL_PLANE}
            />
          )}
          {infrastructureLines.length === 0 ? null : (
            <div data-testid={`${TEST_IDS}-infrastructure-message`}>
              <Lines lines={infrastructureLines} links={links.messages} />
            </div>
          )}
        </DrawerItem>
      )}
      {machineNames === undefined ? null : (
        <DrawerItem name={CONTROL_PLANE_DETAIL_WORDS.machineNames} data-testid={`${TEST_IDS}-machine-names`}>
          <Words text={machineNames} lines={[CONTROL_PLANE_DETAIL_WORDS.machineNamesNote]} />
        </DrawerItem>
      )}
      <DrawerItem
        name={CONTROL_PLANE_DETAIL_WORDS.kubeadmConfiguration}
        data-testid={`${TEST_IDS}-kubeadm-configuration`}
      >
        <Words text={CONTROL_PLANE_DETAIL_WORDS.notShown} lines={[CONTROL_PLANE_DETAIL_WORDS.notShownNote]} />
      </DrawerItem>
      <p className={styles.remark} data-testid={`${TEST_IDS}-template-change`}>
        {CONTROL_PLANE_DETAIL_WORDS.templateChange}
      </p>
    </>
  );
}

// What the button Scale of a control plane of any kind rests on, from the reads of its details (SPEC-0018, P1, P2);
// undefined for one that keeps no replicas, whose section has no row Desired.
export function scaleOfControlPlane(
  input: ControlPlaneDetailsInput,
  { place, replicas }: Pick<ControlPlaneDetails | OtherControlPlaneDetails, "place" | "replicas">,
): Scaling | undefined {
  if (replicas === undefined) return undefined;

  const { index, row } = input;

  return controlPlaneScalingOf(row, {
    setBy: replicas.setBy,
    unit: controlPlaneNodeUnit(row),
    clusterStatus: clusterStatusesOf(input, place.cluster.read).cluster,
    resolution: index.objects.controlPlanes.get(row.id)?.resolution,
    gone: false,
  });
}

export interface KubeadmControlPlaneSectionsProps {
  readonly details: ControlPlaneDetails;
  // Its button Scale, as `scaleOfControlPlane` gives it; off for one that is gone (SPEC-0018, P4).
  readonly scaling?: Scaling;
  readonly links: ControlPlaneLinks;
  // The section Place with its Cluster, on the page and in the panel; in the tree the rows of the place of the node say
  // where it stands, and the rows Topology and Made from follow them.
  readonly inTree: boolean;
  readonly providers: ProvidersOfNode;
  // The view shows this control plane no more, and keeps what it showed: nothing can be asked of it.
  readonly gone?: boolean;
  // The reads of its kind that failed, for a view with no notice of its own above it: the details over stores of their
  // own and the panel, not the drawer over the reads of the page, whose list says them.
  readonly reads?: readonly ReadFailureView[];
}

// The sections of the details of a KubeadmControlPlane that are its own, each left out when it has nothing to show and
// inside an error boundary of its own, keyed by the version of the object (P5), and, for those that show the Machines
// that it controls, by the versions of these too.
export function KubeadmControlPlaneSections({
  details,
  scaling,
  links,
  inTree,
  providers,
  gone = false,
  reads,
}: KubeadmControlPlaneSectionsProps): ReactElement {
  const { place, replicas, members, template, conditions } = details;
  const resetKey = versionOf(details.object);
  // Four of them draw its Machines too, which change while the control plane does not.
  const membersKey = [resetKey, ...members.members.map(({ revision }) => revision)].join(" ");
  const section = (children: ReactElement, key = resetKey) => <Section resetKey={key}>{children}</Section>;
  const status = section(
    <NodeStatusView
      status={details.status}
      links={links.messages}
      providers={providers}
      reads={reads}
      testId="capi-details-section-status"
    />,
  );

  return (
    <>
      {/* In the tree the rows of the object's own place come first, after those of the place of the node. */}
      {inTree ? section(<OwnPlaceRows place={place} links={links} />) : status}
      {inTree ? status : section(<PlaceView place={place} links={links} />)}
      {section(
        <ReplicasSectionView
          counters={replicas.counters}
          setBy={replicas.setBy}
          targets={{ cluster: links.cluster(place.cluster.namespace, place.cluster.name) }}
          scale={gone && scaling !== undefined ? goneScaling(scaling) : scaling}
          testIds={TEST_IDS}
        />,
      )}
      {section(<MembersView members={members} name={nameOf(details.object) ?? ""} links={links} />, membersKey)}
      {section(<RolloutView rollout={details.rollout} links={links.messages} gone={gone} />, membersKey)}
      {section(<RemediationView remediation={details.remediation} links={links.messages} />, membersKey)}
      {section(<VersionsSectionView versions={details.versions} testIds={TEST_IDS} />)}
      {section(<MemberCertificatesView certificates={details.certificates} links={links.messages} />, membersKey)}
      {section(
        <TemplateSectionView rows={templateRows("KubeadmControlPlane", template.fields, duration)} testIds={TEST_IDS}>
          <OwnTemplateRows template={template} links={links} />
        </TemplateSectionView>,
      )}
      {conditions === undefined ? null : section(<ConditionsView conditions={conditions} links={links.messages} />)}
    </>
  );
}

export interface NodeControlPlaneSectionsProps {
  readonly controlPlane: ControlPlaneOfNode;
  // What the sections take of the read of the tree, as those of a Machine (SPEC-0005, P6).
  readonly context: TreeMachineContext;
  // What the names in a message open, in the tree.
  readonly links: MessageLinks;
  // Selects a node of the tree and opens its details, in the same page (SPEC-0005, P5).
  readonly openNode: (node: string) => void;
  readonly providers: ProvidersOfNode;
}

// The shared sections for the node of a control plane in the tree of its Cluster, those of a KubeadmControlPlane or those
// of a control plane of another provider (P5, P14; SPEC-0005, P17): its Cluster is the root of the tree, when the root
// names it (P2), and the template of its infrastructure machines its node, where the tree holds it. An observer: the kinds
// that the template is looked up in, and the TenantControlPlanes of the row Tenant of a KamajiControlPlane (SPEC-0028,
// P13, P17), are read as the sections render, and no index holds them. The sections follow the clock of the model for
// the control plane and for its Machines, and that of `spec.rollout.after`.
export const NodeControlPlaneSections = observer(
  ({ controlPlane, context, links, openNode, providers }: NodeControlPlaneSectionsProps) => {
    const [memo] = useState(() => new StatusMemo());
    const { row, references, statusOf } = controlPlane;

    memo.sweep();

    const input = {
      index: context.index,
      row,
      kinds: context.objects,
      now: Date.now(),
      ahead: serverAhead(),
      memo,
      statusOf,
    };
    const shown = isKubeadmControlPlane(row.group, row.kind)
      ? { of: "kubeadm" as const, details: controlPlaneDetailsOf(input) }
      : { of: "other" as const, details: otherControlPlaneDetailsOf(input) };

    const scaling = scaleOfControlPlane(input, shown.details);

    useClock(shown.details.nextChange);

    const treeLinks: ControlPlaneLinks = {
      cluster: (_namespace, name) => {
        const node = addressOf(CORE, "Cluster", name);

        return { open: () => openNode(node), opens: `node:${node}` };
      },
      template: undefined,
      openNode,
      // The page of the Machines is not of the tree, which shows them already: the count is text (P5).
      machines: undefined,
      machine: (name) => {
        const node = addressOf(CORE, "Machine", name);

        return statusOf(node) === undefined ? undefined : { open: () => openNode(node), opens: `node:${node}` };
      },
      messages: links,
      nodes: { ...references, open: openNode },
    };

    return shown.of === "kubeadm" ? (
      <KubeadmControlPlaneSections
        details={shown.details}
        scaling={scaling}
        links={treeLinks}
        inTree
        providers={providers}
      />
    ) : (
      <OtherControlPlaneSections
        details={shown.details}
        scaling={scaling}
        links={treeLinks}
        inTree
        providers={providers}
      />
    );
  },
);
