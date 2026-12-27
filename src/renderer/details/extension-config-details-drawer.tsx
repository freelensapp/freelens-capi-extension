/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of an ExtensionConfig in the extension (SPEC-0015, P11), in the frame of `details-drawer.tsx`: the `Drawer`
// of the host that the page of the runtime extensions renders as a child, open while the parameter `details` of the page
// holds a value (SPEC-0004, P6). The value is the name alone, since the kind has no namespace; one that is no name is said
// here, as written.

import { observer } from "mobx-react";
import { EXTENSION_CONFIG_WORDS } from "../../common/views/words";
import styles from "./cluster-details.module.scss";
import { DetailsDrawer } from "./details-drawer";
import { SourcedExtensionConfigView } from "./extension-config-details";

import type { ExtensionConfigAddress } from "../../common/views/details-address";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { ExtensionConfigSource } from "./extension-config-details";

const KIND = "ExtensionConfig";

export interface ExtensionConfigDetailsDrawerProps {
  readonly address: ExtensionConfigAddress;
  readonly page: ExtensionConfigSource;
  readonly host: ViewHost;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of an ExtensionConfig in the list.
  readonly focusName: (name: string) => void;
}

export const ExtensionConfigDetailsDrawer = observer(
  ({ address, page, host, close, focusName }: ExtensionConfigDetailsDrawerProps) => {
    const name = address.state === "extension" ? address.name : undefined;

    return (
      <DetailsDrawer
        testId="capi-extension-config-details"
        open={address.state !== "closed"}
        title={name === undefined ? (address.state === "invalid" ? KIND : "") : `${KIND}: ${name}`}
        address={name}
        close={close}
        focusName={focusName}
      >
        {address.state === "extension" ? (
          <SourcedExtensionConfigView page={page} name={address.name} host={host} metadata={true} />
        ) : address.state === "invalid" ? (
          <div className={styles.state} role="status" data-testid="capi-details-invalid">
            {EXTENSION_CONFIG_WORDS.addressInvalid(address.value)}
          </div>
        ) : null}
      </DetailsDrawer>
    );
  },
);
