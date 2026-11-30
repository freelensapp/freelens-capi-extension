/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Whether the details of the host are open in the frame (SPEC-0005, P17; SPEC-0028, P17): the host says it in the
// address, by its parameter `kube-details`, which holds the address of the object whose details are open, and which
// `hideDetails` writes with an empty value. The views read it through a parameter of the address that the extension
// API makes, which is observable; they never write it but through `hideDetails`.

import { Renderer } from "@freelensapp/extensions";

let hostDetails: { get(): string | undefined } | undefined;

export function hostDetailsOpen(): boolean {
  hostDetails ??= Renderer.Navigation.createPageParam({ name: "kube-details", defaultValue: "" });
  return (hostDetails.get() ?? "") !== "";
}
