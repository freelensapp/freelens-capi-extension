/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of an ExtensionConfig (SPEC-0015, P11), in two places: the details of the extension, which a row of the
// page of the runtime extensions opens, with the metadata of the host first, under the line of the newest Warning of the
// extension and with its events last (SPEC-0017, P1); and the panel in the details of the host, after its metadata,
// without them and without the events (SPEC-0004, P16; SPEC-0017, P7).
//
// Status, Endpoint, Handlers, Namespaces, Settings, Used by and Conditions are one content in the two, from the pure
// functions of `src/common/views/extension-config-details.ts`, each left out when it has nothing to show and inside an
// error boundary of its own. A path, a query, a user, a bundle and a value of the settings stand in no element, in no
// attribute and in no key (P14): the functions never answer them.
//
// The kind has no namespace: its view looks for it in the read of the whole cluster, which the state holds under
// `WHOLE_CLUSTER`. It takes its reads from the page when it is over its list, and in the panel from the page that is
// mounted when that one reads the two kinds and follows them, and otherwise through stores of its own.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { readFailuresOf } from "../../common/views/cluster-details";
import { clusterViewOf } from "../../common/views/cluster-view";
import { contextVersions, extensionConfigRowOf, indexContext, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { extensionConfigDetailsOf } from "../../common/views/extension-config-details";
import { nextChangeOf } from "../../common/views/next-change";
import { versionOf } from "../../common/views/objects";
import { providersLines } from "../../common/views/providers";
import { isNotFollowed, NO_READS, readOnceAt, WHOLE_CLUSTER } from "../../common/views/read-state";
import { JOINED_KIND_WORDS, EXTENSION_CONFIG_WORDS as WORDS } from "../../common/views/words";
import { ExtensionConfig } from "../api/extension-config/extension-config-v1beta2";
import { Breakable } from "../components/breakable";
import { MarkView } from "../components/marks";
import { mountedPageSource } from "../reads/cluster-source";
import { DefinitionReads } from "../reads/definitions";
import { ExtensionConfigsRead } from "../reads/extension-configs-read";
import { hostNamespaces } from "../reads/host-namespaces";
import { storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import styles from "./cluster-details.module.scss";
import { ConditionsView, Pending, Section, TextButton, ViewState, viewHostOf } from "./cluster-details-v1beta2";
import { ObjectEvents } from "./events-section";
import { NO_LINKS } from "./kind-details-drawer";
import { NodeStatusView } from "./node-status";
import { CopyButton, KeptAt, MetadataView, Refusal, selectContent, useClock } from "./reference-sections";
import { Words } from "./replica-sections";
import { TableBox } from "./table-box";

import type { ReactElement } from "react";

import type { ClusterObject, ExtensionConfigObject } from "../../common/status/index";
import type { ReadFailureView } from "../../common/views/cluster-details";
import type { ContextIndex, ContextObjects, ExtensionConfigRow, KindObjects } from "../../common/views/context";
import type {
  ClassOfExtension,
  EndpointView,
  HandlersView,
  HostNamespaces,
  NamespacesView,
  UsedByLine,
} from "../../common/views/extension-config-details";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ExtensionConfigApi } from "../api/extension-config/extension-config-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MessageLinks, ViewHost, ViewKindWords } from "./cluster-details-v1beta2";
import type { ProvidersOfNode } from "./node-status";
import type { DetailsKind } from "./reference-sections";

const {
  Component: { DrawerItem, DrawerTitle, ErrorBoundary, NamespaceSelectBadge, Table, TableCell, TableHead, TableRow },
} = Renderer;

// What begins the test ids of the sections of an extension; the Status and the Conditions keep those of every details.
const TEST_IDS = "capi-extension-config";

// What the parts that the details of other kinds draw too say of an ExtensionConfig (`reference-sections.tsx`).
const OF_EXTENSION: DetailsKind = { testIds: TEST_IDS, noStatus: WORDS.notWritten };

// What the states of a view of one ExtensionConfig say of its kind (SPEC-0004, P25), with the permission that a read of
// them takes, over the whole cluster alone.
const EXTENSION_CONFIG_VIEW: ViewKindWords = {
  kind: "ExtensionConfig",
  plural: "ExtensionConfigs",
  permission: "get, list and watch on extensionconfigs of runtime.cluster.x-k8s.io",
  wholeCluster: { notFound: WORDS.notFound },
};

// The permission of the read of "Used by" (SPEC-0015, "The states that are not the happy one", Partial).
const CLASSES_PERMISSION = "get, list and watch on clusterclasses of cluster.x-k8s.io";

// Where the view of one ExtensionConfig takes its reads from: the page, or stores of its own.
export interface ExtensionConfigSource extends ClusterSource {
  extensionConfigs(): KindObjects;
  // The ClusterClasses of the namespaces of the filter, for "Used by" alone.
  extensionClasses(): KindObjects;
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of an ExtensionConfig: its model takes the controllers alone (SPEC-0003, "What it takes and returns"), from
// the read of the providers that every view of the frame shares (SPEC-0006, P20). Every kind that no view of it reads is
// given as not served, so that the indexes build nothing of it.
export function extensionContextOf(reads: ReadsState): ContextObjects {
  return {
    reads,
    machines: NONE,
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: NONE,
    clusterClasses: NONE,
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// The reads of the view's own as a source.
class OwnSource implements ExtensionConfigSource {
  readonly definitions = new DefinitionReads();
  // Undefined while the host registered no API of the kind, which a panel of an object of it never sees.
  readonly read: ExtensionConfigsRead | undefined;
  #index: { readonly reads: ReadsState; readonly versions: string; readonly index: ContextIndex } | undefined;

  constructor() {
    const api = storeOfModel(ExtensionConfig)?.api as unknown as ExtensionConfigApi | undefined;

    this.read = api === undefined ? undefined : new ExtensionConfigsRead(api);
  }

  get reads(): ReadsState {
    return this.read?.state ?? NO_READS;
  }

  clusters(): KindObjects<ClusterObject> {
    return NONE;
  }

  extensionConfigs(): KindObjects {
    return this.read?.extensionConfigs() ?? NONE;
  }

  extensionClasses(): KindObjects {
    return this.read?.extensionClasses() ?? NONE;
  }

  objects(): ContextObjects {
    return extensionContextOf(this.reads);
  }

  index(): ContextIndex {
    const objects = this.objects();
    const versions = contextVersions(objects);

    if (this.#index === undefined || this.#index.reads !== objects.reads || this.#index.versions !== versions) {
      this.#index = { reads: objects.reads, versions, index: indexContext(objects) };
    }
    return this.#index.index;
  }

  kinds(): readonly (KindDescriptor & { readonly key: string })[] {
    return this.read?.kinds() ?? [];
  }
}

// Endpoint (P11, 3): text alone, since the Service is of no kind that a view reads, and the Secret of the CA is never
// read (P14).
function EndpointSection({ endpoint: { why, rows } }: { endpoint: EndpointView }) {
  return (
    <div data-testid={`${TEST_IDS}-section-endpoint`}>
      <DrawerTitle>Endpoint</DrawerTitle>
      {why === undefined ? null : (
        <DrawerItem name="Endpoint" data-testid={`${TEST_IDS}-endpoint-none`}>
          {why}
        </DrawerItem>
      )}
      {rows.map(({ id, name, text, remark }) => (
        <DrawerItem key={id} name={name} data-testid={`${TEST_IDS}-endpoint-${id}`}>
          <Breakable text={text} />
          {remark === undefined ? null : (
            <p className={styles.remark} data-testid={`${TEST_IDS}-endpoint-${id}-remark`}>
              <Breakable text={remark} />
            </p>
          )}
        </DrawerItem>
      ))}
    </div>
  );
}

// The name of a handler, as written, with its copy control, since it is the text that a class takes (fact 11).
function HandlerName({ name }: { name: string }) {
  const value = useRef<HTMLSpanElement>(null);

  return (
    <>
      <span ref={value} data-testid={`${TEST_IDS}-handler-name`}>
        <Breakable text={name} />
      </span>{" "}
      {name === "N/A" ? null : (
        <CopyButton
          text={name}
          label={`${WORDS.copyHandler} ${name}`}
          select={() => selectContent(value.current)}
          testId={`${TEST_IDS}-handler-copy`}
        />
      )}
    </>
  );
}

// Handlers (P11, 4): the rows as children of the table, which drops any other (AGENTS.md, "Rules That Fail Silently").
function HandlersSection({ handlers: { rows, none, lastDiscovery } }: { handlers: HandlersView }) {
  return (
    <div data-testid={`${TEST_IDS}-section-handlers`}>
      <DrawerTitle>Handlers</DrawerTitle>
      {lastDiscovery === undefined ? null : (
        <p className={styles.remark} data-testid={`${TEST_IDS}-last-discovery`}>
          {lastDiscovery}
        </p>
      )}
      {none === undefined ? (
        <TableBox label="Handlers" testIds={TEST_IDS}>
          <Table className={`${styles.table} ${styles.handlers}`} scrollable={false}>
            <TableHead flat sticky={false}>
              <TableCell className={styles.partName}>Name</TableCell>
              <TableCell className={styles.partName}>Hook</TableCell>
              <TableCell className={styles.kind}>Timeout</TableCell>
              <TableCell className={styles.kind}>Failure policy</TableCell>
            </TableHead>
            {rows.map(({ name, hook, apiVersion, timeout, failurePolicy }, index) => (
              <TableRow key={`${index}-${name}`} data-testid={`${TEST_IDS}-handler`}>
                <TableCell className={styles.partName}>
                  <HandlerName name={name} />
                </TableCell>
                <TableCell className={styles.partName}>
                  <span className={styles.whole}>
                    <Words
                      text={<Breakable text={hook} />}
                      lines={apiVersion === undefined ? [] : [apiVersion]}
                      testId={`${TEST_IDS}-handler-hook`}
                    />
                  </span>
                </TableCell>
                <TableCell className={styles.kind}>{timeout}</TableCell>
                <TableCell className={styles.kind}>{failurePolicy}</TableCell>
              </TableRow>
            ))}
          </Table>
        </TableBox>
      ) : (
        <div className={styles.remark} data-testid={`${TEST_IDS}-no-handler`}>
          {none}
        </div>
      )}
    </div>
  );
}

function selectorWords(namespaces: NamespacesView): string {
  switch (namespaces.state) {
    case "all":
      return WORDS.allNamespaces;
    case "not-set":
      return WORDS.notSet;
    case "not-valid":
      return WORDS.notValid;
    default:
      return namespaces.selector;
  }
}

// Namespaces (P11, 5): the selector in words, and the namespaces of the store of the host that it selects.
function NamespacesSection({ namespaces }: { namespaces: NamespacesView }) {
  return (
    <div data-testid={`${TEST_IDS}-section-namespaces`}>
      <DrawerTitle>Namespaces</DrawerTitle>
      <DrawerItem name="Selector" data-testid={`${TEST_IDS}-selector`}>
        <Breakable text={selectorWords(namespaces)} />
        {namespaces.state === "not-set" ? <p className={styles.remark}>{WORDS.matchesNone}</p> : null}
      </DrawerItem>
      {namespaces.state === "selected" ? (
        <DrawerItem name="Namespaces" data-testid={`${TEST_IDS}-namespaces`}>
          <div>{WORDS.selected(namespaces.names.length)}</div>
          {namespaces.names.map((name) => (
            <Fragment key={name}>
              <NamespaceSelectBadge namespace={name} />{" "}
            </Fragment>
          ))}
        </DrawerItem>
      ) : namespaces.state === "labels-not-known" ? (
        <DrawerItem name="Namespaces" data-testid={`${TEST_IDS}-namespaces`}>
          {WORDS.noLabels}
        </DrawerItem>
      ) : null}
    </div>
  );
}

// Settings (P11, 6): how many there are, and their keys, and never a value.
function SettingsSection({ keys }: { keys: readonly string[] }) {
  return (
    <div data-testid={`${TEST_IDS}-section-setting-keys`}>
      <DrawerTitle>Settings</DrawerTitle>
      <DrawerItem name="Keys" data-testid={`${TEST_IDS}-setting-keys`}>
        <div>{keys.length}</div>
        {keys.map((key) => (
          <div key={key} className={styles.annotation}>
            <Breakable text={key} />
          </div>
        ))}
      </DrawerItem>
    </div>
  );
}

// A class whose upgrade plan names a handler, a button to its details, with the handler as the class writes it, and the
// mark of one that the status does not hold: a word of fact, in the tone of no health.
function ClassLine({
  of: { namespace, name, handler, discovered },
  openClusterClass,
}: {
  of: ClassOfExtension;
  openClusterClass: ViewHost["openClusterClass"];
}) {
  const address = detailsAddressOf(namespace, name);

  return (
    <div data-testid={`${TEST_IDS}-used-by-class`}>
      <TextButton onOpen={() => openClusterClass(namespace, name)} opens={`cluster-class:${address}`}>
        <Breakable text={address} />
      </TextButton>
      {": "}
      <Breakable text={handler} />
      {discovered ? null : (
        <>
          {" "}
          <MarkView
            mark={{ word: WORDS.notDiscovered, tone: "vague" }}
            data-testid={`${TEST_IDS}-used-by-not-discovered`}
          />
        </>
      )}
    </div>
  );
}

// The classes of the upgrade plan, and how they were read: those found stand also beside a read that is held back in
// part, and that none names a handler is said of a read that is whole alone.
function ClassesLine({
  line: { classes, read },
  openClusterClass,
}: {
  line: Extract<UsedByLine, { form: "classes" }>;
  openClusterClass: ViewHost["openClusterClass"];
}) {
  const waits = read.state === "loading" || read.waiting.length > 0;
  const held = read.state === "not-counted" || read.state === "in-part";

  return (
    <>
      {classes.map((of) => (
        <ClassLine key={detailsAddressOf(of.namespace, of.name)} of={of} openClusterClass={openClusterClass} />
      ))}
      {waits ? (
        <Pending />
      ) : read.state === "not-served" ? (
        JOINED_KIND_WORDS.notServed("ClusterClass", "cluster.x-k8s.io/v1beta2")
      ) : held ? (
        <div data-testid={`${TEST_IDS}-used-by-not-read`}>
          {JOINED_KIND_WORDS.notRead}
          <Refusal
            messages={read.failures.map(({ message }) => message)}
            permission={read.failures.some(({ refused }) => refused) ? CLASSES_PERMISSION : undefined}
            of={OF_EXTENSION}
          />
        </div>
      ) : classes.length === 0 ? (
        WORDS.noClass
      ) : null}
    </>
  );
}

// Used by (P11, 7): a row for each line of fact 12, named by the hooks that the handlers answer.
function UsedBySection({
  lines,
  openClusterClass,
}: {
  lines: readonly UsedByLine[];
  openClusterClass: ViewHost["openClusterClass"];
}) {
  return (
    <div data-testid={`${TEST_IDS}-section-used-by`}>
      <DrawerTitle>Used by</DrawerTitle>
      {lines.map((line) => (
        <DrawerItem
          key={line.hook}
          name={<Breakable text={line.hook} />}
          className={styles.condition}
          data-testid={`${TEST_IDS}-used-by`}
        >
          {line.form === "sentence" ? line.text : <ClassesLine line={line} openClusterClass={openClusterClass} />}
        </DrawerItem>
      ))}
    </div>
  );
}

interface ExtensionConfigSectionsProps {
  readonly row: ExtensionConfigRow;
  readonly source: ExtensionConfigSource;
  readonly namespaces: HostNamespaces;
  readonly links: MessageLinks;
  readonly openClusterClass: ViewHost["openClusterClass"];
  readonly providers: ProvidersOfNode;
  readonly reads: readonly ReadFailureView[];
}

// The sections 2 to 8 of the details, each inside an error boundary of its own, keyed by the version of the extension
// and, where a section says what other objects tell, by what it says.
const ExtensionConfigSections = observer(
  ({ row, source, namespaces, links, openClusterClass, providers, reads }: ExtensionConfigSectionsProps) => {
    const details = extensionConfigDetailsOf(row, namespaces, source.extensionClasses(), source.reads);
    const version = versionOf(row.extension);
    const section = (children: ReactElement, says?: unknown) => (
      <Section resetKey={says === undefined ? version : `${version} ${JSON.stringify(says)}`}>{children}</Section>
    );

    return (
      <>
        {section(
          <NodeStatusView
            status={details.status}
            links={links}
            providers={providers}
            reads={reads}
            testId="capi-details-section-status"
          />,
        )}
        {section(<EndpointSection endpoint={details.endpoint} />)}
        {section(<HandlersSection handlers={details.handlers} />)}
        {section(<NamespacesSection namespaces={details.namespaces} />, details.namespaces)}
        {details.settingKeys.length === 0 ? null : section(<SettingsSection keys={details.settingKeys} />)}
        {details.usedBy.length === 0
          ? null
          : section(<UsedBySection lines={details.usedBy} openClusterClass={openClusterClass} />, details.usedBy)}
        {details.conditions === undefined || details.conditions.length === 0
          ? null
          : section(<ConditionsView conditions={details.conditions} links={links} />)}
      </>
    );
  },
);

export interface ExtensionConfigViewProps {
  // The reads of the page; undefined for the panel, which takes those of the page that is mounted, or its own.
  readonly page?: ExtensionConfigSource;
  readonly name: string;
  readonly host: ViewHost;
  // The metadata of the host and the events, which the details of the extension show and the panel leaves to the host.
  readonly metadata: boolean;
}

type ViewOfSourceProps = Omit<ExtensionConfigViewProps, "page"> & { readonly source: ExtensionConfigSource };

// What a view showed of its extension, kept for one that is not there any more. The view is keyed by the name, so that
// it is never that of another extension.
interface Shown {
  readonly row: ExtensionConfigRow;
  readonly now: number;
}

// The view of one ExtensionConfig: its state, or its sections, from the reads of a source, by the rule and in the words
// of a view of one Cluster (`clusterViewOf`; SPEC-0004, P25), under the namespace of a kind that has none.
const ExtensionConfigView = observer(({ source, name, host, metadata }: ViewOfSourceProps) => {
  const [memo] = useState(() => new StatusMemo());
  const kept = useRef<Shown | undefined>(undefined);
  const extensions = source.extensionConfigs();
  const view = clusterViewOf(source.reads, extensions, WHOLE_CLUSTER, name);
  const extension = view.state === "found" ? view.cluster : undefined;
  const now = Date.now();
  // The read of the providers of the frame, which the Status says after its notes (SPEC-0006, P20).
  const providers = providersObjects();

  memo.sweep();

  if (extension !== undefined) {
    kept.current = { row: extensionConfigRowOf(source.index(), extension as ExtensionConfigObject, now, memo), now };
  }

  // Only a read that ended tells that an extension is gone: one that could not be read says so instead.
  const shown = extension !== undefined || view.state === "not-found" ? kept.current : undefined;

  useClock(
    extension === undefined || shown === undefined ? undefined : nextChangeOf([shown.row.status], now),
    extension !== undefined,
  );

  if (shown === undefined) {
    return view.state === "found" ? null : (
      <ViewState namespace={WHOLE_CLUSTER} name={name} view={view} of={EXTENSION_CONFIG_VIEW} />
    );
  }

  const { row } = shown;
  const resetKey = versionOf(row.extension);
  // The ExtensionConfigs alone: the read of the ClusterClasses is said in "Used by", which needs it.
  const own = source.kinds().filter((kind) => kind.key === extensions.key);
  const sections = (
    <>
      {extension === undefined ? (
        <div className={styles.state} role="status" data-testid="capi-details-gone">
          {WORDS.gone}
        </div>
      ) : null}
      {metadata ? (
        <Section resetKey={resetKey}>
          <MetadataView object={row.extension as unknown as ExtensionConfig} />
        </Section>
      ) : null}
      <ExtensionConfigSections
        row={row}
        source={source}
        namespaces={hostNamespaces()}
        links={{ ...NO_LINKS, openProvider: host.openProvider }}
        openClusterClass={host.openClusterClass}
        providers={{ lines: providersLines(providers), readOnce: readOnceAt(providers) }}
        reads={readFailuresOf(source.reads, own, WHOLE_CLUSTER)}
      />
    </>
  );

  return (
    <div className={styles.details} data-testid="capi-extension-config-details-view">
      <ErrorBoundary resetKey={resetKey}>
        <KeptAt.Provider value={extension === undefined ? shown.now : undefined}>
          {metadata ? <ObjectEvents object={row.extension}>{sections}</ObjectEvents> : sections}
        </KeptAt.Provider>
      </ErrorBoundary>
    </div>
  );
});

// The view with stores of its own, which its mount and its unmount bound, and with the read of the providers of the frame,
// which it holds as a page does (SPEC-0006, P20): without it the marks of state would wait for ever.
const OwnExtensionConfigView = observer((props: Omit<ExtensionConfigViewProps, "page">) => {
  const [source] = useState(() => new OwnSource());

  useEffect(() => source.read?.start(), [source]);
  useEffect(() => holdProvidersRead(), []);

  return <ExtensionConfigView {...props} source={source} />;
});

// Whether the reads that a page published are those of the page of the runtime extensions, which alone gives its kind.
function isSourceOfExtensions(source: ClusterSource): source is ExtensionConfigSource {
  return "extensionConfigs" in source && "extensionClasses" in source;
}

// The view of one ExtensionConfig: over the list from the reads of its page; in the panel from those of the page that is
// mounted, when it reads the kind and follows every kind that it reads (SPEC-0004, P19, P34), and otherwise from its own.
// No namespace of the filter counts here, unlike for a view of one Cluster, since the kind has none.
export const SourcedExtensionConfigView = observer(({ page, ...view }: ExtensionConfigViewProps) => {
  const mounted = mountedPageSource();
  const published =
    mounted !== undefined &&
    isSourceOfExtensions(mounted) &&
    !mounted.kinds().some(({ key }) => isNotFollowed(mounted.reads, key))
      ? mounted
      : undefined;
  const source = page ?? published;

  // Keyed by the name: what a view keeps of one extension never passes to the one that the same drawer or the same panel
  // shows next.
  return source === undefined ? (
    <OwnExtensionConfigView key={view.name} {...view} />
  ) : (
    <ExtensionConfigView key={view.name} {...view} source={source} />
  );
});

export interface ExtensionConfigPanelProps
  extends Renderer.Component.KubeObjectDetailsProps<ExtensionConfig>,
    ViewHost {}

// The panel in the details of the host (SPEC-0004, P16): it takes the name of the object that the host hands it, and
// shows the extension from its reads, never that object, since it also reads the ClusterClasses.
export const ExtensionConfigPanel = observer(({ object, ...props }: ExtensionConfigPanelProps) => (
  <SourcedExtensionConfigView name={object.getName()} host={viewHostOf(props)} metadata={false} />
));
