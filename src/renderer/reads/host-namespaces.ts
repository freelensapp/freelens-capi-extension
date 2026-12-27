/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The namespaces that the host holds, with their labels, for the selector of an ExtensionConfig (SPEC-0015, "What the
// views read", P11, 5): the store of the host, which the host loads itself. The extension adds no read of them.
//
// Where the user of the host lists the namespaces that he may read in its settings, the host lists none of the cluster
// and makes an object for each of those names, with no label
// (freelens:packages/core/src/renderer/components/namespaces/store.ts at v2.2.0). Every namespace of a cluster has the
// label `kubernetes.io/metadata.name`, which its API server writes, so a store with no label at all tells such a list,
// or one that is not loaded yet.

import { Renderer } from "@freelensapp/extensions";

import type { HostNamespaces } from "../../common/views/extension-config-details";

// The namespaces of the store of the host; a render or a reaction that reads it follows the store. None, with no label,
// where the host gives no store.
export function hostNamespaces(): HostNamespaces {
  const store = Renderer.K8sApi.namespaceStore as typeof Renderer.K8sApi.namespaceStore | undefined;
  const items = (store?.items ?? []).map((namespace) => ({
    name: namespace.getName(),
    labels: (namespace.metadata.labels ?? {}) as Readonly<Record<string, string>>,
  }));

  return { labelsKnown: items.some(({ labels }) => Object.keys(labels).length > 0), items };
}
