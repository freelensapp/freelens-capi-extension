/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Version of a Machine (SPEC-0008, P4), as the list of the Machines and the table of the Members of a control plane
// show it (SPEC-0011, P10): the version wanted, both when the kubelet reports another, and the mark of UpToDate, before
// the versions, which are its note, so that a column that holds one version never cuts the mark off.

import { Renderer } from "@freelensapp/extensions";
import { MarkNote, MarksCell, MarkView } from "./marks";

import type { MachineVersionCell } from "../../common/views/machine-cells";

const {
  Component: { WithTooltip },
} = Renderer;

export function MachineVersionView({
  cell,
  cellTestId,
  tooltipClass,
  cellClass,
  noteClass,
}: {
  cell: MachineVersionCell;
  // The prefix of the test ids of the cells of a row.
  cellTestId: string;
  // The class of the tooltip of the view, which keeps its lines.
  tooltipClass: string;
  // The classes of the view for a cell with a mark, and for the versions after the mark, where it lays them out itself.
  cellClass?: string;
  noteClass?: string;
}) {
  const tooltip = <div className={tooltipClass}>{cell.tooltip.join("\n")}</div>;

  if (cell.mark === undefined) {
    return (
      <WithTooltip tooltip={tooltip} expandable={false} data-testid={`${cellTestId}-version`}>
        {cell.text}
      </WithTooltip>
    );
  }
  return (
    <MarksCell tooltip={tooltip} className={cellClass} data-testid={`${cellTestId}-version`}>
      <MarkView mark={cell.mark} data-testid={`${cellTestId}-version-mark`} />
      <MarkNote className={noteClass}>{cell.text}</MarkNote>
    </MarksCell>
  );
}
