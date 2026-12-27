/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a provider (SPEC-0016, "The details"), in the frame that the drawers of the extension share
// (`details-drawer.tsx`), titled with the manifest label. A provider is no one object, so they show no metadata and no
// events (SPEC-0017, "Scope"). The Summary is here, from the row that the list shows, in the words of its cells; the
// other sections are those of `provider-details.tsx`.
//
// A provider whose row left the list while its details were open keeps what they showed, under a line that says that it
// is not there any more; where a source was not read whole, which could still name it, under the words of a label that
// was not found, with the notice of each such source, since a refusal is never a "no" (P11).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useRef } from "react";
import { operatorStatusSection } from "../../common/views/node-details";
import { stateCells } from "../../common/views/provider-cells";
import { contractCell } from "../../common/views/provider-details";
import { namespaceWords, typeWords, versionWords } from "../../common/views/provider-rows";
import { PROVIDERS_PAGE_WORDS } from "../../common/views/words";
import { ControllerView, ProvidersNoticeView, Words } from "../pages/provider-parts";
import styles from "./cluster-details.module.scss";
import { Pending } from "./cluster-details-v1beta2";
import { DetailsDrawer } from "./details-drawer";
import { RowStatusView } from "./kind-details-drawer";
import { ProviderSections } from "./provider-details";

import type { ProviderDrawerState } from "../../common/views/provider-details";
import type { ProviderRow, ProvidersNotice } from "../../common/views/provider-rows";
import type { ProviderSectionsProps } from "./provider-details";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

const DETAILS_TEST_ID = "capi-provider-details";

// The Summary (1): what the row says of the provider, then the outcome of the model for each object of the operator that
// names it, under its name where there is more than one, or why there is none. The messages of the conditions of the
// operator name no object that a view of the extension opens, so that their names are text.
const Summary = observer(({ row }: { row: ProviderRow }) => {
  const { activity, condition } = stateCells(row);

  return (
    <>
      <DrawerTitle>Summary</DrawerTitle>
      <DrawerItem name="Type">
        <Words {...typeWords(row)} testId={`${DETAILS_TEST_ID}-type`} />
      </DrawerItem>
      <DrawerItem name="Version">
        <Words {...versionWords(row)} testId={`${DETAILS_TEST_ID}-version`} />
      </DrawerItem>
      <DrawerItem name="Namespace">
        <Words {...namespaceWords(row)} testId={`${DETAILS_TEST_ID}-namespace`} />
      </DrawerItem>
      <DrawerItem name="Recorded by">
        <Words text={row.recordedBy.word} tooltip={row.recordedBy.lines} testId={`${DETAILS_TEST_ID}-recorded-by`} />
      </DrawerItem>
      <DrawerItem name="Contract">
        <Words {...contractCell(row)} testId={`${DETAILS_TEST_ID}-contract`} />
      </DrawerItem>
      <DrawerItem name="Controller">
        <ControllerView row={row} testId={`${DETAILS_TEST_ID}-controller`} />
      </DrawerItem>
      {row.operators.length === 0 ? (
        <>
          <DrawerItem name="Activity">
            <Words text="N/A" tooltip={activity.none} testId={`${DETAILS_TEST_ID}-activity`} />
          </DrawerItem>
          <DrawerItem name="Condition">
            <Words text="N/A" tooltip={condition.none} testId={`${DETAILS_TEST_ID}-condition`} />
          </DrawerItem>
        </>
      ) : (
        row.operators.map((object) => {
          const name = `${object.kind} ${object.namespace}/${object.name}`;

          return (
            <div key={name} data-testid={`${DETAILS_TEST_ID}-object`}>
              {row.operators.length === 1 ? null : <DrawerTitle>{name}</DrawerTitle>}
              <RowStatusView section={operatorStatusSection(object)} />
            </div>
          );
        })
      )}
    </>
  );
});

// A label that no row of the list holds, with the sources that were not read whole.
function NotFound({ label, notices }: { label: string; notices: readonly ProvidersNotice[] }) {
  return (
    <>
      <div className={styles.state} role="status" data-testid="capi-details-not-found">
        {PROVIDERS_PAGE_WORDS.notFound(label)}
      </div>
      {notices.map((notice) => (
        <ProvidersNoticeView key={notice.id} notice={notice} testId={`${DETAILS_TEST_ID}-notice`} />
      ))}
    </>
  );
}

export interface ProviderDetailsDrawerProps extends Pick<ProviderSectionsProps, "served" | "host"> {
  readonly state: ProviderDrawerState;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of a provider in the list, by its label.
  readonly focusName: (label: string) => void;
}

export const ProviderDetailsDrawer = observer(({ state, close, focusName, ...ways }: ProviderDetailsDrawerProps) => {
  const label = state.state === "closed" ? undefined : state.label;
  // The last row shown, kept while the details stay open on its label, for a provider whose row left the list.
  const kept = useRef<ProviderRow | undefined>(undefined);

  if (state.state === "shown") kept.current = state.row;
  if (kept.current?.label !== label) kept.current = undefined;

  const row = state.state === "shown" ? state.row : state.state === "not-found" ? kept.current : undefined;

  return (
    <DetailsDrawer
      testId={DETAILS_TEST_ID}
      open={label !== undefined}
      title={label ?? ""}
      address={label}
      close={close}
      focusName={focusName}
    >
      {state.state === "closed" ? null : state.state === "pending" ? (
        <Pending />
      ) : (
        <div className={styles.details} data-testid={`${DETAILS_TEST_ID}-view`}>
          {state.state === "shown" ? null : row !== undefined && state.notices.length === 0 ? (
            <div className={styles.state} role="status" data-testid="capi-details-gone">
              {PROVIDERS_PAGE_WORDS.gone}
            </div>
          ) : (
            <NotFound label={state.label} notices={state.notices} />
          )}
          {row === undefined ? null : <Summary row={row} />}
          {row === undefined ? null : <ProviderSections row={row} {...ways} />}
        </div>
      )}
    </DetailsDrawer>
  );
});
