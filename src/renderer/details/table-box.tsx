/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import styles from "./cluster-details.module.scss";

import type { ReactElement } from "react";

// The box of a nested table of the details, which scrolls sideways alone when it is narrower than the floor of its
// table, so that the drawer never does for it: Tab reaches it, by the name of the table, and the arrow keys scroll it
// (SPEC-0012, P16; SPEC-0009, P9; SPEC-0004, "Notes and deviations"). The test id is of the box, since the host drops
// that of a `Table`: one made of those of the view, `testIds`, or, in a view of more tables than one, its own,
// `testId`.
export function TableBox({
  label,
  testIds,
  testId,
  children,
}: {
  label: string;
  children: ReactElement;
} & ({ testIds: string; testId?: undefined } | { testIds?: undefined; testId: string })): ReactElement {
  return (
    <section className={styles.tableBox} aria-label={label} tabIndex={0} data-testid={testId ?? `${testIds}-table-box`}>
      {children}
    </section>
  );
}
