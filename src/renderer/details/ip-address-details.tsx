/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of an IPAddressClaim and of an IPAddress (SPEC-0015, P7), one content for each kind wherever they open:
// over the list of the page of the IP addresses (`ip-address-details-drawer.tsx`), with the metadata of the host first
// and the events last, under the line of the newest Warning (SPEC-0017, P1, P4); and in the panel in the details of the
// host, without the metadata and without the events, which are the host's there (SPEC-0004, P16; SPEC-0017, P7). The
// nodes of the two kinds in the tree of a Cluster draw the sections Pool and Address alone, `NodeIpamSections`, whose
// Status and Place stay those of a node (SPEC-0008, P1).
//
// The sections are drawn from the pure functions of `src/common/views/ip-address-details.ts`, each inside an error
// boundary of its own, keyed by the versions of the object and of those that it shows of the others: Status, Place,
// Pool, Address and Conditions for a claim; Status, only while it is deleting, Place, which holds its pool, and Address
// for an address. The view of one object, with its states, its clock, its reads and the object that is not there any
// more, is that of the kinds with replicas (`replica-details.tsx`), called once for each kind.
//
// A claim and its address open each other, and the Cluster and the Machine of the claim, on their pages (P13); a pool
// and the owner of a claim are links to the details of the host. No mark of state is derived here (SPEC-0003, "How a
// view uses it"): the health of a pool comes from the result of the model, as that of the claim does.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useRef } from "react";
import { healthCell } from "../../common/views/cluster-cells";
import { ipAddressClaimRowOf, ipAddressRowOf } from "../../common/views/context";
import { detailsAddressOf, ipAddressDetailsAddressOf } from "../../common/views/details-address";
import { ipAddressClaimDetailsOf, ipAddressDetailsOf } from "../../common/views/ip-address-details";
import { controllerOwnerOf } from "../../common/views/ip-addresses";
import { groupOf, versionOf } from "../../common/views/objects";
import { IP_ADDRESS_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { MarkView } from "../components/marks";
import { IP_ADDRESS_VIEW_KINDS } from "../reads/cluster-namespace-read";
import styles from "./cluster-details.module.scss";
import {
  ConditionsView,
  HealthMark,
  Lines,
  Marks,
  Pending,
  ReadFailureLines,
  Section,
  Since,
  viewHostOf,
} from "./cluster-details-v1beta2";
import { NO_LINKS } from "./kind-details-drawer";
import { NodeStatusView } from "./node-status";
import { ClusterValue, CopyButton, clusterOwnerNameOf, DoorButton, Refusal } from "./reference-sections";
import { replicaViewsOf } from "./replica-details";
import { Words } from "./replica-sections";

import type { ReactElement, ReactNode } from "react";

import type { IPAddressClaimObject, KubeObjectData, ObjectStatus } from "../../common/status/index";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ClaimPool, ContextIndex, IPAddressClaimRow, IPAddressRow, KindObjects } from "../../common/views/context";
import type {
  AddressSection,
  IPAddressClaimDetails,
  IPAddressClaimPlace,
  IPAddressDetails,
  IPAddressPlace,
  OwnerView,
  PoolSection,
} from "../../common/views/ip-address-details";
import type { IpamOfNode } from "../../common/views/node-details";
import type { ClusterPlace, Refused } from "../../common/views/reference-sections";
import type { IPAddress } from "../api/ip-address/ip-address-v1beta2";
import type { IPAddressClaim } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind, OwnerReference } from "./reference-sections";
import type { ReplicaLinks, ReplicaShown, ReplicaSource } from "./replica-details";
import type { ReplicasTarget } from "./replica-sections";

const {
  Component: { DrawerItem, DrawerTitle, MaybeLink },
  Navigation,
} = Renderer;

const WORDS = IP_ADDRESS_WORDS;

const IPAM = "ipam.cluster.x-k8s.io";

// What begins the test ids of the details of a claim and of an address.
const CLAIM_TEST_IDS = "capi-ip-address-claim";
const ADDRESS_TEST_IDS = "capi-ip-address";

