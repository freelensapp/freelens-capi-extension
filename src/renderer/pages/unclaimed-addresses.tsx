/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The notice of the IPAddresses that are the address of no claim, over the list of the IP addresses (SPEC-0015, P9): how
// many, then the address and why of each, five of them, then all with "Show all". The addresses are text until the third
// pull request of the spec, which brings their details.
//
// It has the frame of the notices of the reads (`src/renderer/components/notice.tsx`), in the tone of information: an
// address with no claim is a fact of the cluster, often a short one, and no read that failed. Its title alone is the live
// region, so that showing every entry announces none of them again.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useId, useState } from "react";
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

// The page gives it a key of its filter and of its search, so that each other choice starts from the first entries.
export const UnclaimedAddresses = observer(({ entries }: { readonly entries: readonly UnclaimedEntry[] }) => {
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
          {shown.map(({ key, text, why }) => (
            <p key={key} data-testid={`${TEST_ID}-entry`}>{`${text}: ${why}`}</p>
          ))}
        </div>
        {entries.length <= SHOWN_ADDRESSES ? null : (
          <button
            type="button"
            className={details.textButton}
            data-testid={`${TEST_ID}-all`}
            aria-expanded={all}
            aria-controls={id}
            onClick={() => setAll((open) => !open)}
          >
            {IP_ADDRESS_WORDS.showAll(entries.length)}
          </button>
        )}
      </div>
    </div>
  );
});
