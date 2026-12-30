/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a control plane of another provider (SPEC-0011, P14): one component over the data of
// `src/common/views/other-control-plane-details.ts`, which the drawer of the page of the control planes renders after the
// metadata, and the details of its node in the tree after the rows of the place of the node. The host has no panel of the
// extension for such a kind. What differs is what the caller gives, the targets of the links, `ControlPlaneLinks`.

import { Renderer } from "@freelensapp/extensions";
import { nameOf, versionOf } from "../../common/views/objects";
import { goneScaling } from "../../common/views/scaling";
import {
  CONTROL_PLANE_DETAIL_WORDS,
  CONTROL_PLANE_MEMBER_WORDS,
  CONTROL_PLANE_WORDS,
  OTHER_CONTROL_PLANE_WORDS,
} from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { ConditionsView, Section, TenantValue } from "./cluster-details-v1beta2";
import { ControlPlanePlaceView } from "./control-plane-place";
import { OF_CONTROL_PLANE, TEST_IDS } from "./control-plane-rollout";
import { NodeStatusView } from "./node-status";
import { HostDetailsLink, ReferenceValue } from "./reference-sections";
import { MachineCountsView, ReplicasSectionView, TopologyItem, VersionsSectionView, Words } from "./replica-sections";

import type { ReactElement } from "react";

import type { ReadFailureView } from "../../common/views/cluster-details";
import type {
  OtherControlPlaneContract,
  OtherControlPlaneDetails,
  OtherControlPlaneMachines,
  OtherControlPlanePlace,
} from "../../common/views/other-control-plane-details";
import type { Scaling } from "../../common/views/scaling";
import type { ControlPlaneLinks } from "./control-plane-details";
import type { ProvidersOfNode } from "./node-status";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

const WORDS = OTHER_CONTROL_PLANE_WORDS;

// Place (P14, 3)

// The rows of Place that are the object's own, which every place shows: its topology, its kind with its group, the tenant
// of a KamajiControlPlane (SPEC-0028, P17), and the link to its details of the host, where its own spec shows.
function OwnPlaceRows({ place: { topology, kind, tenant, host } }: { place: OtherControlPlanePlace }) {
  return (
    <>
      <TopologyItem topology={topology} testIds={TEST_IDS} />
      <DrawerItem name={WORDS.kind} data-testid={`${TEST_IDS}-place-kind`}>
        <Breakable text={WORDS.kindOf(kind.kind, kind.group)} />
      </DrawerItem>
      {tenant === undefined ? null : (
        <DrawerItem name={WORDS.tenant} data-testid={`${TEST_IDS}-place-tenant`}>
          <TenantValue row={tenant} />
        </DrawerItem>
      )}
      {host === undefined ? null : (
        <DrawerItem name={WORDS.inFreelens} data-testid={`${TEST_IDS}-place-host`}>
          <HostDetailsLink text={host.text} selfLink={host.selfLink} />
        </DrawerItem>
      )}
    </>
  );
}

// Replicas (P14, 4), of a control plane that keeps none: N/A, with why.
function NoReplicasView() {
  return (
    <div data-testid={`${TEST_IDS}-section-replicas`}>
      <DrawerTitle>Replicas</DrawerTitle>
      <DrawerItem name={WORDS.replicas} data-testid={`${TEST_IDS}-no-replicas`}>
        <Words text="N/A" lines={[CONTROL_PLANE_WORDS.noReplicas]} />
      </DrawerItem>
    </div>
  );
}

// Contract (P14, 6): an endpoint that the object does not have, and an object that is not externally managed, have no row.
function ContractView({ contract }: { contract: OtherControlPlaneContract }) {
  const { initialized, endpoint, externallyManaged } = contract;

  return (
    <div data-testid={`${TEST_IDS}-section-contract`}>
      <DrawerTitle>{WORDS.contract}</DrawerTitle>
      <DrawerItem name={WORDS.initialized} data-testid={`${TEST_IDS}-initialized`}>
        <Words text={initialized.text} lines={[initialized.tooltip]} />
      </DrawerItem>
      {endpoint === undefined ? null : (
        <DrawerItem name={WORDS.endpoint} data-testid={`${TEST_IDS}-endpoint`}>
          <Breakable text={endpoint} />
        </DrawerItem>
      )}
      {externallyManaged ? (
        <DrawerItem name={WORDS.externallyManaged} data-testid={`${TEST_IDS}-externally-managed`}>
          {WORDS.externallyManagedYes}
        </DrawerItem>
      ) : null}
    </div>
  );
}

