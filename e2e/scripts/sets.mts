/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The states whose fixture sets are in the repository, which the commands of the fixtures and the sessions take: those
// of SPEC-0002, captured from the real project or written by hand (`states.mts`), and the states of the captures of
// Kamaji of SPEC-0028, which joined them with their sets (`kamaji.mts`; SPEC-0028, P7). `capture` takes the first that
// it captures alone, and `capture-kamaji` the second alone. Both lists are read here, and not in `states.mts`, which
// `kamaji.mts` imports.

import { ensure } from "./checks.mts";
import { KAMAJI_STATES } from "./kamaji.mts";
import { FIXTURE_STATES } from "./states.mts";

import type { KamajiState } from "./kamaji.mts";
import type { FixtureState } from "./states.mts";

// A state of the fixtures whose set is in the repository: its name, which is the folder of its set, and its namespace,
// with how it is captured.
export type SetState = FixtureState | KamajiState;

export const SET_STATES: readonly SetState[] = [...FIXTURE_STATES, ...KAMAJI_STATES];

// Whether a state is one of the captures of Kamaji, which `capture-kamaji` alone captures.
export function isKamajiState(state: SetState): state is KamajiState {
  return (KAMAJI_STATES as readonly SetState[]).includes(state);
}

// The states of the command line, by their names, or every state that the command takes with `all`: every state whose
// set is in the repository, or, for `capture`, the states that it captures, which leave out the sets written by hand
// and the states of the captures of Kamaji.
export function statesOf(names: readonly string[], captured = false): SetState[] {
  const states = captured ? FIXTURE_STATES.filter((state) => state.capture) : SET_STATES;

  if (names.length === 1 && names[0] === "all") return [...states];
  return names.map((name) => {
    const state = states.find((item) => item.name === name);

    ensure(
      state,
      `${name} is not a state of the fixtures${captured ? " that the scripts capture" : ""}: ${states.map((item) => item.name).join(", ")}, or all`,
    );
    return state;
  });
}
