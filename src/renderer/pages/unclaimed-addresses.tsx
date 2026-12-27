/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The notice of the IPAddresses that are the address of no claim, over the list of the IP addresses (SPEC-0015, P9):
// how many, then the address, a button that opens its details, and why of each, five of them, then all with "Show all".
// A button holds the value of the parameter of those details, by which it gets the focus back when they close
// (SPEC-0004, P15).
//
// It has the frame of the notices of the reads (`src/renderer/components/notice.tsx`), in the tone of information: an
// address with no claim is a fact of the cluster, often a short one, and no read that failed. Its title alone is the live
// region, so that showing every entry announces none of them again.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useId, useState } from "react";
import { ipAddressDetailsAddressOf } from "../../common/views/details-address";
import { IP_ADDRESS_WORDS } from "../../common/views/words";
import styles from "../components/notice.module.scss";
import details from "../details/cluster-details.module.scss";

import type { UnclaimedEntry } from "../../common/views/ip-address-cells";

const {
  Component: { Icon },
} = Renderer;

// How many entries the notice shows before "Show all" (P9).
export const SHOWN_ADDRESSES = 5;

const TEST_ID = "capi-unclaimed-addresses";

// One address, a button whose label has its text, then its IPAddress, and why it is the address of no claim (P9; "Theme, keyboard,
// words"). The key of an entry is `<namespace>/<name>`, two names with no `/`.
function Entry({ entry, open }: { entry: UnclaimedEntry; open: (namespace: string, name: string) => void }) {
  const { key, text, why } = entry;
  const [namespace, name] = key.split("/");

  return (
    <p data-testid={`${TEST_ID}-entry`}>
      <button
        type="button"
        className={details.textButton}
        data-capi-ip-address={ipAddressDetailsAddressOf(namespace, name)}
        aria-label={IP_ADDRESS_WORDS.openAddress(text, name)}
        onClick={(event) => {
          event.stopPropagation();
          open(namespace, name);
        }}
      >
        {text}
      </button>
      {`: ${why}`}
    </p>
  );
}

export interface UnclaimedAddressesProps {
  readonly entries: readonly UnclaimedEntry[];
  // Opens the details of an IPAddress in the page.
  readonly open: (namespace: string, name: string) => void;
}

// The page gives it a key of its filter and of its search, so that each other choice starts from the first entries.
export const UnclaimedAddresses = observer(({ entries, open }: UnclaimedAddressesProps) => {
  const [all, setAll] = useState(false);
  const id = useId();

  if (entries.length === 0) return null;

  const shown = all ? entries : entries.slice(0, SHOWN_ADDRESSES);

  return (
    <div className={`${styles.notice} ${styles.info}`} data-testid={TEST_ID}>
      <Icon material="info_outline" small />
      <div>
        <div className={styles.title} role="status" data-testid={`${TEST_ID}-title`}>
          {IP_ADDRESS_WORDS.unclaimed(entries.length)}
        </div>
        <div id={id}>
          {shown.map((entry) => (
            <Entry key={entry.key} entry={entry} open={open} />
          ))}
        </div>
        {entries.length <= SHOWN_ADDRESSES ? null : (
          <button
            type="button"
            className={details.textButton}
            data-testid={`${TEST_ID}-all`}
            aria-expanded={all}
            aria-controls={id}
            onClick={() => setAll((shownAll) => !shownAll)}
          >
            {IP_ADDRESS_WORDS.showAll(entries.length)}
          </button>
        )}
      </div>
    </div>
  );
});
