/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The words of the way from a Machine to its Node and back (SPEC-0023, "Where the control is", "What the line says",
// "Going there"). `entry` is the name of a cluster in the catalog of Freelens, `of` is "Machine" or "MachinePool".

import type { ProofField } from "./node-identity";

export const NODE_WORDS = {
  // The section on a Node of the host.
  section: "Cluster API",
  cluster: "Cluster",
  machine: "Machine",
  machinePool: "Machine pool",
  owner: "Owner",
  connectAndOpen: "Connect and open",
  // The tooltips.
  opensNode: (entry: string) => `Opens this Node in ${entry}.`,
  opensNodeNotConnected: (entry: string) => `Opens this Node in ${entry}, which is not connected yet.`,
  looksForNode: "Looks for this Node in the connected clusters of Freelens, and opens it there.",
  opensOwner: (of: string, entry: string) =>
    `Opens this ${of} in ${entry}, or looks for it in the other connected clusters when it is not there.`,
  managesNotConnected: (entry: string) => `${entry} manages this Cluster and is not connected.`,
  looksForOwner: (of: string) => `Looks for this ${of} in the connected clusters of Freelens, and opens it there.`,
  // The line. `what` is "Node", "Machine" or "MachinePool". One cluster is always named, so a count is of two or more.
  lookingIn: (what: string, entry: string) => `Looking for this ${what} in ${entry}.`,
  lookingInMany: (what: string, count: number) => `Looking for this ${what} in ${count} connected clusters.`,
  toConnect: (entry: string) =>
    `${entry} is not connected. Freelens connects it, then opens the Node. Nothing is changed in either cluster.`,
  connectManagement: (entry: string) =>
    `${entry} manages this Cluster and is not connected. Connect it, then try again.`,
  noSuchNode: (entry: string, node: string) => `${entry} has no Node ${node} now.`,
  noneHasNode: "No connected cluster of Freelens has this Node.",
  noAnswerHasNode: "No cluster that answered has this Node.",
  noneHasOwner: (of: string, address: string) =>
    `No connected cluster of Freelens has the ${of} ${address} at v1beta2.`,
  noAnswerHasOwner: (of: string, address: string) => `No cluster that answered has the ${of} ${address} at v1beta2.`,
  // The advice from a Machine, around the name of the Cluster, which opens its details.
  adviceNode: ["Connect the workload cluster ", ", or add it to Freelens, then try again."],
  adviceOwner: "Connect the cluster that manages it, then try again.",
  otherNode: (entry: string, node: string, of: string, field: string) =>
    `${entry} has a Node ${node}, but not the one of this ${of}: its ${field} differs.`,
  weakNode: (entry: string, node: string) =>
    `${entry} has a Node ${node}, but only its provider ID matches, which is not enough.`,
  otherOwner: (entry: string, of: string, address: string, field: string) =>
    `${entry} has a ${of} ${address}, but not the one of this Node: its ${field} differs.`,
  weakOwner: (entry: string, of: string, address: string) =>
    `${entry} has a ${of} ${address}, but only its provider ID matches, which is not enough.`,
  couldNotSay: (entry: string, words: string) => `${entry} could not say: ${words}`,
  didNotAnswer: (entry: string) => `${entry} did not answer in 10 seconds.`,
  unnamedError: (entry: string) => `${entry} could not say: it gave an error that Freelens does not name.`,
  several: (count: number, of: string) => `${count} clusters have a ${of} that matches this Node. Open the one in:`,
  notConnectedAnyMore: (entry: string) => `${entry} is not connected any more. Connect it, then try again.`,
  // Main could not move the window there, which is no matter of the connection.
  couldNotGo: (entry: string) => `Freelens could not go to ${entry}. Try again.`,
  // The notification of a visit that came late, `from` where it is known.
  late: (entry: string, what: string, from?: string) =>
    `${entry} is connected. Open the ${what} again${from === undefined ? "" : ` from its ${from}`}.`,
} as const;

/** The name of what differs, in the lines above. */
export const PROOF_FIELD_WORDS: Readonly<Record<ProofField, string>> = {
  node: "Node",
  providerID: "provider ID",
  machineID: "machine ID",
  systemUUID: "system UUID",
  clusterName: "annotation cluster-name",
  clusterNamespace: "annotation cluster-namespace",
  machine: "annotation machine",
  uid: "UID",
};
