/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button that opens the details of a KubeadmControlPlaneTemplate on the page of the control planes, in one place for
// the two views that name one: the row Made from of a KubeadmControlPlane (SPEC-0011, P5, P13) and the reference of a
// ClusterClass to the template of its control plane (SPEC-0012, P8). It says `control-plane:<address>` in
// `data-capi-opens` (SPEC-0011, P7), and reads nothing of the template: the details that it opens say when it is not
// there. In the tree of a Cluster neither view draws it.

import { objectAddressOf } from "../../common/views/details-address";
import { CONTROL_PLANE_DETAIL_WORDS } from "../../common/views/words";
import { TextButton } from "./cluster-details-v1beta2";
import { Words } from "./replica-sections";

import type { ReactElement } from "react";

import type { OwnerAddress } from "../../common/views/owner-address";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { ReplicasTarget } from "./replica-sections";

// The door to the details of a template, from the way to the details of a control plane.
export function templateDoorOf(openControlPlane: ViewHost["openControlPlane"], template: OwnerAddress): ReplicasTarget {
  return { open: () => openControlPlane(template), opens: `control-plane:${objectAddressOf(template)}` };
}

export interface TemplateButtonProps {
  // The kind and the name, as the view writes them.
  readonly text: string;
  readonly name: string;
  readonly door: ReplicasTarget;
  // The lines of the tooltip: the group, or the `apiVersion` of the reference as written.
  readonly lines: readonly string[];
  readonly testId?: string;
}

// The kind and the name in one button, with its label (SPEC-0011, "Keyboard and focus") and its tooltip.
export function TemplateButton({ text, name, door, lines, testId }: TemplateButtonProps): ReactElement {
  return (
    <Words
      text={
        <TextButton
          onOpen={door.open}
          opens={door.opens}
          label={CONTROL_PLANE_DETAIL_WORDS.openTemplate(name)}
          testId={testId}
        >
          {text}
        </TextButton>
      }
      lines={lines}
    />
  );
}
