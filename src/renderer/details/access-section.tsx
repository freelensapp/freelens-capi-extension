/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Access of the details of a Cluster (SPEC-0022, P1, P2, P10): whether the workload cluster is in Freelens, the
// credential that is kept, and the Secret of its kubeconfig, each with its buttons. It reads the catalog of the host, and no
// Secret. What it says comes from `src/common/views/cluster-access.ts`; the confirmation, the question about the permission
// and the message to main are those of `src/renderer/writes`.

import { Common, Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import {
  ACCESS_WORDS,
  accessOf,
  accessPlanOf,
  credentialChangesOf,
  removalOf,
} from "../../common/views/cluster-access";
import { metadataOf, nameOf, namespaceOf } from "../../common/views/objects";
import { openedAction } from "../writes/action-state";
import { kubeconfigWriteOf, tellMain } from "../writes/cluster-writes";
import { ActionButton } from "./action-button";
import { CertificatesExpiry } from "./certificates";
import styles from "./cluster-details.module.scss";
import { useClock } from "./reference-sections";

import type { ReactElement } from "react";

import type { KubeconfigAct, KubeconfigRequest } from "../../common/kubeconfig/messages";
import type { ClusterObject } from "../../common/status/index";
import type { AccessButton, AccessFacts, AccessView, CredentialView } from "../../common/views/cluster-access";
import type { KubeconfigWrite } from "../../common/views/write-requests";
import type { Action, ActionPlan } from "../writes/action-state";
import type { DrawnAction } from "./action-button";

const {
  Catalog,
  Component: { DrawerItem, DrawerTitle, Notifications },
} = Renderer;

/** The test ids of the section, which the sessions read; a button is `<button>-<act>`, and "update" for an Update. */
export const ACCESS_IDS = {
  section: "capi-details-section-access",
  freelens: "capi-details-access-freelens",
  credential: "capi-details-access-credential",
  address: "capi-details-access-address",
  kubeconfig: "capi-details-access-kubeconfig",
  button: "capi-details-access",
} as const;

export interface AccessSectionProps extends Pick<AccessFacts, "endpoint" | "initialized" | "probe" | "gone"> {
  readonly cluster: ClusterObject;
}

/** What a confirmation rests on: the Cluster and the catalog, as the section has them at a render. */
interface AccessValue {
  readonly cluster: ClusterObject;
  readonly facts: AccessFacts;
}

/** The section, which follows the catalog and the clock. */
export const AccessSection = observer((props: AccessSectionProps): ReactElement => {
  const { cluster, endpoint, initialized, probe, gone } = props;
  const now = Date.now();
  const management = Catalog.getActiveCluster();
  const facts: AccessFacts = {
    management: management === undefined ? undefined : { id: management.id, name: management.name },
    clusters: Catalog.getAllClusters().map(({ id, name, status, labels }) => ({ id, name, status, labels })),
    gone,
    endpoint,
    initialized,
    probe,
    windows: navigator.userAgent.includes("Windows"),
    now,
  };
  const view = accessOf(cluster, facts);
  const value = { cluster, facts };
  const focus = useKeptFocus();
  // The certificate ends at its time also for a Cluster that is gone: its entry stays in the catalog.
  const changes = credentialChangesOf(view.credential).filter((instant) => instant > now);

  useClock(changes.length === 0 ? undefined : Math.min(...changes), view.credential?.kind === "certificate");

  // Each button of a confirmation keeps its place while it is not drawn, so that the one that it opened follows the value.
  const buttonOf = (row: AccessView["freelens"], act: KubeconfigAct, updating = false) => {
    const button = row.buttons.find((each) => each.act === act && each.updating === updating);

    return (
      <ActionButton<AccessValue, undefined>
        label={button?.label ?? ""}
        testId={`${ACCESS_IDS.button}-${updating ? "update" : act}`}
        button={button === undefined ? undefined : drawnOf(button, view, value)}
        value={value}
        isSame={isSame}
      />
    );
  };
  const open = view.freelens.buttons.find(({ act }) => act === "open");

  return (
    <div data-testid={ACCESS_IDS.section} {...focus}>
      <DrawerTitle>{ACCESS_WORDS.title}</DrawerTitle>
      <DrawerItem name={ACCESS_WORDS.freelens} data-testid={ACCESS_IDS.freelens}>
        <span>{view.freelens.words}</span>
        {buttonOf(view.freelens, "add")}
        {open === undefined ? null : open.off === undefined ? (
          <OpenButton button={open} view={view} />
        ) : (
          buttonOf(view.freelens, "open")
        )}
        {buttonOf(view.freelens, "add", true)}
        {buttonOf(view.freelens, "remove")}
      </DrawerItem>
      {view.credential === undefined ? null : (
        <DrawerItem name={ACCESS_WORDS.credential} data-testid={ACCESS_IDS.credential}>
          <Credential credential={view.credential} />
        </DrawerItem>
      )}
      {view.address === undefined ? null : (
        <DrawerItem name={ACCESS_WORDS.address} data-testid={ACCESS_IDS.address}>
          {view.address}
        </DrawerItem>
      )}
      <DrawerItem name={ACCESS_WORDS.kubeconfig} data-testid={ACCESS_IDS.kubeconfig}>
        <span>{view.kubeconfig.words}</span>
        {buttonOf(view.kubeconfig, "save")}
      </DrawerItem>
    </div>
  );
});

function Credential({ credential }: { credential: CredentialView }) {
  if (credential.kind === "token") return <>{ACCESS_WORDS.token}</>;

  const { expiresAt, tone } = credential;

  return (
    <>
      {`${ACCESS_WORDS.certificate} `}
      <CertificatesExpiry certificates={{ expiresAt, tone, why: undefined }} testIds={ACCESS_IDS.button} />
    </>
  );
}

// "Open" asks nothing: main moves the window to the cluster, and only a failure is told (P2).
function OpenButton({ button, view }: { button: AccessButton; view: AccessView }) {
  return (
    <>
      {" "}
      {/* No `data-capi-opens`: the walk of the pass would press it, and leave the management cluster. */}
      <button
        type="button"
        className={styles.actionButton}
        data-testid={`${ACCESS_IDS.button}-open`}
        aria-label={button.name}
        onClick={(event) => {
          event.stopPropagation();
          openCluster(button, view).catch((error: unknown) => {
            // `tellMain` throws on what is not on its list: a defect of the code, and nothing was sent.
            Common.logger.error(`[CAPI] ${button.name}: ${String(error)}`);
          });
        }}
      >
        {button.label}
      </button>
    </>
  );
}

async function openCluster(button: AccessButton, view: AccessView): Promise<void> {
  const write = writeOf(button, view, []);

  if (write === undefined) return;

  const outcome = await tellMain(write);

  if (outcome.state !== "told" || outcome.end === "done") return;
  Notifications.error([outcome.words, outcome.message].filter((part) => part !== undefined).join(" "));
}

// The write is that of the Cluster and of the entry that the button was pressed for: another Cluster of the same name is
// not what the user confirms.
function drawnOf(button: AccessButton, view: AccessView, opened: AccessValue): DrawnAction<AccessValue, undefined> {
  const { cluster } = opened;

  return {
    name: button.name,
    off: button.off,
    actionOf: (read): Action<undefined> => {
      const uid = metadataOf(cluster)?.uid;

      return {
        title: accessPlanOf(button, cluster, opened.facts).title,
        object: {
          kind: "Cluster",
          namespace: namespaceOf(cluster) ?? "",
          name: nameOf(cluster) ?? "",
          cluster: nameOf(cluster),
        },
        initial: undefined,
        plan: (): ActionPlan => {
          const now = read();
          const facts = metadataOf(now.cluster)?.uid === uid ? now.facts : { ...now.facts, gone: true };
          const { lines, ...plan } = accessPlanOf(button, now.cluster, facts);
          const write = writeOf(button, view, lines);

          return { ...plan, writes: write === undefined ? [] : [write] };
        },
      };
    },
  };
}

function writeOf(
  { act, updating }: AccessButton,
  { place, entry }: AccessView,
  lines: readonly string[],
): KubeconfigWrite | undefined {
  if (place === undefined) return undefined;

  const ofCluster: KubeconfigRequest = { verb: "kubeconfig", act, ...place };
  // An entry is removed by what it says of itself: it can be of an earlier Cluster, or of another id of this one's.
  const message = act === "remove" && entry !== undefined ? (removalOf(entry) ?? ofCluster) : ofCluster;

  // A file that is saved is told by the Cluster, which need not be in the catalog.
  return kubeconfigWriteOf(message, {
    lines,
    entry: act === "save" ? place.name : (entry?.name ?? place.name),
    updating,
  });
}

// Whether two values are of the same place: another uid there is the end of the Cluster, which the confirmation says.
function isSame(one: AccessValue, other: AccessValue): boolean {
  return (
    one.facts.management?.id === other.facts.management?.id &&
    namespaceOf(one.cluster) === namespaceOf(other.cluster) &&
    nameOf(one.cluster) === nameOf(other.cluster)
  );
}

// The button that adds or removes a cluster leaves the section as its action ends, and the focus would be on nothing: it
// goes to the first button of the section then (SPEC-0022, "Standard or ad hoc, themes, processes"). Never while a
// confirmation is open, nor once the focus has left the section by the hand of the user.
function useKeptFocus() {
  const section = useRef<HTMLDivElement>(null);
  const within = useRef(false);
  const isOpen = openedAction() !== undefined;

  useEffect(() => {
    if (isOpen || !within.current || document.activeElement !== document.body) return;
    section.current?.querySelector("button")?.focus();
  });

  return {
    ref: section,
    onFocus: () => {
      within.current = true;
    },
    onBlur: () => {
      // The confirmation takes the focus as it opens, and gives it back.
      if (openedAction() === undefined) within.current = false;
    },
  };
}
