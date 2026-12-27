/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the ExtensionConfigs (SPEC-0015, P10), as pure functions of a row of the page, an
// ExtensionConfig with what the status model returns for it, as the cells of the other kinds are
// (`cluster-class-cells.ts`). A mark of state comes from `statusOf` and `conditionsOf` alone (SPEC-0003, "How a view uses
// it"); the endpoint, the handlers and the selector are facts. No cell, no tooltip and no word of the search holds a
// path, a query, a user, a bundle or a value of the settings (P14).

import { activityCell, conditionOf, healthCell, statusCell } from "./cluster-cells";
import { endpointViewOf, handlersViewOf, namespacesViewOf } from "./extension-config-details";
import { EXTENSION_CONFIG_WORDS as WORDS } from "./words";

import type { ActivityCell, HealthCell, StatusCell } from "./cluster-cells";
import type { ExtensionConfigRow } from "./context";
import type { EndpointView, HandlersView, HostNamespaces, NamespacesView } from "./extension-config-details";

// A cell of one line: its text, what it sorts by, undefined for what sorts last, and the lines of its tooltip.
export interface ExtensionFactCell {
  readonly text: string;
  readonly sort: string | number | undefined;
  readonly tooltip: readonly string[];
}

export interface ExtensionConfigRowCells {
  readonly endpoint: ExtensionFactCell;
  readonly handlers: ExtensionFactCell;
  readonly namespaces: ExtensionFactCell;
  readonly activity: ActivityCell;
  readonly health: HealthCell;
  readonly status: StatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

function endpointCell({ text, why }: EndpointView): ExtensionFactCell {
  return { text: text ?? "N/A", sort: text, tooltip: why === undefined ? [] : [why] };
}

// The count of the handlers, with the hooks that they answer, each once, in the tooltip.
function handlersCell({ rows, none }: HandlersView): ExtensionFactCell {
  return {
    text: String(rows.length),
    sort: rows.length,
    tooltip: none === undefined ? [...new Set(rows.map(({ hook }) => hook))] : [none],
  };
}

// "All" sorts before every count; what has no count sorts last.
const ALL_FIRST = -1;

function namespacesCell(view: NamespacesView): ExtensionFactCell {
  switch (view.state) {
    case "all":
      return { text: WORDS.all, sort: ALL_FIRST, tooltip: [] };
    case "selected":
      return { text: WORDS.selected(view.names.length), sort: view.names.length, tooltip: [view.selector] };
    case "labels-not-known":
      return { text: WORDS.selectedNotKnown, sort: undefined, tooltip: [view.selector] };
    case "not-set":
      return { text: WORDS.notSet, sort: undefined, tooltip: [WORDS.matchesNone] };
    case "not-valid":
      return { text: WORDS.notValid, sort: undefined, tooltip: [] };
  }
}

// The Status (P10): "Discovered" while the condition is `True`, whatever its message says, with the message in the
// tooltip; else the headline of its message, or N/A while it is not written.
function discoveredCell({ conditions }: ExtensionConfigRow): StatusCell {
  const cell = statusCell(conditions, "Discovered");

  return conditionOf(conditions, "Discovered")?.status === "True" ? { ...cell, text: WORDS.discovered } : cell;
}

// The cells of a row, with the namespaces that the host holds, for the count of those that the selector takes. The
// search takes the endpoint as shown, the names and the hooks of the handlers, and the words of the columns of state,
// none while they show the spinner, next to the fields that `getSearchFields()` of the host gives, the name among them.
export function extensionConfigRowCells(row: ExtensionConfigRow, namespaces: HostNamespaces): ExtensionConfigRowCells {
  const { extension, pending } = row;
  const endpoint = endpointViewOf(extension);
  const handlers = handlersViewOf(row);
  const activity = activityCell(row.status);
  const health = healthCell(row.status, row.controllersReadOnce);
  const status = discoveredCell(row);

  return {
    endpoint: endpointCell(endpoint),
    handlers: handlersCell(handlers),
    namespaces: namespacesCell(namespacesViewOf(extension, namespaces)),
    activity,
    health,
    status,
    search: [
      ...(endpoint.text === undefined ? [] : [endpoint.text]),
      ...new Set(handlers.rows.flatMap(({ name, hook }) => [name, hook])),
      ...(pending
        ? []
        : [
            ...(health.mark === undefined ? [] : [health.mark.word]),
            ...(health.stale.length > 0 ? ["stale"] : []),
            ...activity.marks.flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
            ...(status.reported && status.text !== "N/A" ? [status.text] : []),
          ]),
    ],
    pending,
  };
}
