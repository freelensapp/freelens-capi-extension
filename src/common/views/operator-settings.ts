/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The settings of an object of the Cluster API Operator (SPEC-0016, P9): the members of its spec that the view shows,
// from a closed list, and no other, so that one that a later release adds is not shown until a spec lists it. This
// module alone reads that spec, but for its version, and the check of Safety (`src/renderer/read-only.test.ts`) fails
// when it names a member that the list does not have.
//
// Nothing of the cluster is trusted here: a value of another form than the one its definition gives reads as absent. The
// only value that it takes out of a map is the switch of a feature gate; of an argument and of an environment variable
// it takes the name, and of what fetches the components and of a patch, that it is there.

import { countOf, fieldsOf, listOf, textOf } from "./objects";
import { PROVIDER_DETAILS_WORDS } from "./words";

import type { Fields } from "./objects";

const { options, secret, configMap, fetchedBy, gate, containerArgs, containerEnv } = PROVIDER_DETAILS_WORDS;

// A setting: its name, its lines, and whether its line is the address of an object that the view never reads, which
// takes a copy control (P10).
export interface OperatorSetting {
  readonly id: string;
  readonly name: string;
  readonly lines: readonly string[];
  readonly copy: boolean;
}

// A setting with these lines, or none: an absent member has no row.
function setting(id: string, name: string, lines: readonly string[], copy = false): readonly OperatorSetting[] {
  return lines.length === 0 ? [] : [{ id, name, lines, copy }];
}

function numberLine(value: unknown): readonly string[] {
  const count = countOf(value);

  return count === undefined ? [] : [String(count)];
}

// The address of an object that a reference names, in the namespace of the object where it names none.
function addressLine(reference: unknown, namespace: string, words: (address: string) => string): readonly string[] {
  const fields = fieldsOf(reference);
  const name = textOf(fields?.name);

  return name ? [words(`${textOf(fields?.namespace) || namespace}/${name}`)] : [];
}

// The names of the entries of a list, each once.
function namesOf(list: unknown): readonly string[] {
  return [...new Set(listOf(list).flatMap((entry) => textOf(fieldsOf(entry)?.name) || []))];
}

// The names of a map, never what they hold.
function keysOf(map: unknown): readonly string[] {
  return Object.keys(fieldsOf(map) ?? {});
}

// The names of the arguments of some maps, each once. The operator writes an argument as its name, "=" and its value
// (cluster-api-operator:internal/controller/component_customizer.go:293-312), so what follows an "=" inside a name is
// a value too, and a name that starts with one names nothing.
function argumentsOf(maps: readonly unknown[]): readonly string[] {
  return [...new Set(maps.flatMap(keysOf).flatMap((name) => name.replace(/=[^]*$/, "") || []))];
}

function gateLines(gates: unknown): readonly string[] {
  return Object.entries(fieldsOf(gates) ?? {})
    .sort(([one], [other]) => one.localeCompare(other))
    .flatMap(([name, on]) => (typeof on === "boolean" ? [gate(name, on)] : []));
}

// By which of the three ways the components are fetched: that a member is there, never what it holds.
function fetchLines(fetched: unknown): readonly string[] {
  const has = (way: string) => Object.hasOwn(fieldsOf(fetched) ?? {}, way);

  return [
    ...(has("url") ? [fetchedBy.url] : []),
    ...(has("oci") ? [fetchedBy.oci] : []),
    ...(has("selector") ? [fetchedBy.selector] : []),
  ];
}

// A setting for each container by its name, once for two entries of one name, which the operator applies both; its name
// is its line where the entry names no argument and no environment variable.
function containerSettings(list: unknown): readonly OperatorSetting[] {
  const containers = new Map<string, readonly Fields[]>();

  for (const entry of listOf(list)) {
    const fields = fieldsOf(entry);
    const name = textOf(fields?.name);

    if (fields !== undefined && name) containers.set(name, [...(containers.get(name) ?? []), fields]);
  }
  return [...containers].flatMap(([name, entries]) => {
    const args = argumentsOf(entries.map((entry) => entry.args));
    const env = namesOf(entries.flatMap((entry) => listOf(entry.env)));
    const lines = [
      ...(args.length === 0 ? [] : [containerArgs(args)]),
      ...(env.length === 0 ? [] : [containerEnv(env)]),
    ];

    return setting(`container:${name}`, options.container(name), lines.length === 0 ? [name] : lines);
  });
}

// The settings of a spec, in the order of the table of P9, none for an absent member; the namespace is that of the
// object, for a reference that names none.
export function operatorSettingsOf(spec: unknown, namespace: string): readonly OperatorSetting[] {
  const members = fieldsOf(spec);
  const manager = fieldsOf(members?.manager);
  const deployment = fieldsOf(members?.deployment);
  const patchCount = listOf(members?.manifestPatches).length + listOf(members?.patches).length;
  const watched = textOf(manager?.cacheNamespace);

  return [
    ...setting("configSecret", options.configSecret, addressLine(members?.configSecret, namespace, secret), true),
    ...setting(
      "additionalManifests",
      options.additionalManifests,
      addressLine(members?.additionalManifests, namespace, configMap),
      true,
    ),
    ...setting("fetchConfig", options.fetchConfig, fetchLines(members?.fetchConfig)),
    ...setting("patchCount", options.patchCount, patchCount === 0 ? [] : [String(patchCount)]),
    ...setting("featureGates", options.featureGates, gateLines(manager?.featureGates)),
    ...setting("cacheNamespace", options.cacheNamespace, watched ? [watched] : []),
    ...setting(
      "maxConcurrentReconciles",
      options.maxConcurrentReconciles,
      numberLine(manager?.maxConcurrentReconciles),
    ),
    ...setting("verbosity", options.verbosity, numberLine(manager?.verbosity)),
    ...setting("replicas", options.replicas, numberLine(deployment?.replicas)),
    ...setting("additionalArgs", options.additionalArgs, argumentsOf([manager?.additionalArgs])),
    ...containerSettings(deployment?.containers),
    ...setting("imagePullSecrets", options.imagePullSecrets, namesOf(deployment?.imagePullSecrets), true),
    ...setting("additionalDeployments", options.additionalDeployments, keysOf(members?.additionalDeployments)),
  ];
}