// Machines (P14, 7): how many it controls, with the door to them on their page, and the template of their infrastructure.
function MachinesView({
  machines: { counts, infrastructure },
  kind,
  name,
  links,
}: {
  machines: OtherControlPlaneMachines;
  kind: string;
  name: string;
  links: ControlPlaneLinks;
}) {
  return (
    <div data-testid={`${TEST_IDS}-section-machines`}>
      <DrawerTitle>{WORDS.machines}</DrawerTitle>
      <DrawerItem name={WORDS.machines} data-testid={`${TEST_IDS}-machine-count`}>
        <MachineCountsView
          machines={counts}
          kind={kind}
          name={name}
          door={links.machines}
          tooltip={[CONTROL_PLANE_MEMBER_WORDS.counted]}
          none={<span data-testid={`${TEST_IDS}-no-machines`}>{CONTROL_PLANE_MEMBER_WORDS.noMachines}</span>}
          of={OF_CONTROL_PLANE}
        />
      </DrawerItem>
      {infrastructure === undefined ? null : (
        <DrawerItem name={CONTROL_PLANE_DETAIL_WORDS.infrastructure} data-testid={`${TEST_IDS}-infrastructure`}>
          <ReferenceValue
            reference={infrastructure}
            node={links.nodes?.infrastructure}
            links={links}
            testId={`${TEST_IDS}-infrastructure-reference`}
            of={OF_CONTROL_PLANE}
          />
        </DrawerItem>
      )}
    </div>
  );
}

export interface OtherControlPlaneSectionsProps {
  readonly details: OtherControlPlaneDetails;
  // Its button Scale, as `scaleOfControlPlane` gives it; off for one that is gone (SPEC-0018, P4).
  readonly scaling?: Scaling;
  readonly links: ControlPlaneLinks;
  // The section Place with its Cluster, on the page; in the tree the rows of the place of the node say where it stands,
  // and the other rows of Place follow them.
  readonly inTree: boolean;
  readonly providers: ProvidersOfNode;
  // The view shows this control plane no more, and keeps what it showed: nothing can be asked of it. Its kind went, or
  // its Cluster: one that no Cluster names is no control plane (SPEC-0003, P15).
  readonly gone?: "object" | "cluster";
  // The reads of its kind that failed, for a view with no notice of its own above it.
  readonly reads?: readonly ReadFailureView[];
}

// Status, Place, Replicas, Versions, Contract, Machines and Conditions, each inside an error boundary of its own, keyed
// by the version of the object, and Machines by those of the Machines too.
export function OtherControlPlaneSections({
  details,
  scaling,
  links,
  inTree,
  providers,
  gone,
  reads,
}: OtherControlPlaneSectionsProps): ReactElement {
  const { object, place, replicas, machines, conditions } = details;
  const resetKey = versionOf(object);
  const section = (children: ReactElement, key = resetKey) => <Section resetKey={key}>{children}</Section>;
  const ownPlace = <OwnPlaceRows place={place} />;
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
      {inTree ? section(ownPlace) : status}
      {inTree
        ? status
        : section(
            <ControlPlanePlaceView place={place} cluster={links.cluster}>
              {ownPlace}
            </ControlPlanePlaceView>,
          )}
      {section(
        replicas === undefined ? (
          <NoReplicasView />
        ) : (
          <ReplicasSectionView
            counters={replicas.counters}
            setBy={replicas.setBy}
            targets={{ cluster: links.cluster(place.cluster.namespace, place.cluster.name) }}
            scale={
              gone !== undefined && scaling !== undefined
                ? goneScaling(scaling, gone === "cluster" ? "Cluster" : undefined)
                : scaling
            }
            testIds={TEST_IDS}
          />
        ),
      )}
      {section(<VersionsSectionView versions={details.versions} testIds={TEST_IDS} />)}
      {section(<ContractView contract={details.contract} />)}
      {machines === undefined
        ? null
        : section(
            <MachinesView machines={machines} kind={place.kind.kind} name={nameOf(object) ?? ""} links={links} />,
            `${resetKey} ${details.machinesRevision}`,
          )}
      {conditions === undefined ? null : section(<ConditionsView conditions={conditions} links={links.messages} />)}
    </>
  );
}
