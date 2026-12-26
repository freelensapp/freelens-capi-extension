/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the drawer of the page of the control planes holds for the address of a KubeadmControlPlaneTemplate (SPEC-0011,
// P7, P13, P15): the template, read by one `get` as the details open (`control-plane-template-read.ts`), with the time
// of the read, the metadata of the host, the ClusterClass among its owners a button to the details of that class
// (SPEC-0012, P9), the sections of `control-plane-template-details.tsx`, and its events around them (SPEC-0017, P1). A
// template that is not there says so in two sentences, always both, and a refusal says the permission that the read
// takes and shows nothing else.
//
// The frame, the title and the focus are those of the drawer of the page (`control-plane-details-drawer.tsx`), which
// mounts this for each address: a template that opens again is read again.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useState } from "react";
import { controlPlaneTemplateDetailsOf } from "../../common/views/control-plane-template-details";
import { detailsAddressOf } from "../../common/views/details-address";
import { groupOf, namespaceOf, versionOf } from "../../common/views/objects";
import { CONTROL_PLANE_TEMPLATE_WORDS } from "../../common/views/words";
import { ControlPlaneTemplateRead } from "../reads/control-plane-template-read";
import styles from "./cluster-details.module.scss";
import { Pending, Section, TextButton } from "./cluster-details-v1beta2";
import { ControlPlaneTemplateSections, TEST_IDS } from "./control-plane-template-details";
import { ObjectEvents } from "./events-section";
import { MetadataView, Refusal, useClock } from "./reference-sections";

import type { ReactNode } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { OwnerAddress } from "../../common/views/owner-address";
import type { ControlPlaneTemplateState } from "../reads/control-plane-template-read";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { DetailsKind, OwnerReference } from "./reference-sections";

const {
  Component: { LocaleDate },
} = Renderer;

const WORDS = CONTROL_PLANE_TEMPLATE_WORDS;
const OF_TEMPLATE: DetailsKind = { testIds: TEST_IDS, noStatus: WORDS.noStatus };

interface Props {
  // The template, by its group, its kind, its namespace and its name.
  readonly address: OwnerAddress;
  // The way to the details of a ClusterClass on its page (SPEC-0012, P9).
  readonly host: Pick<ViewHost, "openClusterClass">;
}

// The ClusterClass among the owners of a template, a button to its details, in the namespace of the template, since an
// owner is in the namespace of what it owns, and with no read of the class; any other owner is text (P13, 1; SPEC-0012,
// P9).
function classOwnerNameOf(
  namespace: string,
  openClusterClass: ViewHost["openClusterClass"],
): (owner: OwnerReference) => ReactNode {
  return ({ apiVersion, kind, name }) =>
    kind === "ClusterClass" && groupOf(apiVersion) === "cluster.x-k8s.io" ? (
      <TextButton
        onOpen={() => openClusterClass(namespace, name)}
        opens={`cluster-class:${detailsAddressOf(namespace, name)}`}
        label={WORDS.openClass(name)}
      >
        {name}
      </TextButton>
    ) : (
      name
    );
}

type ReadState = Extract<ControlPlaneTemplateState, { state: "read" }>;

// The template as it was read, with the time of the read, since nothing follows it (P15). The model and the instant of
// the rollout follow the clock all the same.
function ReadTemplate({ template: { object, at }, host }: { template: ReadState } & Pick<Props, "host">) {
  const data = object as unknown as KubeObjectData;
  const details = controlPlaneTemplateDetailsOf(data, Date.now());
  const resetKey = versionOf(data);

  useClock(details.nextChange);

  return (
    <div className={styles.details} data-testid={`${TEST_IDS}-view`}>
      <ObjectEvents object={data}>
        <p className={styles.remark} data-testid={`${TEST_IDS}-read-at`}>
          {WORDS.readAt}
          <LocaleDate date={new Date(at)} />
          {WORDS.readAgain}
        </p>
        <Section resetKey={resetKey}>
          <MetadataView object={object} ownerName={classOwnerNameOf(namespaceOf(data) ?? "", host.openClusterClass)} />
        </Section>
        <ControlPlaneTemplateSections details={details} resetKey={resetKey} />
      </ObjectEvents>
    </div>
  );
}

// One read for each mount, which the drawer makes for each address and each opening. A read that did not end well shows
// the words of its state and nothing else: never the object, whose answer holds the kubeadm configuration.
export const ControlPlaneTemplateDrawerBody = observer(({ address: { namespace, name }, host }: Props) => {
  const [read] = useState(() => new ControlPlaneTemplateRead(namespace, name));
  const { state } = read;

  useEffect(() => read.start(), [read]);

  switch (state.state) {
    case "pending":
      return <Pending />;
    case "not-found":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-not-found">
          <div>{WORDS.notFound(name, namespace)}</div>
          <div>{WORDS.goneSince}</div>
        </div>
      );
    case "refused":
    case "failed":
      return (
        <div className={styles.state} role="status" data-testid="capi-details-unread">
          <div>{WORDS.unread(name, namespace)}</div>
          <Refusal
            messages={[state.failure.message]}
            permission={state.state === "refused" ? WORDS.permission : undefined}
            of={OF_TEMPLATE}
          />
        </div>
      );
    case "read":
      return <ReadTemplate template={state} host={host} />;
  }
});
