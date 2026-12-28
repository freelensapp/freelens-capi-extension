/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections Bootstrap data and Kubeadm configuration of the node of a KubeadmConfig, and the second of that of a
// KubeadmConfigTemplate (SPEC-0014, P10, P11), from the pure functions of `src/common/views/bootstrap-details.ts`. The
// tree of a Cluster is the one view that draws them. Nothing here links to a Secret or shows a text of the spec.

import { Renderer } from "@freelensapp/extensions";
import { BOOTSTRAP_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import styles from "./cluster-details.module.scss";
import { ReportedFailure } from "./reference-sections";
import { Words } from "./replica-sections";

import type { BootstrapDataSection, KubeadmConfigRow } from "../../common/views/bootstrap-details";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

// Bootstrap data (P11): Data Secret created, why it was not under it, and Data Secret.
export function BootstrapDataView({ section }: { section: BootstrapDataSection }) {
  const { created, why, secretName } = section;

  return (
    <div data-testid="capi-node-section-bootstrap-data">
      <DrawerTitle>{BOOTSTRAP_WORDS.data}</DrawerTitle>
      <DrawerItem name={BOOTSTRAP_WORDS.created} data-testid="capi-node-bootstrap-created">
        <Words text={created} lines={created === "Unknown" ? [BOOTSTRAP_WORDS.createdUnknown] : []} />
        {why === undefined ? null : (
          <div data-testid="capi-node-bootstrap-why">
            <ReportedFailure failure={why} />
          </div>
        )}
      </DrawerItem>
      {secretName === undefined ? null : (
        <DrawerItem name={BOOTSTRAP_WORDS.secret} data-testid="capi-node-bootstrap-secret">
          <div className={styles.whole}>
            <Words text={<Breakable text={secretName} />} lines={[BOOTSTRAP_WORDS.secretNote]} />
          </div>
        </DrawerItem>
      )}
    </div>
  );
}

// Kubeadm configuration (P10): its rows, and "Content: not shown" under them, always.
export function KubeadmConfigurationView({ rows }: { rows: readonly KubeadmConfigRow[] }) {
  return (
    <div data-testid="capi-node-section-kubeadm-configuration">
      <DrawerTitle>{BOOTSTRAP_WORDS.configuration}</DrawerTitle>
      {rows.map(({ id, label, text }) => (
        <DrawerItem key={id} name={label} data-testid={`capi-node-kubeadm-${id}`}>
          {text}
        </DrawerItem>
      ))}
      <DrawerItem name={BOOTSTRAP_WORDS.content} data-testid="capi-node-kubeadm-content">
        <Words text={BOOTSTRAP_WORDS.notShown} lines={[BOOTSTRAP_WORDS.notShownNote]} />
      </DrawerItem>
    </div>
  );
}
