/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page "IP Addresses" (SPEC-0015, P1 to P5, P8, P9): the list layout of the host, with no selection, no menu and no
// remove button of the host, whose rows are the IPAddressClaims of the namespaces that the page has loaded, each with
// its IPAddress, its Cluster, its Machine and its pool, and with the marks that the status model of SPEC-0003 gives it,
// made by the cells of `ip-address-cells.ts` from a row that `ipAddressClaimRowOf` computes; over it, a notice holds the
// IPAddresses that are the address of no claim (`unclaimed-addresses.tsx`).
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves IPAddressClaims at `v1beta2` (SPEC-0004, P20). The store of the layout is that of the claims, and the
// stores of what their rows join are its dependent stores: the Clusters, the IPAddresses, the Machines, and the kinds of
// pool that the claims read name, each through its definition (P4). The page reads them through the subscription of the
// layout (SPEC-0004, P19), each through one adapter, within the budget of the watches of a page, holds the read of the
// providers as the page of the Clusters holds it (SPEC-0006, P20), and says what the host hands it of the reads in words,
// in the place of the rows or over the list (SPEC-0004, P25, P34). It reads no MachineHealthCheck, which no rule of the
// model of a claim takes, no Secret and no KubeadmConfig ("Safety"). It is an `observer`, and follows when the host
// registers the API of a kind that it reads (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters: `cluster`, the address of the Cluster whose claims alone the list shows, with its chip
// in the header of the list (SPEC-0008, P2), and `details`, the address of the claim, or of the IPAddress, whose
// details are open over the list (SPEC-0004, P6): a name opens those of its claim, and an address of a row or of the
// notice its own (P2, P9). The search of the host narrows the notice too: the page reads it from the parameter of the
// address that the host keeps it in (P9). The details take the reads of the page, which it publishes while it is
// mounted, for the panels of the two kinds in the details of the host too (P7; SPEC-0004, P16, P31).
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx`.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ipAddressClaimRowOf } from "../../common/views/context";
import {
  detailsAddressOf,
  ipAddressDetailsAddressOf,
  parseDetailsAddress,
  parseIPAddressesAddress,
} from "../../common/views/details-address";
import { rowCells, unclaimedEntriesOf } from "../../common/views/ip-address-cells";
import { listedClaimsOf } from "../../common/views/ip-addresses";
import { nextChangeOf } from "../../common/views/next-change";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { REPLICA_WORDS } from "../../common/views/words";
import { IPAddress } from "../api/ip-address/ip-address-v1beta2";
import { IPAddressClaim } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import { NoticeView } from "../components/notice";
import { IPAddressDetailsDrawer } from "../details/ip-address-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { storeKey, storesKey } from "../reads/page-reads";
import { ipAddressClaimsKind, ipAddressPageKinds, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK } from "./clusters-page-v1beta2";
import styles from "./ip-addresses-page.module.scss";
import {
  ActivityCellView,
  ClusterCellView,
  ClusterChip,
  head as columnHead,
  FilterEmptyWords,
  HeadlineCellView,
  HealthCellView,
  headerWith,
  KindListModel,
  kindAvailability,
  kindAvailabilityWords,
  LinesCellView,
  PageState,
  ReferenceCellView,
  SEARCH,
  TooltipLines,
  useKindListReads,
} from "./kind-list";
import { UnclaimedAddresses } from "./unclaimed-addresses";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactElement } from "react";

import type { ClusterObject, IPAddressClaimObject, KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type {
  ContextIndex,
  ContextObjects,
  KindObjects,
  PoolKindObjects,
  ProviderKindObjects,
} from "../../common/views/context";
import type { IPAddressClaimRowCells } from "../../common/views/ip-address-cells";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { IPAddressClaimApi } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { IPAddressSource } from "../details/ip-address-details";
import type { DefinitionReads } from "../reads/definitions";
import type { IPAddressPageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";
import type { NotListed } from "./kind-list";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, MaybeLink, NamespaceSelectBadge, Spinner, WithTooltip },
  Navigation,
} = Renderer;

// The id of the list, under which the host keeps its sort (SPEC-0015, "Two pages"; SPEC-0004, P5).
export const TABLE_ID = "clusterApiIPAddressClaimsTable";

// The title of the page and of its sidebar entry, "IP Addresses" (SPEC-0015, "Two pages").
export const PAGE_TITLE = IPAddressClaim.crd.title;

// The group of the IPAddressClaims, and their definition, by its name (SPEC-0001, A2).
const GROUP = "ipam.cluster.x-k8s.io";
const CLAIM_DEFINITION = `ipaddressclaims.${GROUP}`;

// The plural of the kind, as the words of the page name it.
const NOUN = "IPAddressClaims";

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-ip-addresses";
const CELL_TEST_ID = "capi-ip-address-claim";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (P2; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Machine"), id: "machine", sortBy: "machine", className: styles.machine },
  { title: head("Pool"), id: "pool", sortBy: "pool", className: styles.pool },
  { title: head("Address"), id: "address", sortBy: "address", className: styles.address },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves IPAddressClaims at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
function availability(): Availability {
  return kindAvailability(IPAddressClaim.kind, CLAIM_DEFINITION, GROUP);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  tooltip: styles.tooltip,
  nameButton: styles.nameButton,
  link: styles.link,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20), with the group of
// the kind (SPEC-0015, "Two pages").
function NotListedState({ availability: state }: { availability: NotListed }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, IPAddressClaim.kind, NOUN, GROUP)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (SPEC-0015, "What the views read"). The model of a claim takes its Cluster and the read of the
// providers (SPEC-0003, "What it takes and returns"); the rows join the Machines, the IPAddresses and the pools. Every
// other kind, the MachineHealthChecks among them, which the page does not read, is given as not served, so that the
// indexes build nothing of it.
function contextObjectsOf(
  reads: ReadsState,
  kinds: IPAddressPageKinds,
  claims: KindObjects<IPAddressClaimObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: NONE,
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
    ipam: {
      claims,
      addresses: objectsOf(kinds.addresses),
      pools: new Map(
        [...kinds.pools].map(([id, kind]): [string, PoolKindObjects] => [
          id,
          { ...objectsOf(kind), resolution: kind.resolution },
        ]),
      ),
      owners: kinds.owners,
    },
  };
}

// The claims of the page as the context holds them: the items of their store, under the key of its reads.
function claimsOf(claimStore: PageStore): KindObjects<IPAddressClaimObject> {
  return { key: storeKey(claimStore), items: claimStore.items as unknown as readonly IPAddressClaimObject[] };
}

// What the page keeps for its mount (`kind-list.tsx`), with what it reads beside its rows: from every claim and every
// address of the namespaces that it has loaded, whatever the filter by Cluster shows of them, and whichever details are
// open, so that neither changes a store of the layout ("What the views read"). It is read in the render: the host makes
// the store of a kind of a definition when it is first asked for it, which a derivation of mobx may not do.
class IPAddressListModel extends KindListModel<IPAddressClaim> {
  kinds(): IPAddressPageKinds {
    return ipAddressPageKinds(
      this.items as unknown as readonly KubeObjectData[],
      this.store,
      this.definitions,
      this.loadedOf<IPAddress>(storeOfModel(IPAddress)) as unknown as readonly KubeObjectData[],
    );
  }
}

// The reads of the page, as the details of the extension and the panels of an IPAddressClaim and of an IPAddress in the
// details of the host take them (P7; SPEC-0004, P31). A view tells whose reads a mounted page publishes by its members:
// this one has `ipAddressClaims`, and none of the members of the other pages.
export class IPAddressPageSource implements IPAddressSource {
  readonly #model: IPAddressListModel;

  constructor(model: IPAddressListModel) {
    this.#model = model;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  clusters(): KindObjects<ClusterObject> {
    return objectsOf(this.#model.kinds().clusters);
  }

  ipAddressClaims(): KindObjects<IPAddressClaimObject> {
    return claimsOf(this.#model.store);
  }

  ipAddresses(): KindObjects {
    return objectsOf(this.#model.kinds().addresses);
  }

  // The pools are in the context, by their own rule (P4), and no object of the page names another kind of a provider.
  providerObjects(): ReadonlyMap<string, ProviderKindObjects> {
    return new Map();
  }

  objects(): ContextObjects {
    return contextObjectsOf(this.reads, this.#model.kinds(), this.ipAddressClaims());
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  kinds(): (KindDescriptor & { readonly key: string })[] {
    const { key, store } = this.#model;

    return [{ ...ipAddressClaimsKind(store), key }, ...noticeKindsOf(this.#model.kinds(), store)];
  }
}

// The search of the list, which the host keeps in the address of the frame, in its parameter `search`
// (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41, at v2.2.0). The page reads it through a
// parameter that the extension API makes, which is observable, and never writes it (P9; `host-details.ts` reads the
// details of the host the same way).
let hostSearch: { get(): string | undefined } | undefined;

function searchOfHost(): string {
  hostSearch ??= Renderer.Navigation.createPageParam({ name: "search", defaultValue: "" });
  return hostSearch.get() ?? "";
}

// The lines of the tooltip of a cell: its text, which the column may cut, then what its cell says of it; none for a
// text that says it all, which the host shows whole in a tooltip of its own. N/A is never cut, and is left out.
function linesOf({ text, tooltip }: { text: string; tooltip: readonly string[] }): readonly string[] {
  return tooltip.length === 0 || text === "N/A" ? tooltip : [text, ...tooltip];
}

// Those lines as the tooltip of a cell that is a link (`ReferenceCellView`).
function tooltipOf(cell: { text: string; tooltip: readonly string[] }): ReactElement | undefined {
  if (cell.tooltip.length === 0) return undefined;
  return (
    <div className={styles.tooltip}>
      <TooltipLines lines={linesOf(cell)} />
    </div>
  );
}

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// The pool of a claim (P2, P4): a link to the details of the host, else text, with its group and why in the tooltip; the
// spinner of the host until its definition and its kind have answered.
function PoolView({ cell }: { cell: IPAddressClaimRowCells["pool"] }) {
  if (cell.pending) return <Spinner data-testid={cellId("pool-pending")} />;
  return (
    <LinesCellView cell={{ text: cell.text, tooltip: linesOf(cell) }} testId={cellId("pool")} classes={CLASSES}>
      {cell.selfLink === undefined ? undefined : (
        <MaybeLink
          to={Navigation.getDetailsUrl(cell.selfLink)}
          className={`${styles.nameButton} ${styles.link}`}
          onClick={(event) => event.stopPropagation()}
        >
          {cell.text}
        </MaybeLink>
      )}
    </LinesCellView>
  );
}

// The address of a claim (P2, P8), a button to the details of its IPAddress, `name`, or N/A with why; the spinner of
// the host until the IPAddresses have answered. The button holds the value of the parameter of those details, by which
// it gets the focus back when they close (SPEC-0004, P15).
function AddressView({
  cell,
  namespace,
  name,
  open,
}: {
  cell: IPAddressClaimRowCells["address"];
  namespace: string;
  name: string | undefined;
  open: (namespace: string, name: string) => void;
}) {
  if (cell.pending) return <Spinner data-testid={cellId("address-pending")} />;
  return (
    <LinesCellView cell={{ text: cell.text, tooltip: linesOf(cell) }} testId={cellId("address")} classes={CLASSES}>
      {name === undefined ? undefined : (
        <button
          type="button"
          className={`${styles.nameButton} ${styles.link}`}
          data-testid={cellId("address-link")}
          data-capi-ip-address={ipAddressDetailsAddressOf(namespace, name)}
          onClick={(event) => {
            event.stopPropagation();
            open(namespace, name);
          }}
        >
          {cell.text}
        </button>
      )}
    </LinesCellView>
  );
}

// The two parameters of the page, as the host gives them: the address of the Cluster whose claims alone the list shows
// (P1; SPEC-0008, P2), and that of the details (SPEC-0004, P6).
type ClusterParam = Renderer.Navigation.PageParam<string>;
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface IPAddressesListProps {
  readonly claimStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the IP addresses, from the store of the host for IPAddressClaims at v1beta2.
const IPAddressesList = observer(({ claimStore, details, cluster, extension }: IPAddressesListProps) => {
  const [model] = useState(() => new IPAddressListModel(claimStore));
  const [source] = useState(() => new IPAddressPageSource(model));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const { key } = model;
  // Every claim that the page read, and those that the list shows, which the filter by Cluster keeps (P1; SPEC-0008,
  // P2), keyed on the array that the model computes anew for each change of the claims or of the reads, never on the
  // array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const read = model.items;
  const filterValue = cluster?.get();
  const [filter, items] = useMemo(() => {
    const address = parseDetailsAddress(filterValue);

    return [address, listedClaimsOf(read, address)] as const;
  }, [read, filterValue]);

  model.shows(items.length);

  const kinds = model.kinds();
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const rowsAdapter = model.reads.adapterOf(claimStore as unknown as HostStore<IPAddressClaim>);
  const dependentAdapters = stores.filter((store) => store !== claimStore).map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds, claimsOf(claimStore)));
  const now = Date.now();

  model.memo.sweep();

  // A row for every claim that the list shows: under the filter by Cluster the others are not evaluated.
  const rows = new Map(
    items.map((claim) => {
      const row = ipAddressClaimRowOf(index, claim, now, model.memo);

      return [claim.getId(), { row, cells: rowCells(row) }] as const;
    }),
  );
  const cellsOf = (claim: IPAddressClaim): IPAddressClaimRowCells | undefined => rows.get(claim.getId())?.cells;
  // The name of the IPAddress of a claim (P8), where the page read it.
  const addressNameOf = (claim: IPAddressClaim): string | undefined => {
    const address = rows.get(claim.getId())?.row.address;

    return address?.state === "found" ? address.name : undefined;
  };
  // The IPAddresses that are the address of no claim, under the filter by Cluster and the search of the host (P9).
  const search = searchOfHost();
  const unclaimed = useMemo(() => unclaimedEntriesOf(index, filter, search), [index, filter, search]);
  const notices = listNotices(
    state,
    { ...ipAddressClaimsKind(claimStore), key },
    noticeKindsOf(kinds, claimStore),
    read.length,
    providersObjects(),
  );
  // Not ready while a load of the claims runs and the list shows no row, so that the words of the Empty state never come
  // before the claims that a running load may bring (SPEC-0004, P19).
  const ready = isListReady(state, key, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const openClaim = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  const openAddress = (namespace: string, name: string) => details?.set(ipAddressDetailsAddressOf(namespace, name));
  // The doors of the page (P13): a claim and an address open their details here, through the parameter of the page,
  // which keeps the filter by Cluster; every other view opens on its own page.
  const host: ViewHost = { ...viewDoors(extension), openIPAddressClaim: openClaim, openIPAddress: openAddress };
  // Removing the chip clears the parameter, an entry of the history of the frame (SPEC-0008, P2). The chip leaves with
  // it: when it held the focus, the search of the layout, the control after it in the header, takes it, so that the
  // keyboard stays where it was.
  const removeFilter = (focused: boolean) => {
    cluster?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chip =
    filter.state === "closed" ? undefined : (
      <ClusterChip
        cluster={filter.state === "cluster" ? filter.name : filter.value}
        onRemove={removeFilter}
        testId={`${PAGE_TEST_ID}-cluster-chip`}
      />
    );
  // What opened the details gets the focus back when they close (SPEC-0004, P15), by the value of their parameter: the
  // name of a claim in the list, the address of its row, or an entry of the notice, which holds the addresses that no
  // row shows (P9).
  const focusName = (value: string) => {
    const openers =
      root.current?.querySelectorAll<HTMLElement>("[data-capi-ip-address-claim], [data-capi-ip-address]") ?? [];

    [...openers]
      .find(({ dataset }) => dataset.capiIpAddressClaim === value || dataset.capiIpAddress === value)
      ?.focus();
  };

  useKindListReads(model, {
    layoutKey,
    referenceIds,
    // The rows alone: the view of the details has a clock of its own.
    next: nextChangeOf(
      [...rows.values()].map(({ row }) => row.status),
      now,
    ),
  });

  // The reads of the page, for the panels of the two kinds in the details of the host, while the page is mounted
  // (SPEC-0004, P16, P31).
  useEffect(() => publishPageSource(source), [source]);

  // The sorting of the columns (P2; SPEC-0004, P28): the Cluster and the Pool by their pairs, the Activity by its tuple,
  // which the host compares element by element; a row whose marks of state show the spinner sorts after every other.
  const sortingCallbacks = {
    name: (claim: IPAddressClaim) => claim.getName(),
    namespace: (claim: IPAddressClaim) => claim.getNs() ?? "",
    cluster: (claim: IPAddressClaim) => [...(cellsOf(claim)?.cluster.sort ?? [])],
    machine: (claim: IPAddressClaim) => cellsOf(claim)?.machine.sort ?? "",
    pool: (claim: IPAddressClaim) => [...(cellsOf(claim)?.pool.sort ?? [])],
    address: (claim: IPAddressClaim) => cellsOf(claim)?.address.sort ?? "",
    activity: (claim: IPAddressClaim) => [...(cellsOf(claim)?.activitySort ?? [PENDING_RANK])],
    condition: (claim: IPAddressClaim) => {
      const cells = cellsOf(claim);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.condition.sort;
    },
    status: (claim: IPAddressClaim) => cellsOf(claim)?.status.sort ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (claim: IPAddressClaim) => -claim.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no claim at all (SPEC-0004, P25); a
  // filter by Cluster that keeps none of those that it read has the words of that filter (`FilterEmptyWords`).
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {notices.overList.length === 0 && unclaimed.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
          {/* Another filter or another search is another notice, which shows its first entries (P9). */}
          <UnclaimedAddresses key={JSON.stringify([filterValue, search])} entries={unclaimed} open={openAddress} />
        </div>
      )}
      <KubeObjectListLayout<IPAddressClaim, IPAddressClaimApi>
        key={layoutKey}
        tableId={TABLE_ID}
        className={styles.list}
        store={rowsAdapter}
        dependentStores={dependentAdapters}
        items={items}
        isReady={ready}
        // No selection and no menu in the rows, and no remove button of the host whatever its store holds selected
        // (SPEC-0001, A7; SPEC-0004, P19). The menu of each row is an empty cell, as the header always has one, so that
        // the columns of the rows line up with their heads. The own key `onRemove` holds undefined, which the layout
        // spreads over its own. A click on a row opens the details of the extension, never those of the host (SPEC-0004,
        // P13, P15).
        isSelectable={false}
        renderItemMenu={() => null}
        addRemoveButtons={{ onRemove: undefined }}
        onDetails={(claim: IPAddressClaim) => openClaim(claim.getNs() ?? "", claim.getName())}
        renderHeaderTitle={PAGE_TITLE}
        // The chip of the filter by Cluster, and the count of the rows that the list shows (SPEC-0008, P2; SPEC-0004,
        // P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Activity column, the claims that wait first (P2). With no row once the list is ready, a
        // notice stands in the place of the rows (SPEC-0004, P25), else the words of the Empty state, given to the host
        // only then, so that its spinner shows before, and its own words, with the reset of the filters, when a search
        // matches no row.
        tableProps={{
          sortByDefault: { sortBy: "activity", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <FilterEmptyWords
                      filter={filter}
                      read={filter.state === "cluster" ? namespaceRead(state, key, filter.namespace).state : "read"}
                      noun={NOUN}
                      testIdPrefix={PAGE_TEST_ID}
                      classes={CLASSES}
                    />
                  ),
                }
              : {}),
        }}
        // The fields of the host, and the words of the cells (P3), made at each call from the row.
        searchFilters={[
          (claim: IPAddressClaim) => claim.getSearchFields(),
          (claim: IPAddressClaim) => [...(cellsOf(claim)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(claim: IPAddressClaim) => {
          const cells = cellsOf(claim);
          const namespace = claim.getNs() ?? "";
          const name = claim.getName();

          if (cells === undefined) return [];
          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-ip-address-claim={detailsAddressOf(namespace, name)}
                onClick={(event) => {
                  event.stopPropagation();
                  openClaim(namespace, name);
                }}
              >
                {name}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            <ClusterCellView
              cell={cells.cluster}
              open={() => host.openCluster(namespace, cells.cluster.text)}
              cellTestId={CELL_TEST_ID}
              classes={CLASSES}
            />,
            cells.machine.pending ? (
              <Spinner data-testid={cellId("machine-pending")} />
            ) : (
              <ReferenceCellView
                cell={{ ...cells.machine, tooltip: tooltipOf(cells.machine) }}
                open={() => host.openMachine(namespace, cells.machine.text)}
                testId={cellId("machine")}
                classes={CLASSES}
              />
            ),
            <PoolView cell={cells.pool} />,
            <AddressView cell={cells.address} namespace={namespace} name={addressNameOf(claim)} open={openAddress} />,
            cells.pending ? <Spinner /> : <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />,
            cells.pending ? (
              <Spinner />
            ) : (
              <HealthCellView
                cell={cells.condition}
                none={cells.condition.none === "deleting" ? REPLICA_WORDS.deleting(IPAddressClaim.kind) : "No health"}
                cellTestId={CELL_TEST_ID}
              />
            ),
            cells.pending ? (
              <Spinner />
            ) : (
              <HeadlineCellView
                cell={cells.status}
                none={cells.status.none}
                cellTestId={CELL_TEST_ID}
                classes={CLASSES}
              />
            ),
            <KubeObjectAge object={claim} />,
          ];
        }}
      />
      <IPAddressDetailsDrawer
        address={parseIPAddressesAddress(details?.get())}
        page={source}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface IPAddressesPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // details of a Cluster and of a Machine.
  readonly extension: Renderer.LensExtension;
}

// The page of the IP addresses: the list once the cluster serves IPAddressClaims at v1beta2, else the state that says
// why not (SPEC-0004, P20). The list is keyed by the identity of the store of the claims, so that a store that the host
// replaces starts a new list.
export const IPAddressesPage = observer(({ params, extension }: IPAddressesPageProps) => {
  const state = availability();
  const claimStore = state.state === "list" ? storeOfModel(IPAddressClaim) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (claimStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <IPAddressesList
      key={storeKey(claimStore)}
      claimStore={claimStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
