/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Fragment } from "react";

// A name with a chance to break between its words, as `ControlPlaneMachinesUpToDate` before each capital that follows
// a lowercase letter or a digit, or after a `.`, `-`, `_` or `/`, so that a long one wraps at its words in a narrow
// column: that of the labels of the conditions and of the members of a control plane, and that of the reasons of the
// events (the two stylesheets say why). The text stays the name as written.
export function Breakable({ text }: { text: string }) {
  const words = text.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[./_-])/);

  return (
    <>
      {words.map((word, index) => (
        <Fragment key={`${index}-${word}`}>
          {index === 0 ? null : <wbr />}
          {word}
        </Fragment>
      ))}
    </>
  );
}
