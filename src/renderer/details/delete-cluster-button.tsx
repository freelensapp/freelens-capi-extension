/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The bin of the toolbar of a Cluster (SPEC-0026, P1, P2, "The button") and the action that it opens. What it says and
// writes comes from `cluster-deletion.ts`; the confirmation, the question about the permission and the request are those
// of `src/renderer/writes`, and the list of the Nodes is that of `management-nodes-read.ts`: nothing is sent from here.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useCallback, useState } from "react";
import { deletionOf, deletionPlanOf } from "../../common/views/cluster-deletion";
import { DELETION_WORDS } from "../../common/views/words";
import { managementNodesRead } from "../reads/management-nodes-read";
import { openAction } from "../writes/action-state";
import { ToolbarIcon } from "./toolbar-icon";

import type { ReactElement } from "react";

import type { DeletionSource } from "../../common/views/cluster-deletion";
import type { WriteTarget } from "../../common/views/write-requests";
import type { Action } from "../writes/action-state";

const {
  Component: { ErrorBoundary },
} = Renderer;

/** The test id that the sessions and the walk of the pass read. */
export const DELETE_CLUSTER = "capi-delete-cluster";

/**
 * The action on the Cluster as it is now: its plan reads the source again at each render of the confirmation. `target`
 * keeps the uid of this moment, the only one that a request ever has (P3). Each action has a read of the Nodes of its
 * own, which starts as the confirmation opens (P5).
 */
export function deleteClusterActionOf(target: WriteTarget, source: DeletionSource): Action<undefined> {
  const { kind, namespace, name, uid } = target;
  const read = managementNodesRead();

  return {
    title: DELETION_WORDS.title(name),
    // With no Cluster of its own: the row would repeat the object.
    object: { kind, namespace, name, cluster: undefined, uid },
    initial: undefined,
    opened: read.start,
    plan: () => deletionPlanOf(target, source(), read.nodes()),
  };
}

export interface DeleteClusterButtonProps {
  readonly source: DeletionSource;
}

/** The bin, on, or off with why; nothing where the deletion is not there. */
export const DeleteClusterButton = observer(({ source }: DeleteClusterButtonProps): ReactElement | null => {
  const deletion = deletionOf(source());

  if (deletion.state === "none") return null;

  const press = (opener: HTMLElement) => {
    // As the stores are at the press, and not at the last render.
    const now = deletionOf(source());

    if (now.state === "offered") openAction(deleteClusterActionOf(now.target, source), opener);
  };

  return (
    <ToolbarIcon
      testId={DELETE_CLUSTER}
      icon="delete"
      label={DELETION_WORDS.button}
      why={deletion.state === "off" ? deletion.why : undefined}
      onPress={press}
    />
  );
});

/** What a drawer gives to its view of a Cluster, and what it draws in its toolbar. */
export interface DrawerDeletion {
  /** The same as long as the address is, since an effect of the view rests on it. */
  readonly onDeletion: (source: DeletionSource | undefined) => void;
  readonly toolbar: ReactElement | undefined;
}

/**
 * The bin of a drawer whose view hands over what the deletion reads. What was handed over is kept with the address of
 * the drawer at that moment: a drawer that shows something else has no bin until the view of that hands its own, so the
 * boundary, which a new address resets, never draws the Cluster before under it.
 */
export function useDeletion(address: string): DrawerDeletion {
  const [handed, setHanded] = useState<{ readonly address: string; readonly source: DeletionSource }>();
  const onDeletion = useCallback(
    (source: DeletionSource | undefined) => setHanded(source === undefined ? undefined : { address, source }),
    [address],
  );

  return {
    onDeletion,
    toolbar:
      handed?.address === address ? (
        <ErrorBoundary resetKey={address}>
          <DeleteClusterButton source={handed.source} />
        </ErrorBoundary>
      ) : undefined,
  };
}