// What the states of a view of one object say of its kind, in the words of a view of one Cluster (SPEC-0004, P25;
// DESIGN.md, "Words"), with the permission that a read of its kind in a namespace takes (SPEC-0001, R6.4).
const CLAIM_VIEW = {
  kind: "IPAddressClaim",
  plural: "IPAddressClaims",
  permission: `get, list and watch on ipaddressclaims of ${IPAM}`,
};
const ADDRESS_VIEW = {
  kind: "IPAddress",
  plural: "IPAddresses",
  permission: `get, list and watch on ipaddresses of ${IPAM}`,
};

// What the parts that the details of other kinds draw too take of a kind (`reference-sections.tsx`): no section of the
// two kinds has a flag of `status.initialization`, the one part that takes the words of an object with no status.
function kindOf(testIds: string): DetailsKind {
  return { testIds, noStatus: "" };
}

// The reads that a view of a claim or of an address takes: those of every view, with the objects of the two kinds.
export interface IPAddressSource extends ReplicaSource {
  ipAddressClaims(): KindObjects<IPAddressClaimObject>;
  ipAddresses(): KindObjects;
}

// The targets of the links of the sections (P13): the details of the Machine of a claim, on the page of the Machines,
// and those of a claim and of an address, on the page of the IP addresses, each of the namespace of the object.
interface IPAddressLinks extends ReplicaLinks {
  readonly machine: (name: string) => ReplicasTarget;
  readonly claim: (name: string) => ReplicasTarget;
  readonly address: (name: string) => ReplicasTarget;
}

// The parts of the sections

// An object of a kind of a provider: a link to the details of the host, which open over these, else its text.
function HostLink({ selfLink, children }: { selfLink: string | undefined; children: ReactElement }): ReactElement {
  if (selfLink === undefined) return children;
  return (
    <MaybeLink to={Navigation.getDetailsUrl(selfLink)} onClick={(event) => event.stopPropagation()}>
      {children}
    </MaybeLink>
  );
}

// A value that the view does not have: why, and what the cluster answered, with the permission of the read.
function Unread({
  words,
  refused,
  of,
  testId,
}: {
  words: readonly string[];
  refused: Refused | undefined;
  of: DetailsKind;
  testId: string;
}) {
  return (
    <>
      <div className={styles.remark} data-testid={testId}>
        {words.join(" ")}
      </div>
      {refused === undefined ? null : <Refusal messages={refused.messages} permission={refused.permission} of={of} />}
    </>
  );
}

