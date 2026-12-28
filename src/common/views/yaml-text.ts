/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The YAML of the object that the form creates (SPEC-0024, P2): the one module that imports `js-yaml`, of which it takes
// the writer alone ("Safety").

import { dump } from "js-yaml";

import type { ObjectBody } from "./write-requests";

/** The object as a text: every value that YAML could read as another type stands between quotes. */
export function yamlOf(body: ObjectBody): string {
  return dump(body, { noRefs: true, lineWidth: -1 });
}
