/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the runtime extensions (SPEC-0015, "The page \"Runtime Extensions\"", P10): the ExtensionConfigs of the
// whole cluster, whatever the filter of the namespaces selects, with their details over the list, each row made by the
// cells of `extension-config-cells.ts` from a row that `extensionConfigRowOf` computes.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves the kind at v1beta2 (SPEC-0004, P20). It reads its stores through the subscription of the layout
// (SPEC-0004, P19), each through one adapter of the page: the ExtensionConfigs, a kind with no namespace, which its reads
// load over the whole cluster and follow, and as its dependent store the ClusterClasses of the namespaces of the filter,
// for "Used by" of the details alone; it holds the read of the providers as the page of the Clusters does (SPEC-0006,
// P20). The namespaces that a selector matches are those of the store of the host, which the host loads: the page adds no
// read of them, and never reads a Secret or a Service (P14).
//
// An extension is of no namespace and of no Cluster, so the page has no column and no filter of either. It has one
// parameter, `details`, the name of the ExtensionConfig whose details show in the drawer over the list (SPEC-0004, P6,
// P15). While it is mounted, it gives its reads to the panel of an ExtensionConfig in the details of the host too
// (SPEC-0004, P16).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { extensionConfigRowOf } from "../../common/views/context";
import { parseExtensionConfigAddress } from "../../common/views/details-address";
import { extensionConfigRowCells } from "../../common/views/extension-config-cells";
import { nextChangeOf } from "../../common/views/next-change";
import { isListReady, listNotices } from "../../common/views/read-state";
import { EXTENSION_CONFIG_WORDS as WORDS } from "../../common/views/words";
import { ExtensionConfig } from "../api/extension-config/extension-config-v1beta2";
import { NoticeView } from "../components/notice";
import { extensionContextOf } from "../details/extension-config-details";
import { ExtensionConfigDetailsDrawer } from "../details/extension-config-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { hostNamespaces } from "../reads/host-namespaces";
import { storeKey, storesKey } from "../reads/page-reads";
import { extensionConfigPageKinds, extensionConfigsKind, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, PENDING_RANK } from "./clusters-page-v1beta2";
import {
  ActivityCellView,
  head as columnHead,
  HeadlineCellView,
  HealthCellView,
  headerWith,
  KindListModel,
  kindAvailability,
  kindAvailabilityWords,
  LinesCellView,
  PageState,
  useKindListReads,
} from "./kind-list";
import styles from "./runtime-extensions-page.module.scss";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ClusterObject, ExtensionConfigObject, KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, ExtensionConfigRow, KindObjects } from "../../common/views/context";
import type { ExtensionConfigRowCells } from "../../common/views/extension-config-cells";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ExtensionConfigApi } from "../api/extension-config/extension-config-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { ExtensionConfigSource } from "../details/extension-config-details";
import type { DefinitionReads } from "../reads/definitions";
import type { ExtensionConfigPageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiExtensionConfigsTable";

// The title of the page and of its sidebar entry, "Runtime Extensions".
export const PAGE_TITLE = ExtensionConfig.crd.title;

// The definition of ExtensionConfigs, by its name (SPEC-0001, A2), and its group.
export const EXTENSION_CONFIG_DEFINITION = "extensionconfigs.runtime.cluster.x-k8s.io";
const GROUP = "runtime.cluster.x-k8s.io";

// The plural of the kind, as the words of the page name it.
const NOUN = "ExtensionConfigs";

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-runtime-extensions";
const CELL_TEST_ID = "capi-extension";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (P10; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Endpoint"), id: "endpoint", sortBy: "endpoint", className: styles.endpoint },
  { title: head("Handlers"), id: "handlers", sortBy: "handlers", className: styles.handlers },
  { title: head("Namespaces"), id: "namespaces", sortBy: "namespaces", className: styles.namespaces },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves ExtensionConfigs at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
export function availability(): Availability {
  return kindAvailability(ExtensionConfig.kind, EXTENSION_CONFIG_DEFINITION, GROUP);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  tooltip: styles.tooltip,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, ExtensionConfig.kind, NOUN, GROUP)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

// What the page keeps for its mount (`kind-list.tsx`), with what it reads beside its rows.
export class ExtensionConfigListModel extends KindListModel<ExtensionConfig> {
  kinds(): ExtensionConfigPageKinds {
    return extensionConfigPageKinds(this.store);
  }
}

// The reads of the page, as the details of the extension and the panel of an ExtensionConfig in the details of the host
// take them (SPEC-0004, P31). A view tells whose reads a mounted page publishes by its members: this one has
// `extensionConfigs`, and none of the members of the other pages.
export class ExtensionConfigPageSource implements ExtensionConfigSource {
  readonly #model: ExtensionConfigListModel;

  constructor(model: ExtensionConfigListModel) {
    this.#model = model;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  // The page reads no Cluster: an extension is of none.
  clusters(): KindObjects<ClusterObject> {
    return { key: undefined, items: [] };
  }

  extensionConfigs(): KindObjects {
    return { key: this.#model.key, items: this.#model.items as unknown as readonly KubeObjectData[] };
  }

  // The ClusterClasses of the namespaces that the page has loaded, for "Used by" alone.
  extensionClasses(): KindObjects {
    const store = this.#model.kinds().classes.store as PageStore | undefined;

    return {
      key: store === undefined ? undefined : storeKey(store),
      items: this.#model.loadedOf(store) as unknown as readonly KubeObjectData[],
    };
  }

  objects(): ContextObjects {
    return extensionContextOf(this.reads);
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  kinds(): (KindDescriptor & { readonly key: string })[] {
    const { store, key } = this.#model;

    return [{ ...extensionConfigsKind(store), key }, ...noticeKindsOf(this.#model.kinds(), store)];
  }
}

// The page reads no definition by its name: an extension names no object of another kind.
const NO_REFERENCES: readonly string[] = [];

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// What sorts after every text.
const LAST_TEXT = "\uffff";

// The parameter of the page, as the host gives it: the name of the ExtensionConfig of the details (SPEC-0004, P6).
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface RuntimeExtensionsListProps {
  readonly extensionStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the ExtensionConfigs, from the store of the host for ExtensionConfigs at v1beta2.
const RuntimeExtensionsList = observer(({ extensionStore, details, extension }: RuntimeExtensionsListProps) => {
  const [model] = useState(() => new ExtensionConfigListModel(extensionStore));
  const [source] = useState(() => new ExtensionConfigPageSource(model));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const { key, items } = model;

  model.shows(items.length);

  const kinds = model.kinds();
  const { stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const rowsAdapter = model.reads.adapterOf(extensionStore as unknown as HostStore<ExtensionConfig>);
  const dependentAdapters = stores
    .filter((store) => store !== extensionStore)
    .map((store) => model.reads.adapterOf(store));
  const index = source.index();
  const namespaces = hostNamespaces();
  const now = Date.now();

  model.memo.sweep();

  const shownOf = (
    config: ExtensionConfig,
  ): { readonly row: ExtensionConfigRow; readonly cells: ExtensionConfigRowCells } => {
    const row = extensionConfigRowOf(index, config as unknown as ExtensionConfigObject, now, model.memo);

    return { row, cells: extensionConfigRowCells(row, namespaces) };
  };
  const rows = new Map(items.map((config) => [config.getId(), shownOf(config)] as const));
  const cellsOf = (config: ExtensionConfig): ExtensionConfigRowCells | undefined => rows.get(config.getId())?.cells;
  const notices = listNotices(
    state,
    { ...extensionConfigsKind(extensionStore), key },
    noticeKindsOf(kinds, extensionStore),
    items.length,
    providersObjects(),
  );
  const ready = isListReady(state, key, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const address = parseExtensionConfigAddress(details?.get());
  const openDetails = (name: string) => details?.set(name);
  // Every way from the details to another view (`view-doors.ts`; P13); an ExtensionConfig opens in the page itself,
  // through its own parameter.
  const host: ViewHost = { ...viewDoors(extension), openExtensionConfig: openDetails };
  // The name of an ExtensionConfig in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-extension-config]") ?? [];

    [...names].find((name) => name.dataset.capiExtensionConfig === value)?.focus();
  };

  useKindListReads(model, {
    layoutKey,
    referenceIds: NO_REFERENCES,
    next: nextChangeOf(
      [...rows.values()].map(({ row }) => row.status),
      now,
    ),
  });

  // The reads of the page, for the panel of an ExtensionConfig in the details of the host, while the page is mounted
  // (SPEC-0004, P16).
  useEffect(() => publishPageSource(source), [source]);

  // The rank of a mark of state, the name after it (P10); a row whose marks show the spinner sorts after every other.
  const ranked = (config: ExtensionConfig, rankOf: (cells: ExtensionConfigRowCells) => number) => {
    const cells = cellsOf(config);

    return [cells === undefined || cells.pending ? PENDING_RANK : rankOf(cells), config.getName()];
  };
  // The sorting of the columns (P10; SPEC-0004, P28): an extension with no endpoint and a selector that counts no
  // namespace sort after every other.
  const sortingCallbacks = {
    name: (config: ExtensionConfig) => config.getName(),
    endpoint: (config: ExtensionConfig) => cellsOf(config)?.endpoint.sort ?? LAST_TEXT,
    handlers: (config: ExtensionConfig) => cellsOf(config)?.handlers.sort ?? 0,
    namespaces: (config: ExtensionConfig) => cellsOf(config)?.namespaces.sort ?? PENDING_RANK,
    activity: (config: ExtensionConfig) => ranked(config, (cells) => cells.activity.sort),
    condition: (config: ExtensionConfig) => ranked(config, (cells) => cells.health.sort),
    status: (config: ExtensionConfig) => cellsOf(config)?.status.text ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (config: ExtensionConfig) => -config.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no ExtensionConfig (SPEC-0004, P25).
  const inPlaceOfRows = ready && items.length === 0 ? notices.inPlaceOfRows : undefined;

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {notices.overList.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<ExtensionConfig, ExtensionConfigApi>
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
        onDetails={(config: ExtensionConfig) => openDetails(config.getName())}
        renderHeaderTitle={PAGE_TITLE}
        customizeHeader={headerWith({ header, chip: undefined, testIdPrefix: PAGE_TEST_ID })}
        // With no row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words
        // of the Empty state, which name the cluster and no namespace of the filter, given to the host only then, so that
        // its spinner shows before, and its own words when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "condition", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-empty`}>
                      {WORDS.empty}
                    </div>
                  ),
                }
              : {}),
        }}
        // The fields of the host, and the words of the cells (P10), made at each call from the row.
        searchFilters={[
          (config: ExtensionConfig) => config.getSearchFields(),
          (config: ExtensionConfig) => [...(cellsOf(config)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(config: ExtensionConfig) => {
          const cells = cellsOf(config);
          const name = config.getName();

          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-extension-config={name}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(name);
                }}
              >
                {name}
              </button>
            </WithTooltip>,
            cells === undefined ? null : (
              <LinesCellView cell={cells.endpoint} testId={cellId("endpoint")} classes={CLASSES} />
            ),
            cells === undefined ? null : (
              <LinesCellView cell={cells.handlers} testId={cellId("handlers")} classes={CLASSES} />
            ),
            cells === undefined ? null : (
              <LinesCellView cell={cells.namespaces} testId={cellId("namespaces")} classes={CLASSES} />
            ),
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />
            ),
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <HealthCellView
                cell={cells.health}
                none={cells.health.none === "deleting" ? WORDS.deleting : "No health"}
                cellTestId={CELL_TEST_ID}
              />
            ),
            // The Status (P10): N/A, with "Not written yet" in the tooltip, while there is no `Discovered`.
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <HeadlineCellView
                cell={cells.status}
                none={WORDS.notWritten}
                cellTestId={CELL_TEST_ID}
                classes={CLASSES}
              />
            ),
            <KubeObjectAge object={config} />,
          ];
        }}
      />
      <ExtensionConfigDetailsDrawer
        address={address}
        page={source}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface RuntimeExtensionsPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page, whose navigation opens the other views.
  readonly extension: Renderer.LensExtension;
}

// The page of the runtime extensions: the list once the cluster serves the kind at v1beta2, else the state that says why
// not. The list is keyed by the identity of its store, so that a store that the host replaces starts a new list.
export const RuntimeExtensionsPage = observer(({ params, extension }: RuntimeExtensionsPageProps) => {
  const state = availability();
  const store = state.state === "list" ? storeOfModel(ExtensionConfig) : undefined;
  const details = params.details as DetailsParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (store === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return <RuntimeExtensionsList key={storeKey(store)} extensionStore={store} details={details} extension={extension} />;
});