// A pool as an object names it (P4, P7): its kind and its name, a link to the details of the host, else text, with what
// a link by a definition alone rests on, or why the tree has none, in the tooltip; its group, as written, under it; and
// why it was not read, with what the cluster answered.
function PoolValue({ pool, of, testId }: { pool: PoolSection; of: DetailsKind; testId: string }) {
  const { cell, group, unread } = pool;
  // The cell of the list says the group in its tooltip too, and there why it is text: here both are in sight.
  const lines = unread === undefined ? cell.tooltip.filter((line) => line !== group) : [];

  return (
    <>
      <Words
        text={
          <HostLink selfLink={cell.selfLink}>
            <Breakable text={cell.text} />
          </HostLink>
        }
        lines={lines}
        testId={testId}
      />
      {cell.pending ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
      {group === "" ? null : <div data-testid={`${testId}-group`}>{group}</div>}
      {unread === undefined ? null : (
        <Unread words={unread.words} refused={unread} of={of} testId={`${testId}-unread`} />
      )}
    </>
  );
}

// The rows of a pool, those of the section Pool of a claim and those of the section Place of an address, whose names
// say that they are of the pool: the pool, its health by the rule of its role with the mark of freshness, and its
// `Ready` with its message nested. A pool that was not read has no health to show, and one that writes no `Ready` no
// such row.
function PoolRows({
  pool,
  links,
  testIds,
  names,
}: {
  pool: PoolSection;
  links: MessageLinks;
  testIds: string;
  names: { readonly health: string; readonly ready: string };
}) {
  const { read } = pool;
  const cell = read === undefined ? undefined : healthCell(read.status);
  const ready = read?.ready;

  return (
    <>
      <DrawerItem name="Pool" data-testid={`${testIds}-pool`}>
        <PoolValue pool={pool} of={kindOf(testIds)} testId={`${testIds}-pool-reference`} />
      </DrawerItem>
      {cell === undefined ? null : (
        <DrawerItem name={names.health} data-testid={`${testIds}-pool-health`}>
          <Marks>
            <HealthMark cell={cell} testId={`${testIds}-pool-mark`} />
            {cell.stale.length === 0 ? null : (
              <Words
                text={<MarkView mark={{ word: "stale", tone: "vague" }} data-testid={`${testIds}-pool-stale`} />}
                lines={cell.stale.map(({ cause, detail }) => (detail === undefined ? cause : `${cause}, ${detail}`))}
              />
            )}
          </Marks>
        </DrawerItem>
      )}
      {ready === undefined ? null : (
        <DrawerItem name={names.ready} data-testid={`${testIds}-pool-ready`}>
          <div>
            {`${ready.condition.status ?? "N/A"}, ${ready.condition.reason ?? "N/A"}`}
            <Since since={ready.since} />
          </div>
          <Lines lines={ready.lines} links={links} />
        </DrawerItem>
      )}
    </>
  );
}

// Pool, of a claim and of a node of the tree (P7).
export function PoolSectionView({
  pool,
  links,
  testIds,
}: {
  readonly pool: PoolSection;
  readonly links: MessageLinks;
  readonly testIds: string;
}): ReactElement {
  return (
    <div data-testid={`${testIds}-section-pool`}>
      <DrawerTitle>Pool</DrawerTitle>
      <PoolRows pool={pool} links={links} testIds={testIds} names={{ health: "Health", ready: "Ready" }} />
    </div>
  );
}

// The address with its prefix, and its copy control (P7): where the frame has no clipboard, the control selects the
// text.
function AddressText({ text, testIds }: { text: string; testIds: string }) {
  const value = useRef<HTMLSpanElement>(null);
  const select = () => {
    const selection = window.getSelection();

    if (value.current === null || selection === null) return;

    const range = document.createRange();

    range.selectNodeContents(value.current);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  return (
    <>
      <span ref={value} className={styles.annotation} data-testid={`${testIds}-address-text`}>
        {text}
      </span>
      {/* An address that is not written, which the schema requires, is N/A, and nothing to copy. */}
      {text === "N/A" ? null : (
        <CopyButton text={text} label={WORDS.copyAddress} select={select} testId={`${testIds}-address-copy`} />
      )}
    </>
  );
}

// Address (P7), of the two kinds and of their nodes. Of a claim: its IPAddress, a button over `door`, which opens its
// details, or its node in the tree, the address with its prefix and its gateway where it has one; or why there is none.
// Of an IPAddress in its own details, `own`: the address, the gateway, or N/A with why, and the family.
export function AddressSectionView({
  address,
  door,
  testIds,
  own = false,
}: {
  readonly address: AddressSection;
  readonly door: ReplicasTarget | undefined;
  readonly testIds: string;
  readonly own?: boolean;
}): ReactElement {
  const { state, name, text, gateway, family, refused } = address;

  return (
    <div data-testid={`${testIds}-section-address`}>
      <DrawerTitle>Address</DrawerTitle>
      {own || state !== "found" || name === undefined ? null : (
        <DrawerItem name="IPAddress" data-testid={`${testIds}-address-object`}>
          {door === undefined ? (
            <Breakable text={name} />
          ) : (
            <DoorButton door={door}>
              <Breakable text={name} />
            </DoorButton>
          )}
        </DrawerItem>
      )}
      <DrawerItem name="Address" data-testid={`${testIds}-address-value`}>
        {state === "found" ? (
          <AddressText text={text} testIds={testIds} />
        ) : state === "pending" ? (
          <Pending />
        ) : (
          <Unread words={[text]} refused={refused} of={kindOf(testIds)} testId={`${testIds}-address-none`} />
        )}
      </DrawerItem>
      {gateway === undefined && !own ? null : (
        <DrawerItem name="Gateway" data-testid={`${testIds}-address-gateway`}>
          {gateway === undefined ? <Words text="N/A" lines={[WORDS.gatewayNotSet]} /> : gateway}
        </DrawerItem>
      )}
      {own && family !== undefined ? (
        <DrawerItem name="Family" data-testid={`${testIds}-address-family`}>
          {family}
        </DrawerItem>
      ) : null}
    </div>
  );
}

// The sections Pool and Address of the node of a claim or of an address in the tree (P7), each inside an error boundary
// of its own, the IPAddress of a claim a button that selects its node, where the tree holds it (SPEC-0005, P5).
export function NodeIpamSections({
  ipam,
  links,
  openNode,
  own,
  resetKey,
}: {
  readonly ipam: IpamOfNode;
  readonly links: MessageLinks;
  readonly openNode: (node: string) => void;
  // Whether the node is that of an IPAddress, whose section is its own.
  readonly own: boolean;
  readonly resetKey: string;
}): ReactElement {
  const { addressNode } = ipam;
  const door: ReplicasTarget | undefined =
    addressNode === undefined ? undefined : { open: () => openNode(addressNode), opens: `node:${addressNode}` };

  return (
    <>
      <Section resetKey={resetKey}>
        <PoolSectionView pool={ipam.pool} links={links} testIds="capi-node" />
      </Section>
      <Section resetKey={resetKey}>
        <AddressSectionView address={ipam.address} door={door} testIds="capi-node" own={own} />
      </Section>
    </>
  );
}

// Place (P7)

// The Cluster of a claim, as the Cluster column has it: a button when the view read it, else its name with why, or N/A
// for a claim that names none.
function ClusterRow({ place, links, testIds }: { place: IPAddressClaimPlace; links: IPAddressLinks; testIds: string }) {
  const { cluster, clusterCell } = place;

  return (
    <DrawerItem name="Cluster" data-testid={`${testIds}-place-cluster`}>
      {cluster === undefined ? (
        <Words text={clusterCell.text} lines={clusterCell.tooltip === undefined ? [] : [clusterCell.tooltip]} />
      ) : (
        <ClusterValue
          cluster={cluster}
          cell={clusterCell}
          door={links.cluster(cluster.namespace, cluster.name)}
          of={kindOf(testIds)}
        />
      )}
    </DrawerItem>
  );
}

// The Machine of a claim (P5): a button to its details, or why there is none, in the place of the owner, which has a
// row of its own; N/A for a claim that nothing controls.
function MachineRow({ place, links, testIds }: { place: IPAddressClaimPlace; links: IPAddressLinks; testIds: string }) {
  const { machineCell: cell, machineRefused: refused } = place;

  return (
    <DrawerItem name="Machine" data-testid={`${testIds}-place-machine`}>
      {cell.pending ? (
        <Pending />
      ) : cell.link ? (
        <DoorButton door={links.machine(cell.text)}>
          <Breakable text={cell.text} />
        </DoorButton>
      ) : cell.text === "N/A" ? (
        <Words text={cell.text} lines={cell.tooltip} />
      ) : (
        <Unread
          // The permission of a read that was held back follows the answer of the cluster, not the words of the cell.
          words={refused === undefined ? cell.tooltip : [WORDS.notRead]}
          refused={refused}
          of={kindOf(testIds)}
          testId={`${testIds}-place-machine-none`}
        />
      )}
    </DrawerItem>
  );
}

// The controller owner of a claim (P5, P7), beside the Machine that names it: a link to the details of the host, or
// text with why, and the spinner while its definition loads.
function OwnerRow({ owner, testIds }: { owner: OwnerView; testIds: string }) {
  return (
    <DrawerItem name="Owner" data-testid={`${testIds}-place-owner`}>
      <Words
        text={
          <HostLink selfLink={owner.selfLink}>
            <Breakable text={owner.text} />
          </HostLink>
        }
        lines={owner.tooltip}
        testId={`${testIds}-owner`}
      />
      {owner.pending ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
    </DrawerItem>
  );
}

function ClaimPlaceView({ place, links }: { place: IPAddressClaimPlace; links: IPAddressLinks }) {
  return (
    <div data-testid={`${CLAIM_TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <ClusterRow place={place} links={links} testIds={CLAIM_TEST_IDS} />
      <MachineRow place={place} links={links} testIds={CLAIM_TEST_IDS} />
      {place.owner === undefined ? null : <OwnerRow owner={place.owner} testIds={CLAIM_TEST_IDS} />}
    </div>
  );
}

// The claim that an address names (fact 4), a button to its details when the view read it, else its name, with why it
// was not read under it, or that it is not there, which names it too.
function ClaimValue({ claim, links }: { claim: IPAddressPlace["claim"]; links: IPAddressLinks }) {
  if (claim.address !== undefined) {
    return (
      <DoorButton door={links.claim(claim.name)}>
        <Breakable text={claim.name} />
      </DoorButton>
    );
  }
  return (
    <>
      {claim.why === WORDS.claimMissing(claim.name) ? null : <Breakable text={claim.name} />}
      {claim.why === undefined ? null : (
        <Unread
          words={[claim.why]}
          refused={claim.refused}
          of={kindOf(ADDRESS_TEST_IDS)}
          testId={`${ADDRESS_TEST_IDS}-claim-none`}
        />
      )}
      {claim.pending ? (
        <>
          {" "}
          <Pending />
        </>
      ) : null}
    </>
  );
}

function AddressPlaceView({ place, links }: { place: IPAddressPlace; links: IPAddressLinks }) {
  const { claim, ofClaim, pool, poolOfClaim, remark } = place;

  return (
    <div data-testid={`${ADDRESS_TEST_IDS}-section-place`}>
      <DrawerTitle>Place</DrawerTitle>
      <DrawerItem name="Claim" data-testid={`${ADDRESS_TEST_IDS}-place-claim`}>
        <ClaimValue claim={claim} links={links} />
      </DrawerItem>
      {ofClaim === undefined ? null : (
        <>
          <ClusterRow place={ofClaim} links={links} testIds={ADDRESS_TEST_IDS} />
          <MachineRow place={ofClaim} links={links} testIds={ADDRESS_TEST_IDS} />
        </>
      )}
      <PoolRows
        pool={pool}
        links={links.messages}
        testIds={ADDRESS_TEST_IDS}
        names={{ health: "Pool health", ready: "Pool Ready" }}
      />
      {poolOfClaim === undefined ? null : (
        <DrawerItem name={WORDS.poolOfClaim} data-testid={`${ADDRESS_TEST_IDS}-pool-of-claim`}>
          <PoolValue
            pool={poolOfClaim}
            of={kindOf(ADDRESS_TEST_IDS)}
            testId={`${ADDRESS_TEST_IDS}-pool-of-claim-reference`}
          />
        </DrawerItem>
      )}
      {remark === undefined ? null : (
        <p className={styles.remark} data-testid={`${ADDRESS_TEST_IDS}-no-claim`}>
          {remark}
        </p>
      )}
    </div>
  );
}

// The sections of the two kinds

interface SectionsProps<Row, Details> {
  readonly shown: ReplicaShown<Row, Details>;
  readonly links: IPAddressLinks;
  readonly providers: ProvidersOfNode;
  readonly reads: readonly ReadFailureView[];
}

type ClaimShown = ReplicaShown<IPAddressClaimRow, IPAddressClaimDetails>;
type AddressShown = ReplicaShown<IPAddressRow, IPAddressDetails>;

// The key of the boundaries of the sections: the version of the object, which a watch changes with it, and those of the
// objects that the sections show beside it, or how each is not there, since what they say of them changes while the
// object does not.
function poolKey({ read }: ClaimPool): string {
  return read.state === "found" ? versionOf(read.object) : read.state;
}

function claimKey({ claim, address, pool }: IPAddressClaimRow): string {
  return `${versionOf(claim)} ${address.state === "found" ? versionOf(address.object) : address.state} ${poolKey(pool)}`;
}

function addressKey({ address, claim, pool }: IPAddressRow): string {
  return `${versionOf(address)} ${claim.state === "found" ? claimKey(claim.row) : claim.state} ${poolKey(pool)}`;
}

function ClaimSections({
  shown: { row, details },
  links,
  providers,
  reads,
}: SectionsProps<IPAddressClaimRow, IPAddressClaimDetails>) {
  const { place, pool, address, conditions } = details;
  const resetKey = claimKey(row);

  return (
    <>
      <Section resetKey={resetKey}>
        <NodeStatusView
          status={details.status}
          links={links.messages}
          providers={providers}
          reads={reads}
          testId="capi-details-section-status"
        />
      </Section>
      <Section resetKey={resetKey}>
        <ClaimPlaceView place={place} links={links} />
      </Section>
      <Section resetKey={resetKey}>
        <PoolSectionView pool={pool} links={links.messages} testIds={CLAIM_TEST_IDS} />
      </Section>
      <Section resetKey={resetKey}>
        <AddressSectionView
          address={address}
          door={address.name === undefined ? undefined : links.address(address.name)}
          testIds={CLAIM_TEST_IDS}
        />
      </Section>
      {conditions === undefined ? null : (
        <Section resetKey={resetKey}>
          <ConditionsView conditions={conditions} links={links.messages} />
        </Section>
      )}
    </>
  );
}

// The Status of an address is there only while it is deleting (P7), so the refresh of the IPAddresses that failed,
// which the details of the other kinds say in its row Freshness, stands before the sections while there is no Status.
function AddressSections({
  shown: { row, details },
  links,
  providers,
  reads,
}: SectionsProps<IPAddressRow, IPAddressDetails>) {
  const { status, place, section } = details;
  const resetKey = addressKey(row);

  return (
    <>
      {status !== undefined ? (
        <Section resetKey={resetKey}>
          <NodeStatusView
            status={status}
            links={links.messages}
            providers={providers}
            reads={reads}
            testId="capi-details-section-status"
          />
        </Section>
      ) : reads.length === 0 ? null : (
        <div className={styles.state} role="status" data-testid={`${ADDRESS_TEST_IDS}-reads`}>
          {reads.map((view) => (
            <ReadFailureLines key={view.descriptor.kind} view={view} />
          ))}
        </div>
      )}
      <Section resetKey={resetKey}>
        <AddressPlaceView place={place} links={links} />
      </Section>
      <Section resetKey={resetKey}>
        <AddressSectionView address={section} door={undefined} testIds={ADDRESS_TEST_IDS} own />
      </Section>
    </>
  );
}

// The views (P7; "What the views read")

// The place of a claim that names no Cluster, for the view of one object, which opens nothing of a Cluster from it.
const NO_CLUSTER: ClusterPlace = { namespace: "", name: "", read: "not-found", messages: [], permission: undefined };

// The page of the IP addresses publishes its reads, as those of the other kinds do, and theirs hold no claim of a list.
function isIPAddressSource(source: ClusterSource): source is IPAddressSource {
  return "ipAddressClaims" in source;
}

// The links of the sections of the two kinds, over the pages of the extension (P13). The names in a message are text:
// P7 gives them no door. The provider that a cause names has its own (SPEC-0016, P14).
function linksOf(
  links: Omit<ReplicaLinks, "messages">,
  _source: IPAddressSource,
  namespace: string,
  host: ViewHost,
): IPAddressLinks {
  return {
    ...links,
    machine: (name) => ({
      open: () => host.openMachine(namespace, name),
      opens: `machine:${detailsAddressOf(namespace, name)}`,
    }),
    claim: (name) => ({
      open: () => host.openIPAddressClaim(namespace, name),
      opens: `ip-address:${detailsAddressOf(namespace, name)}`,
    }),
    address: (name) => ({
      open: () => host.openIPAddress(namespace, name),
      opens: `ip-address:${ipAddressDetailsAddressOf(namespace, name)}`,
    }),
    messages: { ...NO_LINKS, openProvider: host.openProvider },
  };
}

// The names of the owners of a claim in the metadata (P7; SPEC-0004, P32): its controller owner, a link to the details
// of the host as in its Place, a Cluster that the view read, a link to its details, and any other as text.
function claimOwnerNameOf({ row, details }: ClaimShown, links: IPAddressLinks): (owner: OwnerReference) => ReactNode {
  const controller = controllerOwnerOf(row.claim);
  const { cluster, owner: view } = details.place;
  const clusterName =
    cluster === undefined ? undefined : clusterOwnerNameOf(cluster, links.cluster(cluster.namespace, cluster.name));

  return (owner) =>
    view?.selfLink !== undefined &&
    owner.kind === controller?.kind &&
    owner.name === controller.name &&
    groupOf(owner.apiVersion) === controller.group ? (
      <HostLink selfLink={view.selfLink}>
        <Breakable text={owner.name} />
      </HostLink>
    ) : (
      (clusterName?.(owner) ?? owner.name)
    );
}

// Those of an address (P7): its claim, a button to its details, and its pool, a link by P4.
function addressOwnerNameOf({ details }: AddressShown, links: IPAddressLinks): (owner: OwnerReference) => ReactNode {
  const { claim, pool } = details.place;

  return (owner) => {
    const group = groupOf(owner.apiVersion);

    if (claim.address !== undefined && owner.kind === "IPAddressClaim" && owner.name === claim.name && group === IPAM) {
      return (
        <DoorButton door={links.claim(claim.name)}>
          <Breakable text={claim.name} />
        </DoorButton>
      );
    }
    return owner.kind === pool.kind && owner.name === pool.name && group === pool.group ? (
      <HostLink selfLink={pool.cell.selfLink}>
        <Breakable text={owner.name} />
      </HostLink>
    ) : (
      owner.name
    );
  };
}

// The results of the model that the details show: that of the claim, whose wait turns with the time, and that of the
// pool.
function* claimResultsOf(_index: ContextIndex, { row, details }: ClaimShown): Iterable<ObjectStatus | undefined> {
  yield row.status;
  yield details.pool.read?.status;
}

function* addressResultsOf(_index: ContextIndex, { row, details }: AddressShown): Iterable<ObjectStatus | undefined> {
  yield row.status;
  yield details.place.pool.read?.status;
}

// The view of one claim, from the reads of the page or from stores of its own.
export const { SourcedView: SourcedIPAddressClaimView } = replicaViewsOf<
  IPAddressClaimObject,
  IPAddressSource,
  IPAddressClaimRow,
  IPAddressClaimDetails,
  IPAddressLinks
>({
  view: CLAIM_VIEW,
  testIds: CLAIM_TEST_IDS,
  viewKinds: IP_ADDRESS_VIEW_KINDS,
  sourceOf: (read) => read,
  isSource: isIPAddressSource,
  objectsOf: (source) => source.ipAddressClaims(),
  shownOf: (claim, { index, now, memo }) => {
    const row = ipAddressClaimRowOf(index, claim, now, memo);

    return { row, details: ipAddressClaimDetailsOf(index, row) };
  },
  objectOf: ({ row }) => row.claim,
  clusterOf: ({ details }) => details.place.cluster ?? NO_CLUSTER,
  resultsOf: claimResultsOf,
  linksOf,
  ownerName: claimOwnerNameOf,
  Sections: ClaimSections,
});

// That of one address.
export const { SourcedView: SourcedIPAddressView } = replicaViewsOf<
  KubeObjectData,
  IPAddressSource,
  IPAddressRow,
  IPAddressDetails,
  IPAddressLinks
>({
  view: ADDRESS_VIEW,
  testIds: ADDRESS_TEST_IDS,
  viewKinds: IP_ADDRESS_VIEW_KINDS,
  sourceOf: (read) => read,
  isSource: isIPAddressSource,
  objectsOf: (source) => source.ipAddresses(),
  shownOf: (address, { index, now, memo }) => {
    const row = ipAddressRowOf(index, address, now, memo);

    return { row, details: ipAddressDetailsOf(index, row) };
  },
  objectOf: ({ row }) => row.address,
  clusterOf: ({ details }) => details.place.ofClaim?.cluster ?? NO_CLUSTER,
  resultsOf: addressResultsOf,
  linksOf,
  ownerName: addressOwnerNameOf,
  Sections: AddressSections,
});

// The panels in the details of the host (SPEC-0004, P16, S5): the same content, after the metadata of the host, without
// them and without the events (SPEC-0017, P7), from the reads of the page of the IP addresses while it is mounted and
// reads the namespace, else from stores of their own.

export interface IPAddressClaimPanelProps extends Renderer.Component.KubeObjectDetailsProps<IPAddressClaim>, ViewHost {}

export interface IPAddressPanelProps extends Renderer.Component.KubeObjectDetailsProps<IPAddress>, ViewHost {}

export const IPAddressClaimPanel = observer(
  ({ object, ...props }: IPAddressClaimPanelProps): ReactElement => (
    <SourcedIPAddressClaimView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);

export const IPAddressPanel = observer(
  ({ object, ...props }: IPAddressPanelProps): ReactElement => (
    <SourcedIPAddressView
      namespace={object.getNs() ?? ""}
      name={object.getName()}
      host={viewHostOf(props)}
      metadata={false}
    />
  ),
);
