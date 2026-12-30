/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The restricted session of the Clusters (SPEC-0004, "Tests", "In Freelens, on the definitions and the fixtures",
// `clusters-restricted.tests.ts`; P23), on the cluster of the definitions with the fixtures of every state, in the long
// suite. It opens the page of the Clusters as a second identity, which it makes on that cluster, and changes what that
// identity may read from one step to the next:
//
// 1. the Clusters refused in the namespace of `paused` alone: Partial, with the mark of the host for the failure of its
//    load; over the whole cluster: Restricted; in the namespace of `healthy`: its Clusters; refused in both:
//    Restricted, "not counted" in the place of the count, next to the mark of the host (P25, P26); and the overview,
//    its notice of Partial and its panel of the Clusters Not counted, then, refused in both, its parts that could not
//    be read (SPEC-0006, case 1);
// 2. the Machines refused in the namespace of `paused` alone, then in both: the Clusters of both, a notice that names
//    the Machines, with the permission, and activities that read Unknown, never Idle (P25); and the panel of the
//    Machines of the overview Not counted (SPEC-0006, case 2);
// 44. and 45. the page of the providers (SPEC-0016, "In Freelens", the restricted identity), 44 after case 1 and 45 after
//    case 2, whose refusals they keep: the Clusters refused in both namespaces, then in that of `paused` alone, the count
//    of the Clusters N/A in every row with the permission, never a number that a refusal cut, until the filter selects
//    the namespace of `healthy` alone; and the Machines refused in both, the bootstrap provider alone N/A;
// 4. every kind of the page over the whole cluster, and no watch of every resource of the core group: the notice of a
//    list that the host reads once and does not follow, and none with one namespace, where a label that kubectl sets
//    reaches a search that showed no row, with no reload (P34); then the namespaces of every state chosen one by one,
//    which this identity reads and watches namespace by namespace, more watches than the budget of a page: none of them
//    waits with no answer, the kinds within the budget are watched in every namespace, the rows first, and a notice
//    names the others, which were read once; and as many namespaces as the budget holds, every kind watched and no
//    such notice (P19, P34). Every other case of this session selects a few namespaces, or all of them;
// 5. to 8. the tree of the Cluster of `healthy` (SPEC-0005, "With a restricted identity"): the Clusters refused in its
//    namespace, Restricted in the place of the tree; the KubeadmConfigs, the Machines and the
//    ClusterResourceSetBindings refused there, Partial, the notice of each kind and the tree that
//    `tree-expectations.ts` writes for it, with the words of P12 in the cells of the nodes that cannot be read;
// 56. after case 6, with the access that it leaves and in its frame, the details of two nodes of the bootstrap kinds in
//    that tree (SPEC-0014, P10, P11): of the KubeadmConfig of a worker, not read, the words with the message of the
//    answer and neither of its two sections; and of the KubeadmConfigTemplate of its MachineDeployment, which the
//    identity may read, the summary of its configuration;
// 66. the deletion of the Cluster of `healthy` (SPEC-0026, "Tests", D6), with the Machines refused in its namespace and the
//    Nodes, which no access grants: the confirmation says that the identity may not delete it, that its Nodes and its
//    Machines were not read, and counts the rest; no list of the Nodes but one, and no DELETE;
// 16. and 17. the page of the Machines (SPEC-0008, "Tests", the restricted identity): the Machines refused in the
//    namespace of `healthy`, said once, over the Machines of `paused` and in the place of the rows; the owners of a
//    Machine and the MachineHealthChecks refused there, then its Clusters too: each row with its Role and its Condition
//    as the model gives a Machine, which takes no owner, also under the filter by the Cluster, and, under the filter by
//    owner, the Machines of the MachineSet of `healthy` and the words of its MachineSets held back for its
//    MachineDeployment (SPEC-0009, P10), the Cluster as text once the Clusters are refused, and the sections Place and
//    Status of the details saying what they could not read;
// 67. after them, nothing refused: the icon Delete of a worker of `without-topology`, for who reads and may not delete
//    (SPEC-0021, "Tests", D5): the confirmation names the permission and stays off, and the frame sends the question
//    about it and nothing else that is no GET;
// 69. after it, the same for a mark: the confirmation of Mark to go first on that worker, for who may not write it
//    (SPEC-0021, "Tests", D5);
// 20. to 22. the page of the MachinePools (SPEC-0010, "Tests", the restricted identity): the MachinePools refused in the
//    namespace of `machine-pools`, said once; the Machines refused, each pool Unknown with the note, its counters in the
//    word that its infrastructure pool gives them; the Clusters refused, the Cluster and the KubeadmConfig as text and
//    the row Desired "Not read.";
// 25. to 27. the page of the ClusterClasses (SPEC-0012, "Tests", the restricted identity): the ClusterClasses refused in
//    the namespace of `healthy`, said once, over the class of `paused` and in the place of the rows; the Clusters refused
//    there, the class of `healthy` Not counted with the message of the answer, never 0, and so that of `paused` until the
//    filter selects its namespace alone, since a load that failed in one namespace holds back each of its own (SPEC-0004,
//    P25); and its DevClusterTemplates, the template of its infrastructure as text with why;
// 68. the form that creates a Cluster (SPEC-0024, "What a restricted identity sees"), over the page of the Clusters, for
//    who reads and may not create: with the ClusterClasses refused in the namespace of `paused`, and in every namespace
//    that this identity never reads, and the ClusterResourceSets in that of `healthy`, the form filled with the class of
//    `healthy`, a line for each of the two reads, the state Not allowed with no dry run, the button off, and the copy of
//    the object, which works;
// 30. the events of the namespace of `healthy` (SPEC-0017, "In Freelens", 4): `list` and `watch` refused, then `list`
//    alone given: the section Events of a Machine says that they could not be read, never that there are none, then that
//    they were read and are not followed, over the words of a section with none, since nothing writes an event there; and
//    the column Events of the tree says Not read under its notice, then None under that of the list that is not followed,
//    with every other part of both as with the full identity, and one watch refused for each view, never asked again;
// 31. to 33. the page of the ClusterResourceSets (SPEC-0014, "In Freelens", case 3 for the list), each with no filter and
//    under the chip of the Cluster of `healthy` (P3): its bindings refused in the namespace of `healthy`, then its
//    Clusters, the rows staying with their Clusters N/A, which says the permission, and the chip with what it cannot tell;
//    and the ClusterResourceSets refused there, said once over the set of `paused` and in the place of the rows, then in
//    both namespaces;
// 34. to 36. the pages of the MachineDeployments and of the MachineSets (SPEC-0009, "Tests", the restricted identity):
//    the MachineDeployments refused in the namespace of `healthy`, said once, and on the page of the MachineSets the
//    owner of a MachineSet as text with why and its revision with no word; the MachineSets and the Machines refused
//    there, the MachineDeployment of `healthy` with its counters and its activity Unknown, never Idle, beside those of
//    its conditions for that of `paused`, the sections Rollout and Machines saying what they could not read, and its row
//    under the filter by its Cluster; and the Clusters refused there, the Cluster as text on both pages, the row Desired
//    "Not read." and the KubeadmConfigTemplate as text with why, and that filter on the page of the MachineSets;
// 63. after them, nothing refused: the button Scale of the MachineDeployment of `without-topology`, for who reads and may
//    not patch (SPEC-0018, "Tests", D5): the confirmation says so and stays off; and with the question about the
//    permission held past its five seconds, the one PATCH that the cluster refuses, with its message once and the object
//    as it was. It is the one case whose frame sends a write;
// 64. after it, the Clusters granted in the namespace of `healthy`: Pause in the toolbar of its Cluster, for who reads and
//    may not patch (SPEC-0019, "Tests", D5): the confirmation says so, stays off, and no PATCH is sent;
// 65. between 35 and 36, nothing refused: the buttons Restart rollout and Pause rollouts of the MachineDeployment of
//    `without-topology`, for who reads and may not patch (SPEC-0020 and SPEC-0019, "Tests", D5 of each): each confirmation
//    says so, stays off, and no PATCH is sent;
// 39. to 42. the page of the control planes (SPEC-0011, "Tests", the restricted identity): the Clusters refused in the
//    namespace of `healthy`, said once, its KubeadmControlPlane staying with its Cluster as text and why; the
//    KubeadmControlPlanes refused there, said once, over the row of `paused` and in the place of the rows; the Machines,
//    its Activity Unknown, never Idle, and its details "Not read." where they count Machines; and the template that it was
//    made from, which its row Made from still opens, on the words of the refusal and nothing else;
// 48. to 50. the details of the ClusterResourceSet of `healthy` (SPEC-0014, "In Freelens", case 3; P3 to P5): with the
//    bindings refused, its Cluster "not read", with the permission, and the section Add-ons of that Cluster with a door
//    that has no number; with the Clusters refused, its Cluster "Not known", as text, with the permission and no line of
//    those not selected; and, with nothing refused and the filter on the namespace of `paused`, its details in full, from
//    reads of that one namespace;
// 51. to 53. the page of the health checks (SPEC-0013, "The states that are not the happy one"), what each refuses in the
//    namespace of `healthy`: its MachineHealthChecks, said once over the checks of `paused` and in the place of the rows;
//    its Machines, the Unhealthy of each check N/A and what rests on them in its details "Not read." with the permission;
//    and its Clusters, the Cluster of each check as text, and a remediation whose causes are not all known;
// 54. and 55. the page of the drain rules, what each refuses in the namespace of `health-check-states`: its
//    MachineDrainRules, said once over the rule of `no-status`, and the row Drain rules of a Machine "Not read." with the
//    permission; and its Machines, then its Clusters, the cell Machines of a rule with a selector a door with no number,
//    and its row Applies to "Not read." with the permission;
// 58. to 60. the page of the IP addresses (SPEC-0015, "Tests", the restricted identity), with the claims of `ip-addresses`
//    and that of `no-status`: the IPAddressClaims refused in the namespace of `ip-addresses`, said once, over the claim of
//    `no-status`, then in both, in the place of the rows; the IPAddresses refused there, the Address cells N/A with why
//    and no notice of the addresses with no claim; and the two kinds of pool and the Machines refused there, the pool and
//    the owner as text with why, and the section Pool not read;
// 61. and 62. the page of the runtime extensions: the ExtensionConfigs, which have no namespace, refused, said in the place
//    of the rows with the permission over the whole cluster, and the door of the class of `ip-addresses` whose upgrade
//    plan names one opens details that say the same; then, in the frame of case 61, those granted and the ClusterClasses
//    refused in the namespace of `no-status`, "Used by" says what was not read;
// 10. the `Provider` objects of `clusterctl` refused, the other reads of the providers granted: the part of the
//    providers of the overview alone says it, its row `infrastructure-docker` from its definitions (SPEC-0006, case
//    10); and the page of the providers, each Recorded by Not known, never Not recorded (SPEC-0016, P11);
// 46. the whole read of the providers refused, on the page of the providers (SPEC-0016, P11): its rows from the
//    definitions alone, Not known in Recorded by and Controller, N/A with the permission in Version and Namespace, their
//    Clusters counted, and a notice for each refusal over them;
// 3. S2, with an identity that may not list the definitions: a link to the infrastructure cluster when it may get its
//    definition by its name, else text with the reason and the permission (P3); and the control plane of the Cluster of
//    `kamaji-healthy`, a KamajiControlPlane, a link to the details of the host at the version that the contract label
//    of its definition, read by its name, gives, with its row Tenant as the text of an extension not enabled, the case
//    of P17 that this identity is shown, since the session installs no Kamaji extension and so its identity needs no
//    grant on the TenantControlPlanes (SPEC-0028, "Tests");
// 9. in the frame of case 3, the tree of `healthy` with the definition of the DevMachines refused: their nodes not
//    read, with the reason and the permission, and the node of their kind; and with that definition, their rows;
// 18. in the frame of case 3 loaded again, which still may not list the definitions, the definition of the DevMachines
//    refused, and the KubeadmConfigs of `healthy` with it: the infrastructure machine of a Machine as text with why and
//    the permission (S2), then a link once the definition is given, its KubeadmConfig a button to its node in the tree
//    throughout, which needs no definition and no grant, and no request of the frame for the KubeadmConfigs while it
//    shows the page of the Machines (SPEC-0008, P8, "Safety");
// 23. in that frame, the definition of the DevMachinePools refused: the infrastructure pool of a MachinePool as text with
//    why and the permission, its counters in replicas with "Not read.", and, with no Machine, that whether its provider
//    keeps Machines is not known (SPEC-0010, P4, P6, P9);
// 28. in that frame, whose identity may not list the definitions, the DevClusterTemplates given: the template of the
//    infrastructure of the class of `healthy` a link that opens the details of the host at the version that the class
//    names, with no request of the frame for a definition by its name while it shows the page of the ClusterClasses
//    (SPEC-0012, P13);
// 43. in that frame, the definition of the KamajiControlPlanes refused: the control plane of the Cluster of
//    `kamaji-healthy` no row, with why and the permission in the place of the rows and in its details, then, the
//    definition given, its row (SPEC-0011, P1);
// 37. in that frame loaded again, the definition of the DevMachineTemplates refused: the infrastructure template of the
//    MachineDeployment and of the MachineSet of `healthy` as text with why and the permission, the
//    KubeadmConfigTemplate still a button to its node in the tree, and no request of the frame for the
//    KubeadmConfigTemplates while it shows the two pages (SPEC-0009, P11, P12; SPEC-0004, S2);
// 11. in the frame of case 3, the read of the providers granted: the part of the providers of the overview with the row
//    of the inventory alone, its kinds and contracts N/A with the permission (SPEC-0006, case 11); and on the page of the
//    providers that row, recorded by clusterctl, its Clusters N/A with the same permission (SPEC-0016, P11);
// 12., 13. and 15. the read of the providers refused, granted over the whole cluster and not followed, and granted in
//    some namespaces (SPEC-0006, "With a restricted identity"): every view whole, the overview among them in cases 12
//    and 13, its part of the providers saying the refusal of each read with Not known, or the read made once and not
//    followed, with the notice for the controllers over its parts;
// 19. the read of the providers refused on the page of the Machines: its rows with no mark, and the details of a
//    Machine with the line of the refusal, once, and the controller of cluster-api not known (SPEC-0008);
// 24. the same refusal on the page of the MachinePools: its rows with no mark, and the details of a pool with the line of
//    the refusal, once, and the controller of cluster-api not known (SPEC-0010);
// 29. the same on the page of the ClusterClasses, and on the details of the class of `healthy` (SPEC-0012);
// 38. the same on the pages of the MachineDeployments and of the MachineSets, on the details of both and on the panel
//    of each in the details of the host, with every kind of the views read over the whole cluster and no watch of every
//    resource of the core group, so that with every namespace selected each page says that its list was read once, at
//    its time, and is not followed (SPEC-0009, SPEC-0004, P34);
// 14. last, an identity that may not list the namespaces: on a second kubeconfig file, whose context names the
//    namespace of `healthy`, a cluster of its own, and then on the first cluster with that namespace among its
//    accessible namespaces in its settings in the root window, the part of the providers and the details say that the
//    read covered that namespace alone (SPEC-0006, case 14), the page of the providers, on the second file, says the same
//    in the place of Not recorded (SPEC-0016, P11), and the details of the class of `healthy` that its Clusters
//    were counted in that namespace alone, never in every namespace (SPEC-0012, P4). The session empties those
//    accessible namespaces at its start, failing there when it cannot, and again at its end, since the profile keeps
//    them.
//
// After case 27, with no number of their own, the three cases of the upgrade of the Cluster of `healthy` (SPEC-0025,
// "Tests", D7; `upgradeWithoutPermission` of `upgrade-steps.ts`), whose confirmation is opened and left, with nothing
// written: who may patch nothing reads the plan and which permission is missing, the button off; who may patch the
// Clusters alone reads that the version was not checked with the control plane, and may confirm; and with its ClusterClass
// refused, that the versions of the class and the steps are not known.
//
// After them, with no number of its own, the scaling of the control plane of `healthy` through the topology (SPEC-0018,
// "Tests", D7; `scalingWithoutCheck` of `topology-scaling-steps.ts`), for who may patch the Clusters alone: no dry run is
// sent, the confirmation says that the number was not checked, its button is on, and it is left with nothing written.
//
// A step that refuses a kind in a namespace that the frame read before loads the frame again: the API of the host keeps
// the version of its last list in each namespace, and a watch would start from it and be refused. Case 10 runs before
// case 3, case 3 in a frame loaded again once its access refuses the list of the definitions, which the host makes as
// the frame starts and keeps, cases 9, 18, 23, 28, 43, 37 and 11 after it, in that frame, which cases 18 and 37 load
// again with the same refusal, and case 14 last. A new case of a page that refuses no definition goes before case 10,
// as 16, 17, 20 to 22, 25 to 27, 30 to 36, 39 to 42, 48 to 55 and 58 to 68 do, or after case 15, as 19, 24, 29 and 38 do; one
// that needs a frame that may not list the definitions, among cases 9 to 11. One that needs the access that another
// case leaves goes after it, with no load of the frame of its own, as 44, 45, 46 and 56 do after cases 1, 2, 10 and 6,
// and so does one that grants what the case before it refused and refuses what that frame never read, as 62 after 61.
// With TEST_PLANT_MACHINES_GRANTED each of cases 16 to 19 takes its access with nothing refused, so that its first
// check fails with its words, with TEST_PLANT_MACHINE_POOLS_GRANTED each of cases 20 to 24 does, so that its first
// check of what a refusal shows fails so, with TEST_PLANT_CLUSTER_CLASSES_GRANTED each of cases 25 to 27 and 29 does,
// while case 28, which refuses nothing that its page reads, takes its access without the DevClusterTemplates, with
// TEST_PLANT_EVENTS_GRANTED case 30 takes its accesses with nothing refused, so that its first check, that of the
// notice of the section Events, fails with its words, with TEST_PLANT_CLUSTER_RESOURCE_SETS_GRANTED each of cases 31 to
// 33, 48 and 49 does, so that its first notice never comes, with TEST_PLANT_CLUSTER_RESOURCE_SETS_IN_FILTER case 50
// leaves the namespace of `healthy` in the filter, so that the page lists the set that must be outside of it, with
// TEST_PLANT_MACHINE_DEPLOYMENTS_GRANTED each of cases 34 to 38 does, so that its first check of what a refusal shows
// fails with its words, with TEST_PLANT_CONTROL_PLANES_GRANTED each of cases 39 to 43 does, so that its first wait for
// what a refusal shows ends with its words, with TEST_PLANT_HEALTH_CHECKS_GRANTED each of cases 51 to 55, with
// TEST_PLANT_IP_ADDRESSES_GRANTED each of cases 58 to 60 and with TEST_PLANT_RUNTIME_EXTENSIONS_GRANTED each of cases 61
// and 62 does, so that its first notice never comes, and with TEST_PLANT_PROVIDERS_GRANTED each of cases 44 to 46 does,
// with the
// read of the providers over the whole cluster; with TEST_PLANT_BOOTSTRAP_GRANTED case 56 grants the KubeadmConfigs
// that case 6 refused, so that the node of the worker is read and its first wait ends; with
// TEST_PLANT_KUBEADM_CONFIG_READ case 18 lists the KubeadmConfigs of `healthy` from the frame while it shows the page
// of the Machines, which its check of the requests sees. Case 17 opens the page with the filter of P2 by the Cluster of
// `healthy` under its refusals, and case 19 the panel of a Machine in the details of the host, the two places of the
// Machines that the session walks beside the page and its details (SPEC-0008, "Changes to the approved specs",
// SPEC-0007); with TEST_PLANT_MACHINES_WALK case 17 opens the page with no filter and case 19 the details of the host
// of a Cluster, so that the check of the chip and that of the panel fail with their words. The filter by owner of case
// 17, the filters by Cluster of cases 35 and 36 and the panels of case 38 are those of the MachineDeployments and of
// the MachineSets (SPEC-0009, "Changes to the approved specs", SPEC-0007): with TEST_PLANT_MACHINE_DEPLOYMENTS_WALK the
// pages open with no filter and case 38 opens the details of the host of a Cluster, so that the check of each chip and
// that of the panel fail with their words. After a load of the frame the session opens the page itself, since the frame
// may start on the start page of the host. With TEST_SCREENSHOTS_DIR set, case 1 takes the screenshots of Partial and
// of Restricted on the page of the Clusters, and cases 5 and 6 those of Restricted and Partial on the tree, for the
// check of the themes, through the helper that the walk of the pass shares (SPEC-0005, "Manual verification";
// SPEC-0007, P8), and cases 1, 2, 10, 11, 12 and 14 those of the overview and of the details (SPEC-0006, "Manual
// verification", and the notes of its fourth pull request), and cases 16 to 19 those of the page of the Machines and of
// the details of a Machine (SPEC-0008), cases 20 to 24 those of the page of the MachinePools and of the details of a
// pool (SPEC-0010), cases 25 to 29 those of the page of the ClusterClasses and of the details of a class (SPEC-0012),
// case 30 those of the two notices of the section Events (SPEC-0017), cases 31 to 33 and 48 to 50 those of the page of
// the ClusterResourceSets and of the details of a set (SPEC-0014), cases 34 to 38 those of the pages of the
// MachineDeployments and of the MachineSets and of the details of both (SPEC-0009), cases 39 to 43 those of the page of
// the control planes, of the details of one and of its template (SPEC-0011), cases 44 to 46
// those of the page of
// the providers (SPEC-0016), cases 51 to 55 those of the pages of the health checks and of the
// drain rules and of the details of both (SPEC-0013), and cases 58 to 62 those of the pages of the IP addresses and of the
// runtime extensions and of their details (SPEC-0015).
//
// The identity is a ServiceAccount in a namespace of its own, with a token from a TokenRequest, which the session
// writes, with the API server and the authority of the kubeconfig of the scripts, into a kubeconfig file in the folder
// that TEST_RESTRICTED_KUBECONFIG_FOLDER names, which the profile of Freelens dev syncs (TESTING.md, "Safety"). Every
// step grants what it allows through roles that read alone, and waits until the cluster answers so for the identity.
// The session writes only to the cluster of the definitions, through the scripts of the test environment, which check
// the target before every request. A refusal that a case expects is left out of the errors when it arrives, by its
// status and its address, the frame that sent it and the page that frame shows, a watch only by the field selector
// of a read of the Events; any other refusal, and any other error, fails the session; each case that leaves out
// refusals of its own checks that they arrived, but cases 10, 12, 13, 14 and 46, whose refusals are those of the read of
// the providers, left out for the whole session, case 56, which case 6 checks for it in the same frame, and the list of
// the namespaces, which a frame need not send again. Its end, also when a case failed, deletes the files, every object
// of RBAC, the ServiceAccount and its namespace, and checks that they are gone. The token is never logged.

import { existsSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import * as path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readExtensionConfigs, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { rowCountProblems } from "../../e2e/scripts/pre-review-checks.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import { isInside } from "../../e2e/scripts/state.mts";
import { namedWrites, pathOf, reviewOf, scaleOf } from "./actions-objects";
import {
  ACCESS_REVIEWS,
  ACTION_CONFIRM,
  cancel,
  confirm,
  notificationsOf,
  openScale,
  SCALE_BUTTON,
  SCALE_FIELD,
  untilState,
} from "./actions-page";
import { expectRestartOffWithNoCluster, restartWithoutPermission } from "./actions-restart";
import { bootstrapNodeOf, bootstrapNodeProblems, expectedBootstrapNodes, readBootstrapNode } from "./bootstrap-nodes";
import { EXPECTED_CLUSTER_CLASSES } from "./cluster-class-expectations";
import { definitionRequestsByName, kubeadmTemplateRequests } from "./cluster-classes-checks";
import {
  CLUSTER_CLASSES_PAGE,
  clusterClassDetailsOf,
  clusterClassDrawer,
  clusterClassRows,
  openClusterClassesPage,
} from "./cluster-classes-page";
import {
  CLUSTER_RESOURCE_SET_SECTIONS,
  expectedClusterResourceSets,
  setDetailsProblems,
  setTablesProblems,
} from "./cluster-resource-sets-checks";
import {
  ADD_ONS_DOOR,
  ADD_ONS_SECTION,
  CLUSTER_RESOURCE_SETS_CHIP,
  CLUSTER_RESOURCE_SETS_PAGE,
  clusterResourceSetAddresses,
  clusterResourceSetCell,
  clusterResourceSetDrawer,
  clusterResourceSetRows,
  openClusterResourceSetsPage,
  readClusterResourceSetDetails,
  readSetTables,
} from "./cluster-resource-sets-page";
import {
  CONTROL_PLANE_LIST,
  CONTROL_PLANE_TEMPLATE_VIEW,
  CONTROL_PLANES_PAGE,
  controlPlaneAddressOf,
  controlPlaneDetailsOf,
  controlPlaneDrawer,
  controlPlaneRows,
  openControlPlanesPage,
} from "./control-planes-page";
import {
  CONTROLLERS_NAMESPACE,
  CORE_DEPLOYMENT,
  controllerDeployments,
  staleCauseOf,
  statusProblems,
} from "./controllers-deployments";
import { creationRequestsOf, creationReviewOf, objectOfPane } from "./creation-checks";
import { CREATION_IDS, cancelForm, controlOf, openFormOfPage, paneOf, ROWS, untilSaid, wordsOf } from "./creation-page";
import { NODES_PATH } from "./deletion-objects";
import { restrictedDeletionCase } from "./deletion-steps";
import { eventRequestProblems, selectorOf, WARNINGS_SELECTOR } from "./events-checks";
import { endedUnanswered, readEventsSection, recordEventRequests } from "./events-page";
import { refusalsNotSeen, selectedListsNotRefused } from "./expected-refusals";
import { PLAN_CLASS } from "./extension-config-expectations";
import {
  appReady,
  catalogLists,
  clusterFrameHost,
  connectApp,
  disconnectCluster,
  environmentStep,
  expectNoKamajiExtension,
  extensionPageAddress,
  holdRequest,
  installExtension,
  navigate,
  navigateCluster,
  openCluster,
  openExtensionPage,
  recordRequests,
  reloadClusterFrame,
  selectNamespaces,
  untilQuiet,
} from "./extension-helpers";
import { CHECK_STATES, EXPECTED_DRAIN_RULES, workerOf } from "./health-check-expectations";
import {
  closeHealthCheckDetails,
  DRAIN_RULE_LIST,
  DRAIN_RULES_PAGE,
  drainRuleRows,
  HEALTH_CHECK_LIST,
  HEALTH_CHECKS_PAGE,
  healthCheckDetailsOf,
  healthCheckRows,
  openDrainRulesPage,
  openHealthChecksPage,
  readHealthCheckSections,
} from "./health-checks-page";
import {
  IP_ADDRESS_LIST,
  IP_ADDRESSES_PAGE,
  ipAddressCell,
  ipAddressClaimAddresses,
  ipAddressDetailsOf,
  ipAddressRows,
  openIPAddressesPage,
  readIPAddressSections,
  unclaimedNotice,
} from "./ip-addresses-page";
import { kubeconfigRestrictedSteps } from "./kubeconfig-restricted-steps";
import { rowBySearch, rowsOfList, searchList } from "./list-page";
import { LIST_HEAD, writeSearch } from "./list-search";
import { STEP_MACHINES } from "./machine-deletion-checks";
import { restrictedMachineCase } from "./machine-deletion-steps";
import { MACHINE_DEPLOYMENT_ROWS, MACHINE_SET_ROWS } from "./machine-deployment-expectations";
import { machinesOfOwner } from "./machine-deployments-checks";
import {
  closeReplicaDetails,
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_SET_LIST,
  machineDeploymentRows,
  machineSetRows,
  openMachineDeploymentsPage,
  openMachineSetsPage,
  replicaDetailsOf,
  replicaRow,
  replicasAddress,
} from "./machine-deployments-page";
import { EXPECTED_MACHINES } from "./machine-expectations";
import { restrictedMachineMarkCase } from "./machine-marks-steps";
import { EXPECTED_MACHINE_POOLS } from "./machine-pool-expectations";
import {
  MACHINE_POOLS_PAGE,
  machinePoolDetailsOf,
  machinePoolDrawer,
  machinePoolRow,
  machinePoolRows,
  openMachinePoolsPage,
} from "./machine-pools-page";
import {
  MACHINES_PAGE,
  machineDetailsOf,
  machineDrawer,
  machineRows,
  openMachinesPage,
  readSections,
  scrollerOf,
} from "./machines-page";
import { EXPECTED_PANELS, parsedGroup } from "./overview-expectations";
import { restrictedPauseCase } from "./pause-steps";
import { readHeader, showEntries } from "./pre-review-walk";
import { clustersServedBy, DEFINITIONS_PROVIDER_TYPES, DEFINITIONS_PROVIDERS } from "./provider-expectations";
import { notRecordedProblems } from "./providers-checks";
import {
  openProvidersPage,
  PROVIDERS_LIST,
  PROVIDERS_PAGE,
  providerCell,
  providerRows,
  providersNotices,
} from "./providers-page";
import {
  kubeadmConfigRequests,
  openWatches,
  requestLines,
  requestsBetween,
  requestsWithin,
  waitingWatches,
  watchedNamespaces,
} from "./request-checks";
import {
  accessObjects,
  accessReviews,
  allowsProviders,
  CLUSTER_CLASS_NAMESPACES,
  CLUSTER_CLASSES_ACCESSES,
  CLUSTER_CLASSES_PAGE_KINDS,
  CLUSTER_RESOURCE_SET_NAMESPACES,
  CLUSTER_RESOURCE_SETS_ACCESSES,
  CLUSTER_RESOURCE_SETS_PAGE_KINDS,
  CLUSTER_TEMPLATE,
  CLUSTERS_PAGE_DEFINITIONS,
  CLUSTERS_PAGE_KINDS,
  CONTROL_PLANE_DEFINITION,
  CONTROL_PLANE_NAMESPACES,
  CONTROL_PLANE_TEMPLATE,
  CONTROL_PLANES_ACCESSES,
  CONTROL_PLANES_PAGE_DEFINITIONS,
  CONTROL_PLANES_PAGE_KINDS,
  DEFINITIONS_PATH,
  DRAIN_RULE_NAMESPACES,
  DRAIN_RULES_PAGE_KINDS,
  EVENTS,
  EVENTS_ACCESSES,
  EXTENSION_CONFIGS,
  extraObjects,
  grantedToExtensions,
  grantedToProviders,
  grantedWhole,
  HEALTH_CHECK_NAMESPACES,
  HEALTH_CHECKS_ACCESSES,
  HEALTH_CHECKS_PAGE_KINDS,
  IDENTITY,
  IDENTITY_USER,
  INFRASTRUCTURE_DEFINITION,
  INVENTORY,
  IP_ADDRESS_NAMESPACES,
  IP_ADDRESSES_ACCESSES,
  IP_ADDRESSES_PAGE_KINDS,
  identityObjects,
  KAMAJI_CONTROL_PLANE_DEFINITION,
  kubeconfigOf,
  listPath,
  MACHINE_DEFINITION,
  MACHINE_DEPLOYMENT_NAMESPACES,
  MACHINE_DEPLOYMENTS_ACCESSES,
  MACHINE_DEPLOYMENTS_PAGE_DEFINITIONS,
  MACHINE_DEPLOYMENTS_PAGE_KINDS,
  MACHINE_DRAIN_RULES,
  MACHINE_OWNER_KINDS,
  MACHINE_POOL_DEFINITION,
  MACHINE_POOL_NAMESPACES,
  MACHINE_POOLS_ACCESSES,
  MACHINE_POOLS_PAGE_DEFINITIONS,
  MACHINE_POOLS_PAGE_KINDS,
  MACHINE_TEMPLATE_DEFINITION,
  MACHINES_ACCESSES,
  MACHINES_PAGE_DEFINITIONS,
  MACHINES_PAGE_KINDS,
  NAMED_DEFINITIONS,
  NAMESPACES,
  OVERVIEW_KINDS,
  PAGE_KINDS,
  PROVIDERS_PAGE_KINDS,
  permissionsOf,
  READ_KINDS,
  RUNTIME_EXTENSIONS_ACCESSES,
  RUNTIME_EXTENSIONS_PAGE_KINDS,
  refusedDefinitions,
  refusedLists,
  refusedProviderReads,
  SHOTS_KEPT_IN_VIEW,
  wrongAnswers,
} from "./restricted-access";
import { rolloutsWithoutPermission } from "./rollout-pause-steps";
import {
  extensionConfigDetailsOf,
  extensionConfigDrawer,
  extensionConfigRows,
  openRuntimeExtensionsPage,
  RUNTIME_EXTENSIONS_PAGE,
  readExtensionConfigSections,
} from "./runtime-extensions-page";
import { makeScreenshotsFolder, screenshotsFolder, settle as settleForShot, shoot } from "./theme-shots";
import { scalingWithoutCheck } from "./topology-scaling-steps";
import { eventsProblems, marksProblems } from "./tree-checks";
import {
  EXPECTED_MARKS,
  EXPECTED_TREES,
  outlineRows,
  RESTRICTED_TREES,
  TENANT_NOT_ENABLED,
  TREE_CLUSTERS,
} from "./tree-expectations";
import { outlineOfRows, outlineTextOf } from "./tree-outline";
import {
  detailsOf,
  expandAll,
  openTree,
  rowInView,
  rowOf,
  settledRows,
  TREE_PAGE,
  titleOf,
  tooltipLines,
  treeAddress,
  until,
} from "./tree-page";
import { upgradePathOf } from "./upgrade-objects";
import { upgradeWithoutPermission } from "./upgrade-steps";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadControlPlaneRow } from "./control-planes-page";
import type { EventRequest, ReadEventsSection } from "./events-page";
import type { ExpectedRefusal } from "./expected-refusals";
import type { AppSession, SentRequest } from "./extension-helpers";
import type { ListKind } from "./list-page";
import type { Access, Kind, ObjectKey } from "./restricted-access";
import type { DrawnRow } from "./tree-page";
import type { RestrictedRights, RestrictedUpgradeInputs } from "./upgrade-steps";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 300 * 1000;

const repository = path.resolve(import.meta.dirname, "..", "..");

// The name of the Cluster of a state of the fixtures, from its files.
function clusterOf(state: string): string {
  const cluster = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).find(
    (object) => object.kind === "Cluster",
  );

  if (!cluster) {
    throw new Error(`No Cluster in the fixtures of ${state}`);
  }
  return cluster.metadata.name;
}

const [healthyState, pausedState, kamajiState] = statesOf(["healthy", "paused", "kamaji-healthy"]);
const HEALTHY = healthyState.namespace;
const PAUSED = pausedState.namespace;
const HEALTHY_CLUSTER = clusterOf("healthy");
const PAUSED_CLUSTER = clusterOf("paused");
// The Cluster of a second provider in the role of control plane, a KamajiControlPlane (SPEC-0028, "Tests").
const KAMAJI = kamajiState.namespace;
const KAMAJI_CLUSTER = clusterOf("kamaji-healthy");
const FIXTURE_CLUSTERS = statesOf(["all"])
  .map((state) => clusterOf(state.name))
  .sort();

const CLUSTERS = PAGE_KINDS.find((kind) => kind.plural === "clusters") as Kind;
const MACHINES = PAGE_KINDS.find((kind) => kind.plural === "machines") as Kind;
const MACHINE_POOLS = PAGE_KINDS.find((kind) => kind.plural === "machinepools") as Kind;
const CLUSTER_CLASSES = PAGE_KINDS.find((kind) => kind.plural === "clusterclasses") as Kind;
const KUBEADM_CONTROL_PLANES = PAGE_KINDS.find((kind) => kind.plural === "kubeadmcontrolplanes") as Kind;

// The accesses of the cases, in the order in which the session grants them.
const CLUSTERS_IN_PAUSED: Access = {
  scope: "namespaces",
  refused: [{ plural: "clusters", namespace: PAUSED }],
  definitions: "list",
};
const CLUSTERS_IN_BOTH: Access = {
  scope: "namespaces",
  refused: [
    { plural: "clusters", namespace: HEALTHY },
    { plural: "clusters", namespace: PAUSED },
  ],
  definitions: "list",
};
const MACHINES_IN_PAUSED: Access = {
  scope: "namespaces",
  refused: [{ plural: "machines", namespace: PAUSED }],
  definitions: "list",
};
const MACHINES_IN_BOTH: Access = {
  scope: "namespaces",
  refused: [
    { plural: "machines", namespace: HEALTHY },
    { plural: "machines", namespace: PAUSED },
  ],
  definitions: "list",
};
const OVER_THE_CLUSTER: Access = { scope: "cluster" };
// That of the form that creates a Cluster (SPEC-0024, D5): no access of this session grants a write.
const CREATION_READS_REFUSED: Access = {
  scope: "namespaces",
  refused: [
    { plural: "clusterclasses", namespace: PAUSED },
    { plural: "clusterresourcesets", namespace: HEALTHY },
  ],
  definitions: "list",
};
const DEFINITIONS_BY_NAME: Access = {
  scope: "namespaces",
  refused: [],
  definitions: [CONTROL_PLANE_DEFINITION, KAMAJI_CONTROL_PLANE_DEFINITION, INFRASTRUCTURE_DEFINITION],
};
const INFRASTRUCTURE_DEFINITION_REFUSED: Access = {
  scope: "namespaces",
  refused: [],
  definitions: [CONTROL_PLANE_DEFINITION, KAMAJI_CONTROL_PLANE_DEFINITION],
};

// The accesses of the cases of the tree of a Cluster (SPEC-0005, "With a restricted identity").
function refusedInHealthy(plural: string): Access {
  return { scope: "namespaces", refused: [{ plural, namespace: HEALTHY }], definitions: "list" };
}

const CLUSTERS_IN_HEALTHY = refusedInHealthy("clusters");
const KUBEADMCONFIGS_IN_HEALTHY = refusedInHealthy("kubeadmconfigs");
const MACHINES_IN_HEALTHY = refusedInHealthy("machines");
const BINDINGS_IN_HEALTHY = refusedInHealthy("clusterresourcesetbindings");
const MACHINE_DEFINITION_REFUSED: Access = {
  scope: "namespaces",
  refused: [],
  definitions: [CONTROL_PLANE_DEFINITION, INFRASTRUCTURE_DEFINITION, MACHINE_TEMPLATE_DEFINITION],
};
const EVERY_DEFINITION_BY_NAME: Access = { scope: "namespaces", refused: [], definitions: [...NAMED_DEFINITIONS] };

// The accesses of the cases of the read of the providers (SPEC-0006, "With a restricted identity"): every kind of the
// views in the namespaces of the fixtures, and the read of the providers granted nowhere (case 12), over the whole
// cluster (case 13), or in the namespaces of healthy and of the Deployments of SPEC-0006, P21 (case 15). Every other
// access grants that read nowhere, so that it is refused over the whole cluster in every case, and in the namespaces of
// the filter that its second load reads but `default`, whose Deployments the start page of the host reads.
const PROVIDERS_REFUSED: Access = { scope: "namespaces", refused: [], definitions: "list" };
const PROVIDERS_OVER_THE_CLUSTER: Access = { ...PROVIDERS_REFUSED, providers: { scope: "cluster" } };
const PROVIDERS_IN_TWO: Access = {
  ...PROVIDERS_REFUSED,
  providers: { scope: "namespaces", namespaces: [HEALTHY, CONTROLLERS_NAMESPACE] },
};
// The same grant of the read, with every kind of the views over the whole cluster, for the part of case 15 with every
// namespace selected, whose page the identity of its first part may not list over the whole cluster.
const PROVIDERS_IN_TWO_PAGE_OVER_THE_CLUSTER: Access = {
  scope: "cluster",
  providers: { scope: "namespaces", namespaces: [HEALTHY, CONTROLLERS_NAMESPACE] },
};
const DEPLOYMENTS: Kind = { group: "apps", version: "v1", plural: "deployments" };
// The cause of the mark of the Deployment of `cluster-api` of SPEC-0006, P21, as every view words it (P20).
const CORE_CAUSE = "Controller not available, cluster-api: MinimumReplicasUnavailable";
const CLUSTER_SELF_LINK = (namespace: string, name: string) =>
  `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusters/${name}`;
// The path of the events of a namespace, which the details of the host list.
const eventsPath = (namespace: string) => listPath(EVENTS, namespace);

function kindOf(plural: string): Kind {
  const kind = READ_KINDS.find((each) => each.plural === plural);

  if (kind === undefined) throw new Error(`No kind ${plural} is read`);
  return kind;
}

// What the tree says of a node that cannot be read, in its cell Status (SPEC-0005, P12).
const KIND_NOT_READ = "Not read. Its kind could not be read in the namespace of the Cluster.";
const DEFINITION_REFUSED =
  "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.";

// The page of the Clusters in the frame of a cluster, and the overview (SPEC-0006).
const PAGE = extensionPageAddress("clusters");
const OVERVIEW_PAGE = extensionPageAddress("overview");
// The page of the Machines (SPEC-0008), by whose address its cases leave out the refusals of its reads.
const MACHINES_ADDRESS = extensionPageAddress(MACHINES_PAGE);
// The page of the MachinePools (SPEC-0010), by whose address its cases do the same.
const MACHINE_POOLS_ADDRESS = extensionPageAddress(MACHINE_POOLS_PAGE);
// The page of the ClusterClasses (SPEC-0012), by whose address its cases do the same.
const CLUSTER_CLASSES_ADDRESS = extensionPageAddress(CLUSTER_CLASSES_PAGE);
// The pages of the MachineDeployments and of the MachineSets (SPEC-0009), by whose addresses their cases do the same.
const REPLICAS_ADDRESSES = [MACHINE_DEPLOYMENT_LIST, MACHINE_SET_LIST].map((each) => replicasAddress(each));
// The page of the ClusterResourceSets (SPEC-0014), by whose address its cases do the same.
const CLUSTER_RESOURCE_SETS_ADDRESS = extensionPageAddress(CLUSTER_RESOURCE_SETS_PAGE);
// The pages of the health checks and of the drain rules (SPEC-0013), by whose addresses their cases do the same.
const HEALTH_CHECKS_ADDRESS = extensionPageAddress(HEALTH_CHECKS_PAGE);
const DRAIN_RULES_ADDRESS = extensionPageAddress(DRAIN_RULES_PAGE);
// The pages of the IP addresses and of the runtime extensions (SPEC-0015), by whose addresses their cases do the same.
const IP_ADDRESSES_ADDRESS = extensionPageAddress(IP_ADDRESSES_PAGE);
const RUNTIME_EXTENSIONS_ADDRESS = extensionPageAddress(RUNTIME_EXTENSIONS_PAGE);
// The page of the control planes (SPEC-0011), by whose address its cases do the same.
const CONTROL_PLANES_ADDRESS = extensionPageAddress(CONTROL_PLANES_PAGE);
// The page of the providers (SPEC-0016), by whose address its cases do the same.
const PROVIDERS_ADDRESS = extensionPageAddress(PROVIDERS_PAGE);

// The names of the Machines of a state of the fixtures, from its files, sorted.
function machineNamesOf(state: string): string[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state))
    .filter((object) => object.kind === "Machine")
    .map((machine) => machine.metadata.name)
    .sort();
}

const PAUSED_MACHINES = machineNamesOf("paused");

// The name that a reference of the spec of a Machine of a state names, from its files: the infrastructure machine, or
// the bootstrap object, `spec.bootstrap.configRef`.
function referenceOf(state: string, machine: string, field: "infrastructure" | "bootstrap"): string {
  const found = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).find(
    (object) => object.kind === "Machine" && object.metadata.name === machine,
  );
  const spec = found?.spec as
    | { infrastructureRef?: { name?: string }; bootstrap?: { configRef?: { name?: string } } }
    | undefined;
  const name = field === "infrastructure" ? spec?.infrastructureRef?.name : spec?.bootstrap?.configRef?.name;

  if (name === undefined) throw new Error(`The Machine ${machine} of ${state} names no ${field} object in its files`);
  return name;
}

// The MachinePool of a state, with the names that its spec gives, from its files.
interface PoolOfFiles {
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string;
  readonly config: string;
  readonly infrastructure: string;
}

function machinePoolOf(state: string): PoolOfFiles {
  const pool = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).find(
    (object) => object.kind === "MachinePool",
  );
  const spec = pool?.spec as
    | {
        clusterName: string;
        template: { spec: { bootstrap: { configRef: { name: string } }; infrastructureRef: { name: string } } };
      }
    | undefined;

  if (pool === undefined || spec === undefined) throw new Error(`No MachinePool in the fixtures of ${state}`);
  return {
    namespace: pool.metadata.namespace ?? "",
    name: pool.metadata.name,
    cluster: spec.clusterName,
    config: spec.template.spec.bootstrap.configRef.name,
    infrastructure: spec.template.spec.infrastructureRef.name,
  };
}

// The pools of the cases of the page of the MachinePools: one whose provider keeps Machines, and one whose provider keeps
// none.
const POOL = machinePoolOf("machine-pools");
const POOL_WITHOUT_MACHINES = machinePoolOf("machine-pool-without-machines");

// The one MachineDeployment or MachineSet of a state, with the names that its spec gives, from its files.
interface ReplicasOfFiles {
  readonly state: string;
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string;
  readonly desired: number;
  readonly bootstrap: string;
  readonly infrastructure: string;
}

function replicasOfFiles(kind: "MachineDeployment" | "MachineSet", state: string): ReplicasOfFiles {
  const found = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).filter((object) => object.kind === kind);

  if (found.length !== 1) throw new Error(`The fixtures of ${state} hold ${found.length} ${kind}s, not one`);

  const spec = found[0].spec as {
    clusterName: string;
    replicas: number;
    template: { spec: { bootstrap: { configRef: { name: string } }; infrastructureRef: { name: string } } };
  };

  return {
    state,
    namespace: found[0].metadata.namespace ?? "",
    name: found[0].metadata.name,
    cluster: spec.clusterName,
    desired: spec.replicas,
    bootstrap: spec.template.spec.bootstrap.configRef.name,
    infrastructure: spec.template.spec.infrastructureRef.name,
  };
}

// The objects of the cases of the pages of the MachineDeployments and of the MachineSets.
const HEALTHY_DEPLOYMENT = replicasOfFiles("MachineDeployment", "healthy");
const PAUSED_DEPLOYMENT = replicasOfFiles("MachineDeployment", "paused");
// The one of a Cluster with no topology, whose number its confirmation may write (SPEC-0018, D5).
const PLAIN_DEPLOYMENT = replicasOfFiles("MachineDeployment", "without-topology");
// Why the button Scale is off where the Cluster was not read, which may have a topology that sets the number.
const SCALE_OFF_CLUSTER_NOT_READ = "Its Cluster was not read, so who sets this number is not known.";
const HEALTHY_MACHINE_SET = replicasOfFiles("MachineSet", "healthy");
// The one of a Cluster with no topology, which may be restarted by its own date (SPEC-0020, D5).
const RESTARTED_DEPLOYMENT = replicasOfFiles("MachineDeployment", "without-topology");
const HEALTHY_FILES = readFixtureSet(path.join(repository, FIXTURES_FOLDER, "healthy"));

// The bootstrap kinds of the workers of a set, from its files (SPEC-0014, P10, P11): the name of the KubeadmConfig of
// the first of them, which the annotations of the project say to be made from a template, and what the node of that
// template must show.
function workerBootstrapOf(objects: typeof HEALTHY_FILES) {
  const templates = expectedBootstrapNodes(objects).filter((node) => node.kind === "KubeadmConfigTemplate");

  for (const { kind, metadata } of objects) {
    const from = metadata.annotations?.["cluster.x-k8s.io/cloned-from-name"];
    const template = templates.find((node) => node.name === from);

    if (kind === "KubeadmConfig" && template !== undefined) return { config: metadata.name, template };
  }
  throw new Error("No KubeadmConfig of the set was made from a KubeadmConfigTemplate of the set");
}

// The addresses of every object of a kind of the fixtures, `<namespace>/<name>`, from their files, sorted.
function addressesOfKind(kind: string): string[] {
  return statesOf(["all"])
    .flatMap(({ name }) => readFixtureSet(path.join(repository, FIXTURES_FOLDER, name)))
    .filter((object) => object.kind === kind)
    .map(({ metadata }) => `${metadata.namespace}/${metadata.name}`)
    .sort();
}

// The expected row of an object of the two kinds, by the name that its files give
// (`machine-deployment-expectations.ts`).
function expectedReplicas<Row extends readonly [state: string, name: string, ...string[]] | readonly unknown[]>(
  rows: readonly Row[],
  { state, name }: ReplicasOfFiles,
): Row {
  const row = rows.find(([each, end]) => each === state && `${TREE_CLUSTERS[state]}-${end}` === name);

  if (row === undefined) throw new Error(`No row is expected of ${name} of ${state}`);
  return row;
}

// The ClusterClass of a state and the template of its infrastructure, by the names that the files of the state give.
function clusterClassOf(state: string): { readonly name: string; readonly template: string } {
  const found = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).filter(
    (object) => object.kind === "ClusterClass",
  );
  const spec = found[0]?.spec as { infrastructure?: { templateRef?: { kind?: string; name?: string } } } | undefined;
  const { kind, name } = spec?.infrastructure?.templateRef ?? {};

  if (found.length !== 1 || kind !== "DevClusterTemplate" || name === undefined) {
    throw new Error(`The files of ${state} hold no single ClusterClass whose infrastructure is a DevClusterTemplate`);
  }
  return { name: found[0].metadata.name, template: name };
}

const HEALTHY_CLASS = clusterClassOf("healthy");
const PAUSED_CLASS = clusterClassOf("paused");

// The one ClusterResourceSet of a state, `<namespace>/<name>`, from its files.
function resourceSetOf(state: string): string {
  const found = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).filter(
    (object) => object.kind === "ClusterResourceSet",
  );

  if (found.length !== 1) throw new Error(`The fixtures of ${state} hold ${found.length} ClusterResourceSets, not one`);
  return `${found[0].metadata.namespace}/${found[0].metadata.name}`;
}

// The objects of a kind that the files of a state hold, each `<namespace>/<name>`, sorted.
function addressesIn(state: string, kind: string): string[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state))
    .filter((object) => object.kind === kind)
    .map(({ metadata }) => `${metadata.namespace}/${metadata.name}`)
    .sort();
}

// The checks of the two namespaces of cases 51 to 53, and the rules of those of cases 54 and 55, with the namespace whose
// reads the two refuse and the rule of it that selects Machines (SPEC-0013, P14).
const HEALTHY_CHECKS = addressesIn("healthy", "MachineHealthCheck");
const PAUSED_CHECKS = addressesIn("paused", "MachineHealthCheck");
const [RULES, NO_STATUS] = DRAIN_RULE_NAMESPACES;
const RULES_OF_STATES = addressesIn(CHECK_STATES, "MachineDrainRule");
const RULES_OF_NO_STATUS = addressesIn("no-status", "MachineDrainRule");
const SKIP_RULE = `${RULES}/20-skip-monitoring`;

// The claims of a state, by their names, and the one that has its address, its pool and its owner, with the text of these
// two as a cell of its row writes them, from its files (SPEC-0015).
function ipAddressClaimsOf(state: string): KubeObject[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).filter(
    (object) => object.kind === "IPAddressClaim",
  );
}

function fulfilledClaim(): { readonly name: string; readonly pool: string; readonly owner: string } {
  const claim = ipAddressClaimsOf("ip-addresses").find(({ metadata }) => metadata.name === "fulfilled");
  const pool = (claim?.spec as { poolRef?: { kind?: string; name?: string } } | undefined)?.poolRef;
  const owner = claim?.metadata.ownerReferences?.[0];

  if (claim === undefined || pool === undefined || owner === undefined) {
    throw new Error("The fixtures of ip-addresses hold no claim fulfilled with a pool and an owner");
  }
  return { name: claim.metadata.name, pool: `${pool.kind} ${pool.name}`, owner: `${owner.kind} ${owner.name}` };
}

// The second of them is NO_STATUS, above.
const [IP_ADDRESSES] = IP_ADDRESS_NAMESPACES;
const FULFILLED = fulfilledClaim();
const IP_ADDRESS_CLAIM_NAMES = ipAddressClaimsOf("ip-addresses").map(({ metadata }) => metadata.name);
const [NO_STATUS_CLAIM_NAME] = ipAddressClaimsOf("no-status").map(({ metadata }) => metadata.name);
const NO_STATUS_CLAIM = `${NO_STATUS}/${NO_STATUS_CLAIM_NAME}`;
// The ExtensionConfigs of the fixtures, by their names, sorted, and the one that the upgrade plan of the class of case 61
// names.
const EXTENSION_CONFIG_NAMES = readExtensionConfigs(path.join(repository, FIXTURES_FOLDER))
  .map(({ metadata }) => metadata.name)
  .sort();
const PLAN_EXTENSION = "discovered";

const HEALTHY_SET = resourceSetOf("healthy");
const PAUSED_SET = resourceSetOf("paused");

// The one control plane of a state, with the name of the template that it was made from, which the project writes in its
// annotation, when it has one (cluster-api:api/core/v1beta2/common_types.go), from its files.
interface ControlPlaneOfFiles {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly template: string | undefined;
}

function controlPlaneOf(state: string, kind: string): ControlPlaneOfFiles {
  const found = readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).filter((object) => object.kind === kind);

  if (found.length !== 1) throw new Error(`The fixtures of ${state} hold ${found.length} objects ${kind}, not one`);

  const { name, namespace, annotations } = found[0].metadata;

  return { kind, namespace: namespace ?? "", name, template: annotations?.["cluster.x-k8s.io/cloned-from-name"] };
}

const HEALTHY_CONTROL_PLANE = controlPlaneOf("healthy", "KubeadmControlPlane");
const PAUSED_CONTROL_PLANE = controlPlaneOf("paused", "KubeadmControlPlane");
const KAMAJI_PLANE = controlPlaneOf("kamaji-healthy", "KamajiControlPlane");

// The accesses of cases 10, 11 and 14 of the overview (SPEC-0006, "With a restricted identity"): the read of the
// providers over the whole cluster but the `Provider` of `clusterctl` (case 10); the same read, whole, in the frame of
// case 3, which may not list the definitions (case 11); and an identity that may not list the namespaces, whose
// kubeconfig names the namespace of healthy, with that read in that namespace alone (case 14).
const PROVIDERS_BUT_THE_INVENTORY: Access = {
  scope: "namespaces",
  refused: [],
  definitions: "list",
  providers: { scope: "cluster", but: [INVENTORY.plural] },
};
const PROVIDERS_WITH_DEFINITIONS_BY_NAME: Access = {
  scope: "namespaces",
  refused: [],
  definitions: [...NAMED_DEFINITIONS],
  providers: { scope: "cluster" },
};
const NO_NAMESPACES: Access = {
  scope: "namespaces",
  refused: [],
  definitions: "list",
  namespaces: false,
  startPage: ["default", HEALTHY],
  providers: { scope: "namespaces", namespaces: [HEALTHY] },
};
// The `Provider` of `clusterctl` of the fixtures, in the namespace of no-status, the inventory of the cluster.
const INVENTORY_ROW = { label: "infrastructure-docker", version: "v1.14.4", type: "InfrastructureProvider" };

// The nouns of the seven kinds of the operator in the notices of the read of the providers, which the cluster of the
// definitions serves (SPEC-0006, P15).
const OPERATOR_NOUNS = [
  "CoreProviders",
  "BootstrapProviders",
  "ControlPlaneProviders",
  "InfrastructureProviders",
  "AddonProviders",
  "IPAMProviders",
  "RuntimeExtensionProviders",
] as const;
// The bootstrap providers of the definitions, whose Clusters their Machines name (SPEC-0006, P10).
const BOOTSTRAP_PROVIDERS = DEFINITIONS_PROVIDERS.filter(
  (label) => DEFINITIONS_PROVIDER_TYPES[label] === "BootstrapProvider",
);

// The number of the Clusters that the page of the providers counts for each provider of the definitions over the objects
// of some states, by its label, from their files, N/A for those whose reads were refused (SPEC-0006, P10; SPEC-0016, P11, P12).
function clustersCounted(states: readonly string[], refused: readonly string[] = []): Record<string, string> {
  const objects = states.flatMap((state) => readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)));

  return Object.fromEntries(
    DEFINITIONS_PROVIDERS.map((label) => [
      label,
      refused.includes(label) ? "N/A" : String(clustersServedBy(label, objects).length),
    ]),
  );
}

// The total of a panel of the overview over the objects of a state, as its expectations give it.
function panelTotal(state: string, kind: string): number {
  return (EXPECTED_PANELS[state]?.[kind] ?? []).map(parsedGroup).reduce((sum, group) => sum + group.count, 0);
}

// What the notices of the page say of a refusal (src/common/views/read-state.ts).
const LIST_PERMISSION =
  "Listing them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const MACHINES_PERMISSION =
  "Reading them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
// What the notices of the page of the Machines say of a refusal of its rows (SPEC-0008, "The states that are not the
// happy one").
const MACHINES_LIST_PERMISSION =
  "Listing them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const MACHINE_POOLS_LIST_PERMISSION =
  "Listing them takes get, list and watch on machinepools of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
// What the page of the MachineDeployments says of a refusal of its rows (SPEC-0009, "The states that are not the happy
// one").
const MACHINE_DEPLOYMENTS_LIST_PERMISSION =
  "Listing them takes get, list and watch on machinedeployments of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
// The note of the status model on an object whose Machines the view did not read (SPEC-0003).
const MACHINES_NOT_GIVEN = "Not read, so not given to the status model: its Machines.";
// What the notices of the page of the ClusterClasses say of a refusal of its rows (SPEC-0012, "The states that are not the
// happy one").
const CLUSTER_CLASSES_LIST_PERMISSION =
  "Listing them takes get, list and watch on clusterclasses of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
// The permissions on the Clusters and on the DevClusterTemplates, in the words of the notices of a kind that the page
// reads beside its rows.
const CLUSTERS_PERMISSION =
  "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const TEMPLATES_PERMISSION = "get, list and watch on devclustertemplates of infrastructure.cluster.x-k8s.io";
const MACHINES_NOTE =
  "Until they can be read, the Clusters of those namespaces are evaluated without them, which the status model notes: their activities read Unknown where their Machines count, never Idle.";
// What the page of the ClusterResourceSets says of a refusal of its rows, and the permissions on the bindings and on the
// Clusters in the words of a cell and of the notice of the chip (SPEC-0014, P2, P3, "The states that are not the happy
// one").
const CLUSTER_RESOURCE_SETS_LIST_PERMISSION =
  "Listing them takes get, list and watch on clusterresourcesets of addons.cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const BINDINGS_READING =
  "Reading them takes get, list and watch on clusterresourcesetbindings of addons.cluster.x-k8s.io";
const CLUSTERS_READING = "Reading them takes get, list and watch on clusters of cluster.x-k8s.io";
// What the pages of the health checks and of the drain rules say of a refusal of their rows, and the permissions on what
// their rows and their details join (SPEC-0013, "The states that are not the happy one").
const HEALTH_CHECKS_LIST_PERMISSION =
  "Listing them takes get, list and watch on machinehealthchecks of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const DRAIN_RULES_LIST_PERMISSION =
  "Listing them takes get, list and watch on machinedrainrules of cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const permissionOn = (plural: string) => `get, list and watch on ${plural} of cluster.x-k8s.io`;
const REMEDIATION_NOT_KNOWN = "The Cluster was not read: what holds a remediation back is not all known";
// What the pages of the IP addresses and of the runtime extensions say of a refusal of their rows and of the kinds beside
// them, in a notice, in a cell and in the details (SPEC-0015, P2, P4, P11, "The states that are not the happy one").
const IP_ADDRESS_CLAIMS_LIST_PERMISSION =
  "Listing them takes get, list and watch on ipaddressclaims of ipam.cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const IP_ADDRESSES_READING = "Reading them takes get, list and watch on ipaddresses of ipam.cluster.x-k8s.io";
const ADDRESS_POOLS_READING =
  "Reading them takes get, list and watch on addresspools of ipam.test-environment.freelens.app";
const MACHINES_READING = "Reading them takes get, list and watch on machines of cluster.x-k8s.io";
const CLUSTER_CLASSES_READING = "Reading them takes get, list and watch on clusterclasses of cluster.x-k8s.io";
// The details say the permission of the object that they could not read, in one namespace.
const inTheDetails = (reading: string) =>
  `${reading.replace("Reading them", "Reading it")}, in that namespace or over the whole cluster.`;
const EXTENSION_CONFIGS_READING = "get, list and watch on extensionconfigs of runtime.cluster.x-k8s.io";
const POOL_KIND_NOT_READ = "Not read. Its kind could not be read in this namespace.";
// What the page of the control planes says of a refusal of its two kinds of the fixtures and of the Clusters that name the
// others, and what the list goes without (SPEC-0011, P1, P2, "The states that are not the happy one").
const CONTROL_PLANES_LIST_PERMISSION =
  "Listing them takes get, list and watch on kubeadmcontrolplanes of controlplane.cluster.x-k8s.io, in those namespaces or over the whole cluster.";
const CONTROL_PLANES_WITHOUT_CLUSTERS =
  "Until they can be read, the page cannot find the control planes of other providers, which only a Cluster names, in the namespaces that could not be read, and the Cluster of a control plane is the text of its label.";
const CLUSTERS_HELD =
  "The Clusters of this namespace could not be read, and are held back until a load of them ends well.";
const CONTROL_PLANES_UNREAD = "The list holds none of those that could not be read.";
const MACHINES_IN_THAT_NAMESPACE =
  "Reading it takes get, list and watch on machines of cluster.x-k8s.io, in that namespace or over the whole cluster.";
const CONTROL_PLANE_TEMPLATE_PERMISSION =
  "Reading it takes get on kubeadmcontrolplanetemplates of controlplane.cluster.x-k8s.io, in that namespace or over the whole cluster.";
const DEFINITION_PERMISSION =
  "Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.";
// What the page of the providers says of a refusal of the Clusters or of the Machines, which it lists and follows and
// never gets by a name, in its notice and in the cells that count them (SPEC-0016, "The reads", P11); of the inventory
// that could not be read, in a cell; and of the definitions that could not be listed.
const servedReading = (plural: string) => `list and watch on ${plural} of cluster.x-k8s.io`;
const SERVED_NOTES: Readonly<Record<string, string>> = {
  Cluster: "Until they can be read, the Clusters that each provider serves are not counted.",
  Machine:
    "Until they can be read, the Clusters that a bootstrap provider serves, which their Machines name, are not counted.",
};
const INVENTORY_NOT_READ =
  "The Provider objects of clusterctl could not be read over the whole cluster: reading them takes list and watch on providers of clusterctl.cluster.x-k8s.io";
const DEFINITIONS_NOT_LISTED = "The definitions of this cluster could not be listed";
const DEFINITIONS_LISTING = "Listing them takes list on customresourcedefinitions of apiextensions.k8s.io.";
// What the section Events and the tree say of a refusal of the events (SPEC-0017, P6, P12), and the words of a section
// with none about a Machine, one of the kinds about which the project writes events (E8).
const EVENTS_READ_PERMISSION =
  "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster.";
const EVENTS_HELD_BACK =
  "Until they can be read, the column Events reads Not read. The health, the activity and the counts of the tree do not rest on events.";
const NO_EVENTS_OF_A_MACHINE =
  "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none.";
// The sections of the details of a worker of healthy, from its file: no certificates, no deletion, no gate of its own
// and no taint (SPEC-0008, "The details").
const WORKER_SECTIONS = ["status", "place", "node", "versions", "bootstrap", "infrastructure", "conditions"];
// The time within which the host asks again for a watch that failed once, with room: it asks the cluster for its version
// within 2 s, and starts the watch again within 2 s of the answer
// (freelens:packages/core/src/renderer/k8s/watch-reconnect/create-watch-reconnect.ts:33-46 at v2.2.0).
const ASKED_AGAIN_MILLISECONDS = 6000;
const NOT_FOLLOWED_LINES = [
  "A change reaches it when the namespace filter changes or the page opens again.",
  "Freelens follows a list read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
  // Where a selection that leaves out one namespace is past the budget of the watches of a page, how many it may hold.
  /A selection (?:that leaves out a namespace|of \d+ namespaces or fewer) is read and watched namespace by namespace\./,
];
// The watches that the stores of a page may hold open together (src/common/views/read-state.ts; P19), and what the
// notice of the kinds past them says beside its title, for a number of kinds and of namespaces (P34).
const WATCH_BUDGET = 200;
const kindsNotFollowedLines = (kinds: number, namespaces: number) => [
  "A change of them reaches this page when the namespace filter changes or the page opens again.",
  `Freelens watches each kind in each namespace selected: ${kinds} kinds in ${namespaces} namespaces take more watches than one page may hold open.`,
  `Select ${Math.floor(WATCH_BUDGET / kinds)} namespaces or fewer to have every kind followed.`,
];
// The nouns of the kinds of the page of the Clusters in that notice, by their plurals (src/renderer/reads/page-stores.ts).
const PAGE_NOUNS: Readonly<Record<string, string>> = {
  clusters: "Clusters",
  machines: "Machines",
  machinesets: "MachineSets",
  machinedeployments: "MachineDeployments",
  machinepools: "MachinePools",
  kubeadmcontrolplanes: "KubeadmControlPlanes",
  machinehealthchecks: "MachineHealthChecks",
  clusterclasses: "ClusterClasses",
  clusterresourcesets: "ClusterResourceSets",
  clusterresourcesetbindings: "ClusterResourceSetBindings",
  kamajicontrolplanes: "KamajiControlPlane objects",
  devclusters: "DevCluster objects",
};

// The folder whose kubeconfig files the profile of Freelens dev syncs, for the identity of the session.
const folder = process.env.TEST_RESTRICTED_KUBECONFIG_FOLDER;

function list(items: readonly unknown[]): string {
  return JSON.stringify({ apiVersion: "v1", kind: "List", items });
}

// Why the session cannot run here, or nothing when it can: a folder that the profile syncs, outside the repository,
// where the token of the identity never ends up in a commit.
function folderProblem(): string | undefined {
  if (!folder) {
    return "TEST_RESTRICTED_KUBECONFIG_FOLDER names no folder that the profile of Freelens dev syncs";
  }
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    return `${folder}, which TEST_RESTRICTED_KUBECONFIG_FOLDER names, is not a folder`;
  }

  if (isInside(realpathSync(repository), realpathSync(folder))) {
    return `${folder} is inside the repository, where the token of the identity could end up in a commit`;
  }
  return undefined;
}

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session skips
// with a warning when it cannot run, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  let reason = folderProblem();

  if (reason === undefined) {
    try {
      return await openDefinitions();
    } catch (error) {
      reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;
    }
  }
  if (process.env.CI) {
    throw new Error(`Cannot run the restricted session: ${reason}`);
  }
  console.warn(`Skipping the restricted session: ${reason}`);
  return undefined;
}

const definitions = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the Clusters for a user who may read only part of the cluster", () => {
  const cluster = definitions as DefinitionsSession;
  const file = path.join(folder ?? "", IDENTITY.file);
  // The second kubeconfig of case 14, which that case alone writes and removes.
  const namespacedFile = path.join(folder ?? "", IDENTITY.namespacedFile);
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let frameHost = "";
  // The label of case 4, while it is set.
  let labelled: string | undefined;
  // What the kubeconfig of the identity holds, which case 14 writes into a second file, with the namespace of its
  // context.
  let kubeconfigParts: { server: string; certificateAuthorityData: string; token: string } | undefined;

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) {
      throw new Error("The cluster of the identity is not open");
    }
    return { session, frame };
  }

  // The objects of RBAC that the session made, as the cluster lists them by the label of the session.
  function existingObjects(): ObjectKey[] {
    return cluster
      .kubectl([
        "get",
        "clusterroles.rbac.authorization.k8s.io,clusterrolebindings.rbac.authorization.k8s.io,rolebindings.rbac.authorization.k8s.io",
        "--all-namespaces",
        "--selector",
        `${IDENTITY.label}=${IDENTITY.labelValue}`,
        "--output",
        'jsonpath={range .items[*]}{.kind}{"\\t"}{.metadata.namespace}{"\\t"}{.metadata.name}{"\\n"}{end}',
      ])
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => {
        const [kind, namespace, name] = line.split("\t");

        return { kind, namespace, name };
      });
  }

  function deleteObject({ kind, namespace, name }: ObjectKey) {
    cluster.kubectl([
      "delete",
      `${kind.toLowerCase()}s.rbac.authorization.k8s.io`,
      name,
      ...(namespace ? ["--namespace", namespace] : []),
      "--ignore-not-found",
    ]);
  }

  // Grants an access: its objects applied, those of the access before it deleted, and then every permission that it
  // decides asked of the cluster, in one batch of SubjectAccessReviews, until the cluster answers each as the access
  // does, so that the next read of the identity sees it. It waits with `vi.waitFor`, which runs in a hook too, where
  // Vitest refuses `expect.poll`: the hook that grants the first access is one.
  async function grant(next: Access) {
    const objects = accessObjects(next);
    const permissions = permissionsOf(next);

    cluster.apply(list(objects));
    for (const extra of extraObjects(existingObjects(), objects)) deleteObject(extra);
    await vi.waitFor(
      () => {
        const wrong = wrongAnswers(
          permissions,
          cluster.kubectl(["create", "--output", "json", "--filename", "-"], {
            input: list(accessReviews(permissions)),
          }),
        );

        if (wrong.length > 0) {
          throw new Error(`The cluster does not answer yet as the access says:\n${wrong.join("\n")}`);
        }
      },
      { timeout: 120 * 1000, interval: 1000 },
    );
  }

  // The message of the refusal of a request of the identity, as the cluster writes it, which the page shows.
  function refusalMessage(path: string): string {
    const { status, stderr } = cluster.impersonate(IDENTITY_USER, ["get", "--raw", path]);
    const message = /^Error from server \(Forbidden\): (.+)$/m.exec(stderr)?.[1]?.trim();

    if (status === 0 || message === undefined) {
      throw new Error(`The cluster does not refuse ${path} to the identity`);
    }
    return message;
  }

  // Leaves out, while a case runs, the refusals of the lists and of the gets that it expects from the frame of the
  // cluster of the identity, while that frame shows the page of the Clusters, or on any page for a refusal that comes
  // as the frame starts. A refusal is a path, or what an expectation names beside it, as the watch of the events by its
  // selector (SPEC-0017, "In Freelens", 4).
  function expectRefusals(
    refusals: readonly (string | Omit<ExpectedRefusal, "frameHost" | "page">)[],
    { anyPage = false, page = PAGE } = {},
  ): () => void {
    return opened().session.expectRefusals(
      refusals
        .map((refusal) => (typeof refusal === "string" ? { path: refusal } : refusal))
        .map((refusal) => (anyPage ? { frameHost, ...refusal } : { frameHost, page, ...refusal })),
    );
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one, through the helper
  // that the walk of the pass before a milestone review and the session of the tree share (SPEC-0007, P8).
  async function shot(name: string) {
    if (screenshotsFolder() === undefined) return;
    makeScreenshotsFolder();
    // "Cluster API" and its groups expanded, as the walks expand them, so that the screenshot shows the entry of the
    // page that is open: the storage of the sidebar is one for each cluster, and the cluster of the identity has its
    // own (SPEC-0007, P12).
    await showEntries(opened().frame);

    // The element that tells the state of the name, away from the top of the page, scrolled into view: to the top of the
    // window, or as little as it needs (SPEC-0007, P12).
    const kept = SHOTS_KEPT_IN_VIEW[name];

    if (kept !== undefined) {
      const element = opened().frame.locator(kept.selector).first();

      if (kept.start) await element.evaluate((node) => node.scrollIntoView({ block: "start" }), undefined, viewTimeout);
      else await element.scrollIntoViewIfNeeded(viewTimeout);
    }
    // No tooltip open, no focus, and the page at its top as the walk photographs, but the scrollers that hold the element
    // that tells the state of the name, whose scroll the screenshot keeps, that element read back from its top to its
    // bottom, by what the page draws there (SPEC-0007, P12).
    expect(
      await settleForShot(opened().session.window, { keepScroll: kept?.selector }),
      `restricted-${name}.png`,
    ).toEqual([]);
    await shoot(opened().session.window, `restricted-${name}.png`);
  }

  // The tree of the Cluster of healthy, every node expanded, and its rows once none of them loads; its outline as
  // `tree-expectations.ts` writes it.
  async function treeOfHealthy(expected: string): Promise<{ tree: Locator; rows: DrawnRow[] }> {
    const tree = await openTree(opened().frame, HEALTHY, HEALTHY_CLUSTER);

    await expandAll(tree);

    const rows = await settledRows(tree);

    expect(outlineOfRows(rows)).toEqual(outlineRows(expected));
    return { tree, rows };
  }

  function rowWith(rows: readonly DrawnRow[], text: string): DrawnRow {
    const found = rows.filter((row) => outlineTextOf(row) === text);

    if (found.length !== 1) throw new Error(`${found.length} rows are ${text}`);
    return found[0];
  }

  // The notice of the tree for a kind that the identity may not read in the namespace of healthy (SPEC-0005, P19): its
  // title, the message of the answer and the permission, and the nodes that it leaves unread.
  async function expectNotice(kind: string, noun: string, plural: string, lines: readonly string[]) {
    const notice = opened().frame.getByTestId(`capi-notice-kind-${kind}`);
    const read = kindOf(plural);

    await notice.waitFor(viewTimeout);

    const text = (await notice.textContent()) ?? "";

    expect(text).toContain(`The ${noun} could not all be read`);
    expect(text).toContain(refusalMessage(listPath(read, HEALTHY)));
    expect(text).toContain(
      `Reading them takes get, list and watch on ${read.plural} of ${read.group}, in those namespaces or over the whole cluster.`,
    );
    for (const line of lines) expect(text).toContain(line);
  }

  // Leaves the page of the tree for the page with no Cluster, so that no read of the tree runs into the next case.
  async function leaveTree() {
    const { frame } = opened();

    await navigateCluster(frame, TREE_PAGE);
    await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);
  }

  // Closes the details of the extension by the close icon of their drawer, as a person closes details that opened at
  // their address: no click in the frame gave it the keyboard, which stays where it was before the frame was loaded
  // again, so an Escape would not reach the frame, whose drawer closes on the keys that its own window receives.
  async function closeDetails(details: Locator) {
    await details.getByTestId("capi-cluster-details-close").click();
    await details.waitFor({ state: "detached", ...viewTimeout });
  }

  // Waits for the chip of a filter, by its test id, and checks what it names; `what` begins the words of a page that shows
  // none.
  async function expectChip(testId: string, filter: string, what: string) {
    const chip = opened().frame.getByTestId(testId);

    await chip.waitFor(viewTimeout).catch((error: unknown) => {
      throw new Error(
        `${what} showed no chip of the filter: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
    expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by ${filter}`);
  }

  // Checks that every refusal that a case waits for arrived since the case started, so that a refusal that the case
  // expects is never one that the frame no longer sends.
  function expectRefusalsSeen(paths: readonly string[], leftOutBefore: number) {
    expect(refusalsNotSeen(paths, opened().session.refusalsLeftOut().slice(leftOutBefore))).toEqual([]);
  }

  // Waits until the lists of the events at these paths, which the details of the host sent as they opened over a page,
  // for the namespaces of the filter whose events the identity may not read, have been refused and left out, before the
  // frame leaves that page, on which alone a case expects the refusals.
  async function untilEventsRefused(paths: readonly string[], leftOutBefore: number) {
    await expect
      .poll(() => refusalsNotSeen(paths, opened().session.refusalsLeftOut().slice(leftOutBefore)), viewTimeout)
      .toEqual([]);
  }

  // The page of the Clusters, open with its list.
  async function openPage(): Promise<Locator> {
    const { frame } = opened();

    await openExtensionPage(frame, "clusters");

    const page = frame.getByTestId("capi-clusters-page");

    await page.locator(LIST_HEAD).waitFor(viewTimeout);
    return page;
  }

  // The names of the Clusters that the list shows, sorted: every row, read by scrolling the virtual list of the host
  // from its top to its end, since the list draws the rows of its window alone, which no longer holds the Clusters of
  // every state since the sets of SPEC-0011 (29 of them, 28 drawn), and scrolled back to its top at the end. The names
  // are held against the count that the header of the list states, as the walk of SPEC-0007 holds its rows, and a
  // difference is one line more of the result: a Cluster listed twice, or a row that was not read.
  //
  // The host takes the list away when a search or the filter by namespace leaves it no row
  // (freelens:packages/core/src/renderer/components/table/table.tsx:274-275), also between two steps of a read. A list
  // that is gone shows no Cluster and is read so, after a second at most: a locator waits 30 seconds by default for an
  // element that does not come back, half the minute that a poll of the names has.
  async function listedNames(page: Locator): Promise<string[]> {
    const drawn = async () =>
      (await page.getByTestId("capi-cluster-name").allTextContents()).map((name) => name.trim());
    const scroller = scrollerOf(page);
    // Scrolls the list to its top, or by half its height, waits two frames, in which it draws its window, and says
    // whether it moved; nothing when the list is gone.
    const scroll = async (to: "top" | "step"): Promise<boolean | undefined> => {
      try {
        return await scroller.evaluate(
          async (element, how) => {
            const before = element.scrollTop;

            element.scrollTop = how === "top" ? 0 : before + element.clientHeight / 2;

            const moved = element.scrollTop !== before;

            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            return moved;
          },
          to,
          { timeout: 1000 },
        );
      } catch (error) {
        if ((await scroller.count()) === 0) return undefined;
        throw error;
      }
    };

    // A list that the host does not draw in a virtual list holds every row at once.
    if ((await scroller.count()) === 0) return (await drawn()).sort();

    const seen = new Set<string>();
    let moved = await scroll("top");

    do {
      if (moved === undefined) return [];
      for (const name of await drawn()) seen.add(name);
      moved = await scroll("step");
    } while (moved !== false);
    if ((await scroll("top")) === undefined || seen.size === 0) return [];

    const header = await readHeader(opened().frame);

    return [...[...seen].sort(), ...rowCountProblems("the list of the Clusters", seen.size, header)];
  }

  // The words of the activities of the row of a Cluster.
  async function activitiesOf(page: Locator, name: string): Promise<(string | null)[]> {
    const row = page
      .locator(".TableRow")
      .filter({ has: opened().frame.getByTestId("capi-cluster-name").getByText(name, { exact: true }) });

    await row.getByTestId("capi-cluster-activity").first().waitFor(viewTimeout);
    return row
      .getByTestId("capi-cluster-activity")
      .evaluateAll((marks) => marks.map((mark) => mark.dataset.word ?? null));
  }

  // Whether an element comes before the table of the layout of its page, as a notice over the list does.
  function beforeTheTable(notice: Locator, pageTestId = "capi-clusters-page"): Promise<boolean> {
    return notice.evaluate((element, testId) => {
      const table = element.closest(`[data-testid="${testId}"]`)?.querySelector(".TableHead");

      return (
        table !== null &&
        table !== undefined &&
        (element.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      );
    }, pageTestId);
  }

  // The namespace `default` alone, where every access lets the identity read every kind, and the empty list of the host,
  // once its load has ended: the state between two steps, so that no read of the step before runs on.
  async function settle(page: Locator) {
    await selectNamespaces(opened().frame, ["default"]);
    await page.locator(".NoItems").waitFor(viewTimeout);
    await expect.poll(() => page.locator('[data-testid^="capi-notice-"]').count(), viewTimeout).toBe(0);
  }

  // Selects namespaces one by one, on the page of the Clusters, and gives, once the frame is quiet, the namespaces in
  // which each kind of the page is watched, sorted, by its plural. None of the watches waits with no answer, which is
  // read first: what the frame asks for next waits behind one that does (P19).
  async function watchesAfterChoosing(
    recorder: { requests(): SentRequest[] },
    namespaces: readonly string[],
  ): Promise<Record<string, string[]>> {
    const from = Date.now();

    await selectNamespaces(opened().frame, namespaces);

    const sent = await untilQuiet(recorder, from);
    const waiting = waitingWatches(sent);
    const watched = watchedNamespaces(openWatches(sent));
    const ofThePage = CLUSTERS_PAGE_KINDS.map((kind) => [kind.plural, (watched[listPath(kind)] ?? []).sort()] as const);

    console.log(
      `${namespaces.length} namespaces chosen one by one, ${CLUSTERS_PAGE_KINDS.length} kinds: ${sent.length} requests sent since, ${ofThePage.reduce((sum, [, each]) => sum + each.length, 0)} watches of the page open, ${waiting.length} watches with no answer`,
    );
    expect(watchedNamespaces(waiting)).toEqual({});
    return Object.fromEntries(ofThePage);
  }

  // Starts a step: the page settled in `default`, the access of the step granted, and, when the step refuses a kind in
  // a namespace that the frame read before, the frame loaded again, so that no API of the host keeps the version of a
  // list from before the refusal, from which a watch would start and be refused; then the page, which the session
  // opens itself, since a frame that starts may show the start page of the host.
  async function startStep(next: Access, { reload }: { reload: boolean }): Promise<Locator> {
    const { session, frame } = opened();

    await settle(await openPage());
    await grant(next);
    if (reload) {
      await reloadClusterFrame(session, frame);
    }
    return openPage();
  }

  // Sets or removes a label of the Cluster of healthy with a merge patch.
  function patchLabel(key: string, value: string | null) {
    cluster.kubectl([
      "patch",
      "clusters.v1beta2.cluster.x-k8s.io",
      HEALTHY_CLUSTER,
      "--namespace",
      HEALTHY,
      "--type",
      "merge",
      "--patch",
      JSON.stringify({ metadata: { labels: { [key]: value } } }),
    ]);
  }

  // Removes what a run that was killed left: the file, every object of RBAC of the session, and its namespace.
  function removeLeftovers() {
    rmSync(file, { force: true });
    rmSync(namespacedFile, { force: true });
    for (const object of existingObjects()) deleteObject(object);
    cluster.kubectl(["delete", "namespace", IDENTITY.namespace, "--ignore-not-found", "--wait", "--timeout", "180s"], {
      timeout: 4 * 60 * 1000,
    });
  }

  beforeAll(async () => {
    removeLeftovers();
    cluster.apply(list(identityObjects()));
    await grant(CLUSTERS_IN_PAUSED);

    // The token of the identity goes from kubectl into the file alone.
    const token = cluster
      .kubectl(["create", "token", IDENTITY.serviceAccount, "--namespace", IDENTITY.namespace, "--duration", "3600s"])
      .trim();
    const { server, certificateAuthorityData } = cluster.apiServer();

    writeFileSync(file, kubeconfigOf(server, certificateAuthorityData, token), { mode: 0o600 });
    kubeconfigParts = { server, certificateAuthorityData, token };

    session = await connectApp();
    await installExtension(session);
    // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
    await expectNoKamajiExtension(session);

    const app = session;

    // The catalog that does not list the identity, accessible namespaces that the profile kept and that cannot be
    // emptied, or its frame that does not start, is a failure of the environment (SPEC-0007, P16), with the message that
    // it had, as for the kind cluster (`openKindCluster`).
    frame = await environmentStep(async () => {
      // `vi.waitFor`, as in `grant`: Vitest refuses `expect.poll` in a hook.
      await vi.waitFor(
        async () => {
          if (!(await catalogLists(app, IDENTITY.context))) {
            throw new Error(
              `The catalog does not list ${IDENTITY.context}: add the folder ${folder} in Kubeconfig Syncs of the profile of Freelens dev`,
            );
          }
        },
        { timeout: 120 * 1000, interval: 1000 },
      );
      // The accessible namespaces of the cluster emptied before it opens, or the session fails here, saying why.
      try {
        await emptyAccessibleNamespaces(app);
      } catch (error) {
        throw new Error(
          `The accessible namespaces of ${IDENTITY.context} could not be emptied in its settings: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      return openCluster(app, IDENTITY.context);
    });
    frameHost = new URL(frame.url()).host;
    // The read of the providers, which every view makes, is refused over the whole cluster in every case, and in each
    // namespace of the filter that its second load reads where the access grants it nothing (SPEC-0006, P3, "With a
    // restricted identity"): the session leaves those refusals out from the frame of the identity, on any page, by the
    // address of each list and, for the Deployments, by the selector of the label of a provider, for its whole length,
    // since that read follows the filter and reads again at each mount of a view, also between two cases.
    session.expectRefusals(
      refusedProviderReads(PROVIDERS_REFUSED, [...NAMESPACES, CONTROLLERS_NAMESPACE]).map((refusal) => ({
        frameHost,
        ...refusal,
      })),
    );
  }, stepTimeout);

  // A case that failed did not reach its end: its filter still selects the namespaces where its access refuses a kind,
  // which the page that the next step opens would list with no case that expects the refusals, and its errors are not
  // read yet. The filter goes to `default`, as each case ends, and those errors are said with the failure of the case that
  // left them, so that they fail no other.
  afterEach(async ({ task }) => {
    if (task.result?.state !== "fail" || session === undefined || frame === undefined) return;
    await selectNamespaces(frame, ["default"]);
    expect(await session.newErrors(), "the errors that the case that failed left unread").toEqual([]);
  });

  afterAll(async () => {
    // Every step of the end runs whatever failed before it; what failed is thrown once the end is done.
    const failures: unknown[] = [];
    const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };

    // The errors stop being collected before the cluster is disconnected: what the app logs while it disconnects says
    // nothing about the extension. Each case ends on the errors that no check before its own had (`newErrors`), and one
    // that failed before its check on those that it left, so that an error fails one check and never none; this is the
    // last of them, for the errors logged after every other.
    const errors = await attempt(async () => {
      await session?.stopCollecting();

      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    if (labelled !== undefined) {
      const key = labelled;

      await attempt(() => patchLabel(key, null), undefined);
    }
    if (session) {
      const app = session;

      await attempt(() => disconnectCluster(app, IDENTITY.context), undefined);
      // Again at the end, also when the second part of case 14 could not empty them.
      await attempt(() => emptyAccessibleNamespaces(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => rmSync(file, { force: true }), undefined);
    await attempt(() => rmSync(namespacedFile, { force: true }), undefined);
    await attempt(() => {
      for (const object of existingObjects()) deleteObject(object);
      cluster.kubectl(
        ["delete", "namespace", IDENTITY.namespace, "--ignore-not-found", "--wait", "--timeout", "180s"],
        { timeout: 4 * 60 * 1000 },
      );
    }, undefined);

    // What the session made is gone: the file, the objects of RBAC, and the namespace with its ServiceAccount.
    const left = await attempt(
      () => [
        ...[file, namespacedFile].filter((each) => existsSync(each)),
        ...existingObjects().map((object) => `${object.kind} ${object.namespace}/${object.name}`),
        ...cluster
          .kubectl(["get", "namespace", IDENTITY.namespace, "--ignore-not-found", "--output", "name"])
          .split("\n")
          .filter((line) => line.length > 0),
      ],
      [] as string[],
    );

    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...(left.length === 0 ? [] : [`The session left:\n${left.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) {
      throw new Error(
        `${failed.length === 1 ? "A check" : `${failed.length} checks`} at the end of the session failed:\n\n${failed.join("\n\n")}`,
      );
    }
  }, stepTimeout);

  it(
    "case 1: the Clusters refused in the namespace of paused alone give Partial, over the whole cluster and in both namespaces Restricted (P25, P26)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const refusals = (kinds: readonly Kind[]) => [
        ...refusedLists(CLUSTERS_IN_PAUSED, [HEALTHY, PAUSED], kinds),
        ...refusedLists(CLUSTERS_IN_PAUSED, "every", kinds),
        ...refusedLists(CLUSTERS_IN_BOTH, [HEALTHY, PAUSED], kinds),
      ];
      const stopPage = expectRefusals(refusals(CLUSTERS_PAGE_KINDS));
      // The same refusals on the overview, which reads the kinds of the page of the Clusters but those of the section
      // Add-ons (SPEC-0006, P3; SPEC-0014, P3).
      const stopOverview = expectRefusals(refusals(OVERVIEW_KINDS), { page: OVERVIEW_PAGE });
      const stop = () => {
        stopPage();
        stopOverview();
      };

      try {
        // The frame has read no Cluster yet, so the first access needs no load of the frame of its own.
        const page = await openPage();

        // Refused in the namespace of paused alone: the Clusters of healthy, and over them the notice of Partial, with
        // the message of the answer and the permission, and in the header the mark of the host for the failure of its
        // load.
        await selectNamespaces(frame, [HEALTHY, PAUSED]);

        const partial = page.getByTestId("capi-notice-list-partial");

        await partial.waitFor(viewTimeout);
        await expect.poll(() => listedNames(page), viewTimeout).toEqual([HEALTHY_CLUSTER]);
        expect(await beforeTheTable(partial)).toBe(true);
        expect(await partial.textContent()).toContain("The Clusters could not all be read");
        expect(await partial.textContent()).toContain(refusalMessage(listPath(CLUSTERS, PAUSED)));
        expect(await partial.textContent()).toContain(LIST_PERMISSION);
        await page.locator(".header .load-error").waitFor(viewTimeout);
        await shot("clusters-partial");

        // The overview, with the same namespaces (SPEC-0006, case 1): the notice of Partial over the parts, which names
        // the Clusters and the permission; the panel of the Clusters Not counted, with the message of the refusal and
        // the permission, never a zero, since the page holds a kind back in every namespace of a load that failed in
        // one of them, and the host loads both namespaces together (SPEC-0006, "Notes and deviations", the panels of
        // the third pull request and the fix round of the fourth); and the objects of paused counted nowhere, since
        // their Cluster was not read (P4).
        const overview = await openOverview();
        const overviewPartial = overview.getByTestId("capi-notice-list-partial");

        await overviewPartial.waitFor(viewTimeout);
        expect(await overviewPartial.textContent()).toContain("The Clusters could not all be read");
        expect(await overviewPartial.textContent()).toContain(LIST_PERMISSION);
        await expect
          .poll(() => panelState(overview, "Cluster"), viewTimeout)
          .toMatch(/^Not counted: .+ Reading them takes list and watch on clusters of cluster\.x-k8s\.io\.$/);
        expect(await panelState(overview, "Cluster")).toContain(refusalMessage(listPath(CLUSTERS, PAUSED)));
        expect(await overview.getByTestId("capi-overview-panel-Cluster-title").count()).toBe(0);
        await expect
          .poll(() => panelTitle(overview, "Machine"), viewTimeout)
          .toBe(`Machines (${panelTotal("healthy", "Machine")})`);
        await shot("overview-partial");
        await openPage();

        // Every namespace selected, which the host reads over the whole cluster, where grants in namespaces do not
        // reach: Restricted, never the empty list, with the message of the answer, which says that the user may not
        // list the Clusters over the whole cluster, and "not counted" next to the mark of the host.
        await selectNamespaces(frame, []);

        const restricted = page.getByTestId("capi-notice-list-restricted");

        await restricted.waitFor(viewTimeout);
        expect(await restricted.textContent()).toContain(
          "You may not list the Clusters over the whole cluster, which is how Freelens reads every namespace",
        );
        expect(await restricted.textContent()).toContain(refusalMessage(listPath(CLUSTERS)));
        expect(await restricted.textContent()).toContain(LIST_PERMISSION);
        expect(await restricted.textContent()).toContain(
          "Select in the namespace filter the namespaces whose Clusters you may read.",
        );
        await page.locator(".header").getByTestId("capi-clusters-not-counted").waitFor(viewTimeout);
        await page.locator(".header .load-error").waitFor(viewTimeout);
        expect(await listedNames(page)).toEqual([]);
        expect(await page.locator(".NoItems").count()).toBe(0);
        await shot("clusters-restricted");

        // The namespace of healthy alone: its Clusters, and no notice.
        await selectNamespaces(frame, [HEALTHY]);
        await expect.poll(() => listedNames(page), viewTimeout).toEqual([HEALTHY_CLUSTER]);
        await expect.poll(() => page.locator('[data-testid^="capi-notice-list-"]').count(), viewTimeout).toBe(0);

        // Refused in both namespaces, the namespace of healthy after the frame read its Clusters: in a frame loaded
        // again, Restricted, with the message of each answer, and "not counted" next to the mark of the host.
        await startStep(CLUSTERS_IN_BOTH, { reload: true });
        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await restricted.waitFor(viewTimeout);
        expect(await restricted.textContent()).toContain(
          "You may not list the Clusters of the namespaces that the filter selects",
        );
        for (const namespace of [HEALTHY, PAUSED]) {
          expect(await restricted.textContent()).toContain(refusalMessage(listPath(CLUSTERS, namespace)));
        }
        expect(await restricted.textContent()).toContain(LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-clusters-not-counted").waitFor(viewTimeout);
        await page.locator(".header .load-error").waitFor(viewTimeout);
        expect(await listedNames(page)).toEqual([]);
        expect(await page.locator(".NoItems").count()).toBe(0);

        // The overview, refused in both (SPEC-0006, case 1): the list says in the place of its rows that the user may
        // not list the Clusters, with "not counted", and every part but the providers says that the Clusters could not
        // be read (P15).
        const refusedOverview = await openOverview();

        await refusedOverview.getByTestId("capi-notice-list-restricted").waitFor(viewTimeout);
        expect(await refusedOverview.getByTestId("capi-notice-list-restricted").textContent()).toContain(
          LIST_PERMISSION,
        );
        await refusedOverview.locator(".header").getByTestId("capi-overview-not-counted").waitFor(viewTimeout);
        await expect
          .poll(() => refusedOverview.getByTestId("capi-overview-clusters-unread").count(), viewTimeout)
          .toBe(3);
        await refusedOverview.getByTestId("capi-overview-providers").waitFor(viewTimeout);
        await shot("overview-restricted");
        await openPage();

        // The loads of the refused namespaces end before the refusals stop being expected.
        await settle(page);
        expectRefusalsSeen(
          [listPath(CLUSTERS, PAUSED), listPath(CLUSTERS), listPath(CLUSTERS, HEALTHY)],
          leftOutBefore,
        );
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  // The cases of the page of the providers (SPEC-0016, "In Freelens", the restricted identity), each after the case whose
  // access it keeps, with no load of the frame of its own. Each leaves out the refusals of the Clusters and of the Machines
  // on that page alone, those of the read of the providers being left out for the whole session, and ends with the page of
  // the Clusters in `default`. With TEST_PLANT_PROVIDERS_GRANTED each takes its access with nothing refused, so that its
  // first notice never comes.
  function plantedForProviders(access: Access): Access {
    return process.env.TEST_PLANT_PROVIDERS_GRANTED ? grantedToProviders(access) : access;
  }

  // The page of the providers with the namespaces of the filter as they are, once every count of Clusters is drawn.
  function openProviders(): Promise<Locator> {
    return openProvidersPage(opened().frame);
  }

  // The page of the providers in `default` alone, where every access lets the identity read the Clusters and the Machines,
  // with no notice of them and every count drawn, so that no load of a refused namespace runs on; then the page of the
  // Clusters, settled the same way.
  async function leaveProviders(page: Locator) {
    await selectNamespaces(opened().frame, ["default"]);
    await until(
      "the page of the providers in default to count its Clusters, with no notice of the Clusters or of the Machines",
      async () =>
        (await machineNotices(page)).length === 0 &&
        (await page.getByTestId("capi-provider-clusters-pending").count()) === 0,
    );
    await settle(await openPage());
  }

  // One column of every row of the page of the providers, by the label of its provider.
  async function providersColumn(
    page: Locator,
    column: "clusters" | "controller" | "namespace" | "recordedBy" | "version",
  ): Promise<Record<string, string>> {
    return Object.fromEntries((await providerRows(page)).map((row) => [row.name, row[column]]));
  }

  // The same words in a column for every provider of the definitions.
  function forEveryProvider(words: string): Record<string, string> {
    return Object.fromEntries(DEFINITIONS_PROVIDERS.map((label) => [label, words]));
  }

  // The notices of the page of the providers, in words.
  async function saidOfProviders(page: Locator): Promise<string> {
    return (await providersNotices(page)).join("\n");
  }

  // The tooltip of a cell of the page of the providers, in words, once the notices over the table leave it room: its head
  // and two rows at least, since a table with no height shows none of what its cells say.
  async function whyOfProvider(page: Locator, label: string, column: string): Promise<string> {
    const { session, frame } = opened();
    const room = await page.getByTestId(PROVIDERS_LIST).evaluate((list) => ({
      list: list.getBoundingClientRect().height,
      least: [list.querySelector(".TableHead"), ...[...list.querySelectorAll(".TableRow")].slice(0, 2)]
        .map((part) => part?.getBoundingClientRect().height ?? 0)
        .reduce((sum, height) => sum + height, 0),
    }));

    expect(room.list, "the height of the table of the providers under its notices").toBeGreaterThanOrEqual(room.least);
    return (await tooltipLines(frame, session.window, providerCell(page, label, column))).join(" ");
  }

  // The notice of a kind that the page counts, refused in some namespaces and in no other: its title, the message of each
  // answer, the permission and what is not counted (SPEC-0016, P11).
  async function expectServedNotice(page: Locator, kind: Kind, singular: string, namespaces: readonly string[]) {
    const words = await noticeWords(page, `capi-notice-kind-${singular}`);

    expect(words).toContain(`The ${singular}s could not all be read`);
    for (const namespace of namespaces) expect(words).toContain(refusalMessage(listPath(kind, namespace)));
    for (const namespace of [HEALTHY, PAUSED].filter((each) => !namespaces.includes(each))) {
      expect(words).not.toContain(`in the namespace "${namespace}"`);
    }
    expect(words).toContain(
      `Reading them takes ${servedReading(kind.plural)}, in those namespaces or over the whole cluster.`,
    );
    expect(words).toContain(SERVED_NOTES[singular]);
  }

  it(
    "case 44: the Clusters refused in both namespaces, then in that of paused alone, the page of the providers counts the Clusters of no provider, N/A with the permission in every row and in the notice, never a number that a refusal cut, and counts them with the namespace of healthy alone (SPEC-0006, P10; SPEC-0016, P11, P12)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const both = plantedForProviders(CLUSTERS_IN_BOTH);
      const inPaused = plantedForProviders(CLUSTERS_IN_PAUSED);
      const stop = expectRefusals(
        [both, inPaused].flatMap((access) => refusedLists(access, [HEALTHY, PAUSED], PROVIDERS_PAGE_KINDS)),
        { page: PROVIDERS_ADDRESS },
      );
      // Every row N/A, never 0 nor the Clusters of the one namespace that was read, since the page holds a kind back in
      // each namespace of a load that failed in one of them (SPEC-0004, P25), with why; and no provider Not recorded, as
      // the inventory was not read either.
      const expectNotCounted = async (page: Locator) => {
        await expect.poll(() => providersColumn(page, "clusters"), viewTimeout).toEqual(forEveryProvider("N/A"));
        expect(await whyOfProvider(page, INVENTORY_ROW.label, "clusters")).toBe(
          `The Clusters could not all be read in the namespaces selected: reading them takes ${servedReading("clusters")}.`,
        );
        expect(notRecordedProblems(await providerRows(page))).toEqual([]);
      };

      try {
        // The access that case 1 leaves, in the frame that it loaded again for it, which read no Cluster of either.
        await grant(both);

        const page = await openProviders();

        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await expectServedNotice(page, CLUSTERS, "Cluster", [HEALTHY, PAUSED]);
        await expectNotCounted(page);
        await shot("providers-clusters-refused");
        await leaveProviders(page);

        // Refused in the namespace of paused alone: no number still, since that of healthy would not be the whole one.
        await grant(inPaused);

        const partial = await openProviders();

        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await expectServedNotice(partial, CLUSTERS, "Cluster", [PAUSED]);
        await expectNotCounted(partial);

        // The namespace of healthy alone: its Clusters counted for each provider, as its files name them, and no notice.
        await selectNamespaces(frame, [HEALTHY]);
        await expect
          .poll(() => providersColumn(partial, "clusters"), viewTimeout)
          .toEqual(clustersCounted(["healthy"]));
        await expect.poll(() => machineNotices(partial), viewTimeout).toEqual([]);
        await leaveProviders(partial);
        expectRefusalsSeen([listPath(CLUSTERS, HEALTHY), listPath(CLUSTERS, PAUSED)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 2: the Machines refused in the namespace of paused, then in both, leave the Clusters listed with activities Unknown, never Idle (P25)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const refusals = (kinds: readonly Kind[]) => [
        ...refusedLists(MACHINES_IN_PAUSED, [HEALTHY, PAUSED], kinds),
        ...refusedLists(MACHINES_IN_BOTH, [HEALTHY, PAUSED], kinds),
      ];
      const stopPage = expectRefusals(refusals(CLUSTERS_PAGE_KINDS));
      const stopOverview = expectRefusals(refusals(OVERVIEW_KINDS), { page: OVERVIEW_PAGE });
      const stop = () => {
        stopPage();
        stopOverview();
      };

      try {
        for (const step of [MACHINES_IN_PAUSED, MACHINES_IN_BOTH]) {
          // Each step refuses the Machines in a namespace that the frame read before: a frame loaded again.
          const page = await startStep(step, { reload: true });

          await selectNamespaces(frame, [HEALTHY, PAUSED]);

          // The Clusters of both namespaces, and over them a notice that names the Machines, with the message of each
          // answer, the permission, and what reads Unknown because of them.
          const notice = page.getByTestId("capi-notice-kind-Machine");
          const refused = step === MACHINES_IN_PAUSED ? [PAUSED] : [HEALTHY, PAUSED];

          await notice.waitFor(viewTimeout);
          await expect.poll(() => listedNames(page), viewTimeout).toEqual([HEALTHY_CLUSTER, PAUSED_CLUSTER].sort());
          expect(await beforeTheTable(notice)).toBe(true);
          expect(await notice.textContent()).toContain("The Machines could not all be read");
          for (const namespace of refused) {
            expect(await notice.textContent()).toContain(refusalMessage(listPath(MACHINES, namespace)));
          }
          expect(await notice.textContent()).toContain(MACHINES_PERMISSION);
          expect(await notice.textContent()).toContain(MACHINES_NOTE);

          // The activities of both Clusters read Unknown, given no Machines, and never Idle: the Cluster of paused keeps
          // its pause, which reads no Machine (SPEC-0003, "The closed sets").
          await expect.poll(() => activitiesOf(page, HEALTHY_CLUSTER), viewTimeout).toEqual(["Unknown"]);
          await expect.poll(() => activitiesOf(page, PAUSED_CLUSTER), viewTimeout).toEqual(["Paused", "Unknown"]);

          // The overview (SPEC-0006, case 2): the panel of the Machines "Not counted", with the message of the refusal
          // of paused, then of both, and the permission, never a zero (P4): refused in paused alone, the page holds the
          // Machines back in both namespaces of the load, which the host makes together, as in case 1.
          const overview = await openOverview();

          await expect
            .poll(() => panelState(overview, "Machine"), viewTimeout)
            .toMatch(/^Not counted: .+ Reading them takes list and watch on machines of cluster\.x-k8s\.io\.$/);
          // The message of the first refusal of the load, of one of the namespaces refused.
          const said = await panelState(overview, "Machine");

          expect(
            refused.some((namespace) => said.includes(refusalMessage(listPath(MACHINES, namespace)))),
            said,
          ).toBe(true);
          expect(await overview.getByTestId("capi-overview-panel-Machine-title").count()).toBe(0);
          if (step === MACHINES_IN_BOTH) await shot("overview-not-counted");
          await openPage();

          // The details of the Cluster of healthy say that the Machines could not be read, why, and the permission.
          await page
            .locator(".TableRow")
            .filter({ has: frame.getByTestId("capi-cluster-name").getByText(HEALTHY_CLUSTER, { exact: true }) })
            .getByTestId("capi-cluster-name")
            .locator("button")
            .click();

          const failure = frame.getByTestId("capi-cluster-details").getByTestId("capi-details-read-failure");

          await failure.first().waitFor(viewTimeout);
          expect(await failure.first().textContent()).toContain("The Machines could not be read");
          expect(await failure.first().textContent()).toContain(
            "Reading them takes get, list and watch on machines of cluster.x-k8s.io.",
          );
          // The click on the name gave the frame the keyboard, so Escape reaches its drawer.
          await frame.page().keyboard.press("Escape");
          await frame.getByTestId("capi-cluster-details").waitFor({ state: "detached", ...viewTimeout });
          // The loads of the refused namespaces end before the next step, or before the refusals stop being expected.
          await settle(page);
        }
        expectRefusalsSeen([listPath(MACHINES, PAUSED), listPath(MACHINES, HEALTHY)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 45: the Machines refused in both namespaces, the page of the providers counts the Clusters of the bootstrap provider alone as N/A, with the permission, and those of every other provider as with the grant (SPEC-0006, P10; SPEC-0016, P11, P12)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForProviders(MACHINES_IN_BOTH);
      const stop = expectRefusals(refusedLists(access, [HEALTHY, PAUSED], PROVIDERS_PAGE_KINDS), {
        page: PROVIDERS_ADDRESS,
      });

      try {
        // The access that case 2 leaves, in the frame that it loaded again for it.
        await grant(access);

        const page = await openProviders();

        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await expectServedNotice(page, MACHINES, "Machine", [HEALTHY, PAUSED]);
        await expect
          .poll(() => providersColumn(page, "clusters"), viewTimeout)
          .toEqual(clustersCounted(["healthy", "paused"], BOOTSTRAP_PROVIDERS));
        for (const label of BOOTSTRAP_PROVIDERS) {
          expect(await whyOfProvider(page, label, "clusters")).toBe(
            `The Machines could not all be read in the namespaces selected: reading them takes ${servedReading("machines")}.`,
          );
        }
        expect(notRecordedProblems(await providerRows(page))).toEqual([]);
        await shot("providers-machines-refused");
        await leaveProviders(page);
        expectRefusalsSeen([listPath(MACHINES, HEALTHY), listPath(MACHINES, PAUSED)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 4: a list read over the whole cluster, which the host does not follow, says so, and a list of one namespace follows a label; the namespaces of every state chosen one by one leave no watch with no answer, and the notice names the kinds past the budget, which it reads once (P19, P34)",
    async () => {
      const { session, frame } = opened();
      const key = "freelens-capi-restricted";
      const value = `session-${Date.now()}`;
      // Every kind over the whole cluster refuses nothing, so the frame needs no load of its own.
      const page = await startStep(OVER_THE_CLUSTER, { reload: false });

      // Every namespace selected: the Clusters of the fixtures, and above them the notice that the list was read once,
      // at its time, over the whole cluster, and is not followed: the identity may not watch every resource of the core
      // group over the whole cluster, `isGlobalWatchEnabled()` false.
      await selectNamespaces(frame, []);

      const notice = page.getByTestId("capi-notice-list-not-followed");

      await notice.waitFor(viewTimeout);
      await expect.poll(() => listedNames(page), viewTimeout).toEqual(FIXTURE_CLUSTERS);
      expect(await beforeTheTable(notice)).toBe(true);
      expect(await notice.textContent()).toMatch(
        /This list was read once, at .+, over the whole cluster, and is not followed/,
      );
      for (const line of NOT_FOLLOWED_LINES) expect(await notice.textContent()).toMatch(line);

      // The namespace of healthy alone, read and watched in that namespace: no notice. The search of a label that no
      // Cluster has shows no row, and the label that kubectl then sets reaches it with no reload: the row comes back
      // only through the watch.
      await selectNamespaces(frame, [HEALTHY]);
      await expect.poll(() => notice.count(), viewTimeout).toBe(0);
      await expect.poll(() => listedNames(page), viewTimeout).toEqual([HEALTHY_CLUSTER]);

      const search = page.locator('input[placeholder^="Search"]');

      await writeSearch(search, `${key}=${value}`);
      await expect.poll(() => listedNames(page), viewTimeout).toEqual([]);
      labelled = key;
      try {
        patchLabel(key, value);
        await expect.poll(() => listedNames(page), viewTimeout).toEqual([HEALTHY_CLUSTER]);
      } finally {
        patchLabel(key, null);
        labelled = undefined;
      }
      await writeSearch(search, "");

      // The namespaces of every state chosen one by one: this identity reads them namespace by namespace, and a watch
      // for each kind in each of them is past the budget of the page. The kinds are watched in every namespace while the
      // budget lasts, in the order of the page, the Clusters first; the others are read once, and the notice names
      // each of them and none of those watched, with why and with how many namespaces have every kind followed.
      const every = statesOf(["all"]);
      const recorder = recordRequests(session.window);

      try {
        const namespaces = every.map((state) => state.namespace).sort();
        const followed = CLUSTERS_PAGE_KINDS.slice(0, Math.floor(WATCH_BUDGET / namespaces.length));
        const kindsNotice = page.getByTestId("capi-notice-kinds-not-followed");

        expect(await watchesAfterChoosing(recorder, namespaces)).toEqual(
          Object.fromEntries(
            CLUSTERS_PAGE_KINDS.map((kind) => [kind.plural, followed.includes(kind) ? namespaces : []]),
          ),
        );
        await kindsNotice.waitFor(viewTimeout);

        const text = (await kindsNotice.textContent()) ?? "";
        const named = /The (.+?) were read once, at .+?, and are not followed/.exec(text)?.[1] ?? "";

        expect(named.split(/, the | and the /).sort(), text).toEqual(
          CLUSTERS_PAGE_KINDS.filter((kind) => !followed.includes(kind))
            .map((kind) => PAGE_NOUNS[kind.plural])
            .sort(),
        );
        for (const line of kindsNotFollowedLines(CLUSTERS_PAGE_KINDS.length, namespaces.length)) {
          expect(text).toContain(line);
        }
        expect(await beforeTheTable(kindsNotice)).toBe(true);
        expect(await notice.count()).toBe(0);
        await expect.poll(() => listedNames(page), viewTimeout).toEqual(FIXTURE_CLUSTERS);

        // As many of them as the budget holds for the kinds of the page, the last of the list, whose Clusters name every
        // kind of control plane of the fixtures: every kind watched in each of them, as with one, and no notice.
        const fewer = every.slice(-Math.floor(WATCH_BUDGET / CLUSTERS_PAGE_KINDS.length));
        const fewerNamespaces = fewer.map((state) => state.namespace).sort();

        expect(await watchesAfterChoosing(recorder, fewerNamespaces)).toEqual(
          Object.fromEntries(CLUSTERS_PAGE_KINDS.map((kind) => [kind.plural, fewerNamespaces])),
        );
        await expect.poll(() => kindsNotice.count(), viewTimeout).toBe(0);
        expect(await notice.count()).toBe(0);
        await expect
          .poll(() => listedNames(page), viewTimeout)
          .toEqual(fewer.map((state) => clusterOf(state.name)).sort());
      } finally {
        recorder.stop();
      }
      await settle(page);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "case 5: the Clusters refused in the namespace of healthy, the tree of its Cluster says in its place that the user may not list them, with the message of the answer and the permission (SPEC-0005, P19)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const stop = expectRefusals(refusedLists(CLUSTERS_IN_HEALTHY, [HEALTHY]), { page: TREE_PAGE });

      try {
        // The Clusters of healthy were read before: a frame loaded again.
        await startStep(CLUSTERS_IN_HEALTHY, { reload: true });
        await navigateCluster(frame, TREE_PAGE);
        await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);
        await navigateCluster(frame, treeAddress(HEALTHY, HEALTHY_CLUSTER));

        const restricted = frame.getByTestId("capi-tree-restricted");

        await restricted.waitFor(viewTimeout);

        const text = (await restricted.textContent()) ?? "";

        expect(text).toContain(`You may not list the Clusters of the namespace ${HEALTHY}.`);
        expect(text).toContain(refusalMessage(listPath(CLUSTERS, HEALTHY)));
        expect(text).toContain(
          "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace.",
        );
        expect(await frame.getByTestId("capi-tree").count()).toBe(0);
        await shot("tree-restricted");
        await leaveTree();
        expectRefusalsSeen([listPath(CLUSTERS, HEALTHY)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 6: the KubeadmConfigs refused in the namespace of healthy, the tree with the notice of Partial, their nodes not read under their Machines, the node of their kind with no row under it, and the Machines with their own health (SPEC-0005, P12, P19)",
    async () => {
      const { session } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const stop = expectRefusals(refusedLists(KUBEADMCONFIGS_IN_HEALTHY, [HEALTHY]), { page: TREE_PAGE });

      try {
        // The tree of case 5 read the KubeadmConfigs of healthy: a frame loaded again.
        await startStep(KUBEADMCONFIGS_IN_HEALTHY, { reload: true });

        const { rows } = await treeOfHealthy(RESTRICTED_TREES["kubeadmconfigs-refused"]);

        await expectNotice("KubeadmConfig", "KubeadmConfigs", "kubeadmconfigs", [
          "Until they can be read, their nodes in the tree read as not read.",
        ]);
        for (const row of rows.filter((each) => outlineTextOf(each).startsWith("KubeadmConfig "))) {
          expect(row.activityWords, row.id).toBe("Not read");
          expect(row.status, row.id).toBe(KIND_NOT_READ);
        }
        // The node of the kind says the reason alone, since a KubeadmConfig names no kind of a provider.
        expect(rowWith(rows, "KubeadmConfigs [not read]").status).toBe(KIND_NOT_READ);
        for (const row of rows.filter((each) => outlineTextOf(each).startsWith("Machine "))) {
          expect(row.health?.word, row.id).toBe("Healthy");
        }
        await shot("tree-partial");
        await leaveTree();
        expectRefusalsSeen([listPath(kindOf("kubeadmconfigs"), HEALTHY)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 56: the KubeadmConfigs refused as case 6 leaves them, the details of the node of the KubeadmConfig of a worker say that it is not read, with the message of the answer, and show neither its bootstrap data nor its configuration, and those of the KubeadmConfigTemplate, which the identity may read, the summary of its configuration with Content not shown (SPEC-0014, P10, P11; SPEC-0005, P12)",
    async () => {
      const { session, frame } = opened();
      const stop = expectRefusals(refusedLists(KUBEADMCONFIGS_IN_HEALTHY, [HEALTHY]), { page: TREE_PAGE });
      const { config, template } = workerBootstrapOf(HEALTHY_FILES);
      const details = detailsOf(frame);

      try {
        if (process.env.TEST_PLANT_BOOTSTRAP_GRANTED) await grant(grantedWhole(KUBEADMCONFIGS_IN_HEALTHY));

        // The node of the KubeadmConfig, which its Machine names: not read, with why, and nothing of its object.
        await openTree(frame, HEALTHY, HEALTHY_CLUSTER, {
          details: bootstrapNodeOf({ kind: "KubeadmConfig", name: config }),
        });
        await until(
          `the details of the KubeadmConfig ${config}`,
          async () => (await titleOf(details)) === `KubeadmConfig: ${config}`,
        );

        const unread = details.getByTestId("capi-node-unread");

        await unread.waitFor(viewTimeout);

        const words = (await unread.textContent()) ?? "";

        expect(words).toContain(KIND_NOT_READ);
        expect(words).toContain(refusalMessage(listPath(kindOf("kubeadmconfigs"), HEALTHY)));
        for (const section of ["bootstrap-data", "kubeadm-configuration"]) {
          expect(await details.getByTestId(`capi-node-section-${section}`).count(), section).toBe(0);
        }

        // The node of the template, whose kind the identity may read.
        await openTree(frame, HEALTHY, HEALTHY_CLUSTER, { details: bootstrapNodeOf(template) });

        const what = `the details of the KubeadmConfigTemplate ${template.name}`;

        await until(what, async () => (await titleOf(details)) === `KubeadmConfigTemplate: ${template.name}`);

        const read = await readBootstrapNode(details, what);

        expect(bootstrapNodeProblems(read, template)).toEqual([]);
        expect(read.configuration.at(-1)).toBe("Content: not shown");
        await leaveTree();
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 7: the Machines refused in the namespace of healthy, the node of their kind holding the Machines that own the KubeadmConfigs, no DevMachine, and the activities of what counts Machines Unknown, never Idle (SPEC-0005, P7, P12)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const stop = expectRefusals(refusedLists(MACHINES_IN_HEALTHY, [HEALTHY]), { page: TREE_PAGE });
      const kindWords = `${KIND_NOT_READ} The objects that only the Machines name are not read either, since the tree learns their kinds from them.`;

      try {
        await startStep(MACHINES_IN_HEALTHY, { reload: true });

        const { tree, rows } = await treeOfHealthy(RESTRICTED_TREES["machines-refused"]);

        await expectNotice("Machine", "Machines", "machines", [
          "Until they can be read, their nodes in the tree read as not read, and so do the objects that only they name, since the tree learns their kinds from them.",
        ]);

        // The node of the kind: Not read, its reason and the words of the objects that only the Machines name, whole
        // in the tooltip of its cell Status.
        const kind = rowWith(rows, "Machines [not read]");

        expect(kind.activityWords).toBe("Not read");
        expect(kind.status).toBe(kindWords);
        expect(
          (await tooltipLines(frame, session.window, rowOf(tree, kind.id).getByTestId("capi-tree-status")))[0],
        ).toBe(kindWords);
        for (const row of rows.filter((each) => each.id.startsWith("cluster.x-k8s.io/Machine/"))) {
          expect(row.activityWords, row.id).toBe("Not read");
          expect(row.status, row.id).toBe(KIND_NOT_READ);
        }

        // A KubeadmConfig under its Machine says that its owner is of a kind not read.
        const config = rowWith(rows, "KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx");

        expect(
          (await tooltipLines(frame, session.window, rowOf(tree, config.id).getByTestId("capi-tree-name"))).join(" "),
        ).toContain(`Its owner Machine freelens-capi-healthy-d2lgq-zqlcx is of a kind not read. ${KIND_NOT_READ}`);

        // What counts Machines reads its activities Unknown, with the note of the model, never Idle.
        for (const text of [
          "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
          "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
          "KubeadmControlPlane freelens-capi-healthy-d2lgq",
        ]) {
          expect(
            rowWith(rows, text).activities.map((mark) => mark.word),
            text,
          ).toEqual(["Unknown"]);
        }

        const deployment = rowWith(rows, "MachineDeployment freelens-capi-healthy-md-0-m9x7h");

        await rowOf(tree, deployment.id).getByTestId("capi-tree-name-button").click();
        await detailsOf(frame).getByTestId("capi-details-notes").waitFor(viewTimeout);
        expect(await detailsOf(frame).getByTestId("capi-details-notes").textContent()).toContain(
          "Not read, so not given to the status model: its Machines.",
        );
        await leaveTree();
        expectRefusalsSeen([listPath(MACHINES, HEALTHY)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  restrictedDeletionCase(
    "case 66: an identity that reads neither the Machines of a Cluster nor the Nodes, and may not delete it: the confirmation says the three, the button stays off with the name typed, the host notifies nothing, and nothing is deleted (SPEC-0026, scenario 5; P4, P5, P10; SPEC-0018, G6)",
    {
      cluster,
      opened,
      withoutMachines: async (run) => {
        const { session, frame } = opened();
        const leftOutBefore = session.refusalsLeftOut().length;
        const refused = [...refusedLists(MACHINES_IN_HEALTHY, [HEALTHY], CLUSTERS_PAGE_KINDS), NODES_PATH];
        const stop = expectRefusals(refused);

        try {
          await startStep(MACHINES_IN_HEALTHY, { reload: true });
          await selectNamespaces(frame, [HEALTHY]);
          await run();
          await settle(await openPage());
          expectRefusalsSeen(refused, leftOutBefore);
          expect(await session.newErrors()).toEqual([]);
        } finally {
          stop();
        }
      },
    },
  );

  it(
    "case 8: the ClusterResourceSetBindings refused in the namespace of healthy, the node of their kind, the resource of the ClusterResourceSet not read, never in no binding, and the ClusterResourceSet resting on ResourcesApplied alone (SPEC-0005, P10, P12)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const stop = expectRefusals(refusedLists(BINDINGS_IN_HEALTHY, [HEALTHY]), { page: TREE_PAGE });

      try {
        await startStep(BINDINGS_IN_HEALTHY, { reload: true });

        const { tree, rows } = await treeOfHealthy(RESTRICTED_TREES["bindings-refused"]);

        await expectNotice("ClusterResourceSetBinding", "ClusterResourceSetBindings", "clusterresourcesetbindings", [
          "Until they can be read, their nodes in the tree read as not read, and so do the resources of the ClusterResourceSets of the Cluster.",
          "Until then, the ClusterResourceSets of the tree rest on ResourcesApplied alone, which the status model notes.",
        ]);
        expect(rowWith(rows, "ClusterResourceSetBindings [not read]").status).toBe(KIND_NOT_READ);

        const entry = rowWith(rows, "ConfigMap cni-kindnet [not read]");

        expect(entry.activityWords).toBe("Not read");
        expect(entry.status).toBe(KIND_NOT_READ);

        const set = rowWith(rows, "ClusterResourceSet cni-kindnet");

        await rowOf(tree, set.id).getByTestId("capi-tree-name-button").click();

        const details = detailsOf(frame);

        await details.getByTestId("capi-details-notes").waitFor(viewTimeout);
        expect(await details.getByTestId("capi-details-summary").textContent()).toContain("ResourcesApplied: True");
        expect(await details.getByTestId("capi-details-notes").textContent()).toContain(
          "Not read, so not given to the status model: its ClusterResourceSetBindings.",
        );
        await leaveTree();
        expectRefusalsSeen([listPath(kindOf("clusterresourcesetbindings"), HEALTHY)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  // The cases of the page of the Machines (SPEC-0008, "Tests", "In Freelens, on the definitions and the fixtures", the
  // restricted identity), with the accesses of `MACHINES_ACCESSES`: each leaves out the refusals of the lists and of the
  // definitions that that page reads alone, on that page alone, and ends with the page in `default`, so that no read of
  // the case runs into the next one. With TEST_PLANT_MACHINES_GRANTED each takes its access with nothing refused
  // (`grantedWhole`), so that its first check fails with its words.
  function planted(access: Access): Access {
    return process.env.TEST_PLANT_MACHINES_GRANTED ? grantedWhole(access) : access;
  }

  // The names of the Machines that the list of the page shows, sorted.
  async function machineNames(page: Locator): Promise<string[]> {
    return (await page.getByTestId("capi-machine-name").allTextContents()).map((name) => name.trim()).sort();
  }

  // The notices over the list of the page of the Machines and in the place of its rows, each by its test id and its
  // words.
  async function machineNotices(page: Locator): Promise<{ id: string; text: string }[]> {
    return page
      .locator('[data-testid^="capi-notice-"]')
      .evaluateAll((notices) =>
        notices.map((notice) => ({ id: notice.getAttribute("data-testid") ?? "", text: notice.textContent ?? "" })),
      );
  }

  // The page of the Machines in `default` alone, which holds no Machine, with the words of the Empty state and no
  // notice: the state at the end of a case of the page, before the frame leaves it, so that no load of a refused
  // namespace runs on into a page that does not expect its refusal.
  async function settleMachines(page: Locator) {
    await selectNamespaces(opened().frame, ["default"]);
    await until(
      "the page of the Machines in default to say that it holds no Machine, with no notice",
      async () =>
        (await page.getByTestId("capi-machines-empty").count()) === 1 && (await machineNotices(page)).length === 0,
    );
  }

  // The details of a Machine of healthy over the page of the Machines, opened by their address, once no section shows a
  // spinner.
  async function machineDetailsOfHealthy(name: string): Promise<Locator> {
    const { frame } = opened();

    await openMachinesPage(frame, { details: `${HEALTHY}/${name}` });

    const view = await machineDetailsOf(frame, name);

    await until(
      `the details of the Machine ${name} to show no spinner`,
      async () => (await view.locator(".Spinner").count()) === 0,
    );
    return view;
  }

  // Closes the details of a Machine by the close icon of their drawer, as `closeDetails` closes those of a Cluster.
  async function closeMachineDetails() {
    const drawer = machineDrawer(opened().frame);

    await drawer.getByTestId("capi-machine-details-close").click();
    await drawer.waitFor({ state: "detached", ...viewTimeout });
  }

  it(
    "case 16: the Machines refused in the namespace of healthy, the page of the Machines says it once, over the Machines of paused and in the place of the rows with healthy alone, with the message of the answer and the permission (SPEC-0008, The states that are not the happy one)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = planted(MACHINES_ACCESSES.machinesRefused);
      const stop = expectRefusals(refusedLists(access, [HEALTHY, PAUSED], MACHINES_PAGE_KINDS), {
        page: MACHINES_ADDRESS,
      });

      try {
        // The Machines of healthy were read before: a frame loaded again.
        await startStep(access, { reload: true });

        const page = await openMachinesPage(frame);

        // Refused in the namespace of healthy alone, with paused selected beside it: the Machines of paused, and over
        // them the notice of Partial, once, with the message of the answer and the permission.
        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await until(
          "the notice of Partial over the list of the Machines",
          async () => (await page.getByTestId("capi-notice-list-partial").count()) === 1,
        );
        await expect.poll(() => machineNames(page), viewTimeout).toEqual(PAUSED_MACHINES);

        const partial = (await page.getByTestId("capi-notice-list-partial").textContent()) ?? "";

        expect(partial).toContain("The Machines could not all be read");
        expect(partial).toContain(refusalMessage(listPath(MACHINES, HEALTHY)));
        expect(partial).toContain(MACHINES_LIST_PERMISSION);
        // Said once: no other notice names the Machines or their permission.
        expect(
          (await machineNotices(page))
            .filter((notice) => notice.text.includes("machines of cluster.x-k8s.io"))
            .map((notice) => notice.id),
        ).toEqual(["capi-notice-list-partial"]);
        await shot("machines-partial");

        // The namespace of healthy alone: Restricted in the place of the rows, with the message of the answer, the
        // permission, and "not counted" in the header.
        await selectNamespaces(frame, [HEALTHY]);
        await until(
          "the notice of Restricted in the place of the rows of the Machines",
          async () => (await page.getByTestId("capi-notice-list-restricted").count()) === 1,
        );

        const restricted = (await page.getByTestId("capi-notice-list-restricted").textContent()) ?? "";

        expect(restricted).toContain("You may not list the Machines of the namespaces that the filter selects");
        expect(restricted).toContain(refusalMessage(listPath(MACHINES, HEALTHY)));
        expect(restricted).toContain(MACHINES_LIST_PERMISSION);
        expect(restricted).toContain("Select in the namespace filter the namespaces whose Machines you may read.");
        await page.locator(".header").getByTestId("capi-machines-not-counted").waitFor(viewTimeout);
        expect(await machineNames(page)).toEqual([]);
        expect(
          (await machineNotices(page))
            .filter((notice) => notice.text.includes("machines of cluster.x-k8s.io"))
            .map((notice) => notice.id),
        ).toEqual(["capi-notice-list-restricted"]);
        await shot("machines-restricted");

        // The loads of the refused namespace end before the refusals stop being expected.
        await settleMachines(page);
        expectRefusalsSeen([listPath(MACHINES, HEALTHY)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 17: the owners of a Machine and the MachineHealthChecks refused in the namespace of healthy, then its Clusters too: each row with its Role and its Condition as the model gives a Machine, which takes no owner, also under the filter of P2, the filter by owner with the Machines of its MachineSet and, for its MachineDeployment, the words of the MachineSets held back, the Cluster as text once the Clusters are refused, and the sections Place and Status of the details saying what they could not read (SPEC-0008, The states that are not the happy one; Notes and deviations)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const owners = planted(MACHINES_ACCESSES.ownersRefused);
      const clusters = planted(MACHINES_ACCESSES.ownersAndClustersRefused);
      const stop = expectRefusals(
        [
          ...new Set([
            ...refusedLists(owners, [HEALTHY], MACHINES_PAGE_KINDS),
            ...refusedLists(clusters, [HEALTHY], MACHINES_PAGE_KINDS),
          ]),
        ],
        { page: MACHINES_ADDRESS },
      );
      const expected = EXPECTED_MACHINES.healthy ?? [];
      const worker = expected.find((machine) => machine.role === "Worker")?.name ?? "";
      const controlPlane = expected.find((machine) => machine.role === "Control plane")?.name ?? "";
      // What differs, in every row, from what the case expects of it, by the Cluster as a link or as text.
      const rowProblems = async (page: Locator, clusterIsLink: boolean): Promise<string[]> => {
        const rows = await machineRows(page);

        return [
          ...(rows.length === expected.length
            ? []
            : [`${rows.length} rows, expected ${expected.length}: ${rows.map((row) => row.name).join(", ")}`]),
          ...expected.flatMap((machine) => {
            const row = rows.find((each) => each.name === machine.name);

            if (row === undefined) return [`${machine.name}: no row`];
            return [
              ...(row.cluster === HEALTHY_CLUSTER && row.clusterIsLink === clusterIsLink
                ? []
                : [
                    `${machine.name}: the Cluster ${JSON.stringify(row.cluster)} ${row.clusterIsLink ? "a link" : "text"}, expected ${HEALTHY_CLUSTER} ${clusterIsLink ? "a link" : "text"}`,
                  ]),
              ...(row.role === machine.role ? [] : [`${machine.name}: the Role ${row.role}, expected ${machine.role}`]),
              ...(row.health === machine.condition
                ? []
                : [`${machine.name}: the Condition ${row.health}, expected ${machine.condition}`]),
            ];
          }),
        ];
      };

      try {
        // The owners and the health checks of healthy were read before: a frame loaded again.
        await startStep(owners, { reload: true });

        let page = await openMachinesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        // Over the list, the notice of each kind refused, with the message of its answer and its permission: the owners
        // and the MachineHealthChecks, and the KubeadmControlPlanes, which the page reads as the control plane that the
        // Cluster of healthy names.
        for (const [kind, plural, group] of [
          ["MachineSet", "machinesets", "cluster.x-k8s.io"],
          ["MachineDeployment", "machinedeployments", "cluster.x-k8s.io"],
          ["MachinePool", "machinepools", "cluster.x-k8s.io"],
          ["KubeadmControlPlane", "kubeadmcontrolplanes", "controlplane.cluster.x-k8s.io"],
          ["MachineHealthCheck", "machinehealthchecks", "cluster.x-k8s.io"],
        ] as const) {
          const notice = page.getByTestId(`capi-notice-kind-${kind}`);

          await until(`the notice of the ${kind} objects refused over the list of the Machines`, async () => {
            return (await notice.count()) === 1;
          });

          const text = (await notice.textContent()) ?? "";

          expect(text, kind).toContain("could not all be read");
          expect(text, kind).toContain(refusalMessage(listPath(kindOf(plural), HEALTHY)));
          expect(text, kind).toContain(`get, list and watch on ${plural} of ${group}`);
        }

        // Each row with its Cluster, a link, its Role and its Condition: the model of a Machine takes no owner, and
        // takes the threshold of the health checks for a Machine that is not available alone, so the Machines of healthy
        // keep the Condition that they have with every kind read, where the body of SPEC-0008 says Unknown with the
        // note (SPEC-0008, "Notes and deviations"; the unit case of `test/restricted-access.test.ts` on the model with
        // those kinds not read is the proof of what this case expects).
        await expect.poll(() => rowProblems(page, true), viewTimeout).toEqual([]);

        // The filter of P2 under the refusal (SPEC-0008, "Changes to the approved specs", SPEC-0007: the restricted
        // session walks it): the page with its parameter `cluster` naming the Cluster of healthy shows the chip of the
        // filter, the same rows, and the notice of the MachineSets refused still over the list.
        // TEST_PLANT_MACHINES_WALK: the page with no parameter, which shows no chip.
        const filter = `${HEALTHY}/${HEALTHY_CLUSTER}`;

        page = await openMachinesPage(frame, process.env.TEST_PLANT_MACHINES_WALK ? {} : { cluster: filter });

        await expectChip(
          "capi-machines-cluster-chip",
          `Cluster ${HEALTHY_CLUSTER}`,
          `The page of the Machines, opened with the filter by the Cluster ${filter} and the owners refused,`,
        );
        await until(
          "the notice of the MachineSets refused over the list of the Machines filtered by the Cluster",
          async () => (await page.getByTestId("capi-notice-kind-MachineSet").count()) === 1,
        );
        await expect.poll(() => rowProblems(page, true), viewTimeout).toEqual([]);
        await shot("machines-filter-owners-refused");

        // The filter by owner under the same refusal (SPEC-0009, P10, "Changes to the approved specs", SPEC-0007): under
        // the MachineDeployment of healthy no row, since the MachineSets, which tell its Machines, are held back, and
        // the words that say so; under its MachineSet the Machines whose owner references name it.
        // TEST_PLANT_MACHINE_DEPLOYMENTS_WALK: the page with no parameter, which shows no chip.
        for (const [kind, name] of [
          ["MachineDeployment", HEALTHY_DEPLOYMENT.name],
          ["MachineSet", HEALTHY_MACHINE_SET.name],
        ] as const) {
          const owner = `cluster.x-k8s.io/${kind}/${HEALTHY}/${name}`;

          page = await openMachinesPage(frame, process.env.TEST_PLANT_MACHINE_DEPLOYMENTS_WALK ? {} : { owner });
          await expectChip(
            "capi-machines-owner-chip",
            `${kind} ${name}`,
            `The page of the Machines, opened with the filter by the owner ${owner} and the owners refused,`,
          );
          if (kind === "MachineDeployment") {
            const held = page.getByTestId("capi-machines-owner-sets-held");

            await held.waitFor(viewTimeout);
            expect((await held.textContent())?.replace(/\s+/g, " ").trim()).toBe(
              `The MachineSets of the namespace ${HEALTHY}, which tell the Machines of the ${kind} ${name}, could not be read, and are held back until a load of them ends well.`,
            );
            expect(await machineNames(page)).toEqual([]);
          } else {
            await expect
              .poll(async () => machineNames(page), viewTimeout)
              .toEqual(machinesOfOwner(HEALTHY_FILES, kind, name));
          }
        }
        await shot("machines-owner-owners-refused");

        // The details of a worker: the section Place says its MachineSet not read, with the message of the answer and
        // the permission.
        let view = await machineDetailsOfHealthy(worker);
        let place = view.getByTestId("capi-machine-section-place");

        expect((await place.getByTestId("capi-machine-place-owner-unread").textContent())?.trim()).toMatch(
          /^Not read\. /,
        );
        expect(await place.textContent()).toContain(refusalMessage(listPath(kindOf("machinesets"), HEALTHY)));
        expect(await place.textContent()).toContain(
          "Reading it takes get, list and watch on machinesets of cluster.x-k8s.io, in that namespace or over the whole cluster.",
        );
        await shot("machines-owners-refused");
        await closeMachineDetails();

        // The details of the control plane Machine: its KubeadmControlPlane not read, with the message of the answer.
        view = await machineDetailsOfHealthy(controlPlane);
        place = view.getByTestId("capi-machine-section-place");
        expect((await place.getByTestId("capi-machine-place-owner-unread").textContent())?.trim()).toMatch(
          /^Not read\. /,
        );
        expect(await place.textContent()).toContain(refusalMessage(listPath(kindOf("kubeadmcontrolplanes"), HEALTHY)));
        await closeMachineDetails();
        await settleMachines(page);

        // The Clusters of healthy refused too, after the frame read them: in a frame loaded again, the Cluster column as
        // text, with the notice of the Clusters, and the details say the Cluster not read, in the section Place, and in
        // the Status section the note of the model that it was not given.
        await startStep(clusters, { reload: true });
        page = await openMachinesPage(frame);
        await selectNamespaces(frame, [HEALTHY]);

        const clusterNotice = page.getByTestId("capi-notice-kind-Cluster");

        await until("the notice of the Clusters refused over the list of the Machines", async () => {
          return (await clusterNotice.count()) === 1;
        });
        expect(await clusterNotice.textContent()).toContain(refusalMessage(listPath(CLUSTERS, HEALTHY)));
        expect(await clusterNotice.textContent()).toContain("the Cluster column is text");
        await expect.poll(() => rowProblems(page, false), viewTimeout).toEqual([]);

        view = await machineDetailsOfHealthy(worker);
        place = view.getByTestId("capi-machine-section-place");
        expect((await place.getByTestId("capi-machine-place-cluster-unread").textContent())?.trim()).toMatch(
          /^Not read\. /,
        );
        expect(await place.textContent()).toContain(refusalMessage(listPath(CLUSTERS, HEALTHY)));
        expect(await place.textContent()).toContain(
          "Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.",
        );
        expect(await view.getByTestId("capi-details-notes").textContent()).toContain(
          "Not read, so not given to the status model: its Cluster.",
        );
        await closeMachineDetails();

        // The loads of the refused namespace end before the refusals stop being expected.
        await settleMachines(page);
        expectRefusalsSeen(
          [...MACHINE_OWNER_KINDS, "clusters"].map((plural) => listPath(kindOf(plural), HEALTHY)),
          leftOutBefore,
        );
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  restrictedMachineCase({
    ...{ opened, kubectl: cluster.kubectl, settled: settleMachines },
    ...{ namespace: statesOf(["without-topology"])[0].namespace, name: STEP_MACHINES.worker },
    ready: () => startStep(grantedWhole(MACHINES_ACCESSES.machinesRefused), { reload: true }),
  });

  restrictedMachineMarkCase({
    ...{ opened, kubectl: cluster.kubectl, settled: settleMachines },
    ...{ namespace: statesOf(["without-topology"])[0].namespace, name: STEP_MACHINES.worker },
    ready: () => startStep(grantedWhole(MACHINES_ACCESSES.machinesRefused), { reload: true }),
  });

  // The cases of the page of the MachinePools (SPEC-0010, "Tests", the restricted identity), with the accesses of
  // `MACHINE_POOLS_ACCESSES`, as those of the page of the Machines: each leaves out the refusals of what that page reads
  // alone, on that page alone, and ends with the page in `default`. With TEST_PLANT_MACHINE_POOLS_GRANTED each takes its
  // access with nothing refused, so that its first check of what a refusal shows fails with its words.
  function plantedForPools(access: Access): Access {
    return process.env.TEST_PLANT_MACHINE_POOLS_GRANTED ? grantedWhole(access, MACHINE_POOL_NAMESPACES) : access;
  }

  function expectPoolRefusals(access: Access): () => void {
    return expectRefusals(refusedLists(access, MACHINE_POOL_NAMESPACES, MACHINE_POOLS_PAGE_KINDS), {
      page: MACHINE_POOLS_ADDRESS,
    });
  }

  // The page of the MachinePools in `default` alone, which holds none, with the words of the Empty state and no notice,
  // before the frame leaves it.
  async function settlePools(page: Locator) {
    await selectNamespaces(opened().frame, ["default"]);
    await until(
      "the page of the MachinePools in default to say that it holds none, with no notice",
      async () =>
        (await page.getByTestId("capi-machine-pools-empty").count()) === 1 && (await machineNotices(page)).length === 0,
    );
  }

  // The details of a MachinePool over its page, opened by their address, once no section shows a spinner.
  async function poolDetailsByAddress(pool: PoolOfFiles): Promise<Locator> {
    const { frame } = opened();

    await openMachinePoolsPage(frame, { details: `${pool.namespace}/${pool.name}` });

    const view = await machinePoolDetailsOf(frame, pool.name);

    await until(
      `the details of the MachinePool ${pool.name} to show no spinner`,
      async () => (await view.locator(".Spinner").count()) === 0,
    );
    return view;
  }

  // Closes the details of a MachinePool by the close icon of their drawer.
  async function closePoolDetails() {
    const drawer = machinePoolDrawer(opened().frame);

    await drawer.getByTestId("capi-machine-pool-details-close").click();
    await drawer.waitFor({ state: "detached", ...viewTimeout });
  }

  // The words of the tooltip of the Replicas of a pool, one line after the other.
  async function replicasTooltip(page: Locator, name: string): Promise<string> {
    const { session, frame } = opened();
    const row = await machinePoolRow(page, name);

    return (await tooltipLines(frame, session.window, row.getByTestId("capi-machine-pool-replicas"))).join("\n");
  }

  it(
    "case 20: the MachinePools refused in the namespace of machine-pools, the page of the MachinePools says it once, over the pool of machine-pool-without-machines and in the place of the rows with machine-pools alone, with the message of the answer and the permission (SPEC-0010, The states that are not the happy one)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForPools(MACHINE_POOLS_ACCESSES.machinePoolsRefused);
      const refused = listPath(MACHINE_POOLS, POOL.namespace);
      const stop = expectPoolRefusals(access);
      const names = async (page: Locator) =>
        (await page.getByTestId("capi-machine-pool-name").allTextContents()).map((name) => name.trim());
      // The notices that name the MachinePools or their permission, each by its test id.
      const said = async (page: Locator) =>
        (await machineNotices(page))
          .filter((notice) => notice.text.includes("machinepools of cluster.x-k8s.io"))
          .map((notice) => notice.id);

      try {
        await startStep(access, { reload: true });

        const page = await openMachinePoolsPage(frame);

        await selectNamespaces(frame, MACHINE_POOL_NAMESPACES);
        await until(
          "the notice of Partial over the list of the MachinePools",
          async () => (await page.getByTestId("capi-notice-list-partial").count()) === 1,
        );
        await expect.poll(() => names(page), viewTimeout).toEqual([POOL_WITHOUT_MACHINES.name]);

        const partial = (await page.getByTestId("capi-notice-list-partial").textContent()) ?? "";

        expect(partial).toContain("The MachinePools could not all be read");
        expect(partial).toContain(refusalMessage(refused));
        expect(partial).toContain(MACHINE_POOLS_LIST_PERMISSION);
        expect(await said(page)).toEqual(["capi-notice-list-partial"]);
        await shot("machine-pools-partial");

        await selectNamespaces(frame, [POOL.namespace]);
        await until(
          "the notice of Restricted in the place of the rows of the MachinePools",
          async () => (await page.getByTestId("capi-notice-list-restricted").count()) === 1,
        );

        const restricted = (await page.getByTestId("capi-notice-list-restricted").textContent()) ?? "";

        expect(restricted).toContain("You may not list the MachinePools of the namespaces that the filter selects");
        expect(restricted).toContain(refusalMessage(refused));
        expect(restricted).toContain(MACHINE_POOLS_LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-machine-pools-not-counted").waitFor(viewTimeout);
        expect(await names(page)).toEqual([]);
        expect(await said(page)).toEqual(["capi-notice-list-restricted"]);
        await shot("machine-pools-restricted");
        await settlePools(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 21: the Machines refused, each MachinePool reads Unknown with the note that its Machines were not read, its counters in the word that its infrastructure pool gives them, and the section Machines of its details says Not read. (SPEC-0010, P4, P9)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForPools(MACHINE_POOLS_ACCESSES.machinesRefused);
      const stop = expectPoolRefusals(access);

      try {
        await startStep(access, { reload: true });

        const page = await openMachinePoolsPage(frame);

        await selectNamespaces(frame, MACHINE_POOL_NAMESPACES);

        const notice = page.getByTestId("capi-notice-kind-Machine");

        await until(
          "the notice of the Machines refused over the list of the MachinePools",
          async () => (await notice.count()) === 1,
        );
        expect(await notice.textContent()).toContain(refusalMessage(listPath(MACHINES, POOL.namespace)));
        expect(await notice.textContent()).toContain("get, list and watch on machines of cluster.x-k8s.io");
        await expect
          .poll(async () => (await machinePoolRows(page)).map((row) => `${row.name} ${row.health}`), viewTimeout)
          .toEqual([`${POOL.name} Unknown`, `${POOL_WITHOUT_MACHINES.name} Unknown`]);
        for (const [pool, current] of [
          [POOL, "Current: 1 Machine"],
          [POOL_WITHOUT_MACHINES, "Current: 1 replica"],
        ] as const) {
          const row = await machinePoolRow(page, pool.name);
          const lines = await tooltipLines(frame, session.window, row.getByTestId("capi-machine-pool-condition"));

          expect(lines.join("\n"), `the tooltip of the Condition of ${pool.name}`).toContain(MACHINES_NOT_GIVEN);
          expect(await replicasTooltip(page, pool.name)).toContain(current);
        }

        const view = await poolDetailsByAddress(POOL);
        const machines = (await view.getByTestId("capi-machine-pool-machine-count").textContent()) ?? "";

        expect((await view.getByTestId("capi-machine-pool-machines-unread").textContent())?.trim()).toMatch(
          /^Not read\./,
        );
        expect(machines).toContain(refusalMessage(listPath(MACHINES, POOL.namespace)));
        expect(machines).toContain(
          "Reading it takes get, list and watch on machines of cluster.x-k8s.io, in that namespace or over the whole cluster.",
        );
        expect(await view.getByTestId("capi-details-notes").textContent()).toContain(MACHINES_NOT_GIVEN);
        await shot("machine-pools-machines-refused");
        await closePoolDetails();
        await settlePools(page);
        expectRefusalsSeen(
          MACHINE_POOL_NAMESPACES.map((namespace) => listPath(MACHINES, namespace)),
          leftOutBefore,
        );
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  // The value of the row Desired without the button Scale after it, and why that button is off, which a view that could
  // not read the Cluster says (SPEC-0018, P4); no reason of a button that is on.
  function desiredBesideButton(row: Locator): Promise<{ words: string; why: string | undefined }> {
    return row.locator(".value").evaluate((value, scale) => {
      const button = value.querySelector(`[data-testid="${scale}"]`);
      const why = button?.getAttribute("aria-describedby");
      const reason = why ? document.getElementById(why) : null;
      const off = button?.getAttribute("aria-disabled") === "true";
      const rest = value.cloneNode(true) as Element;

      for (const each of rest.querySelectorAll(`[data-testid="${scale}"], [hidden]`)) each.remove();
      return {
        words: (rest.textContent ?? "").trim(),
        why: off ? (reason?.textContent ?? "") : undefined,
      };
    }, SCALE_BUTTON);
  }

  it(
    "case 22: the Clusters refused in the namespace of machine-pools, its MachinePool shows its Cluster as text and the row Desired says Not read., and its details show the KubeadmConfig as text, with why, the message of the answer and the permission (SPEC-0010, P7, P11)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForPools(MACHINE_POOLS_ACCESSES.clustersRefused);
      const refused = listPath(CLUSTERS, POOL.namespace);
      const stop = expectPoolRefusals(access);

      try {
        await startStep(access, { reload: true });

        const page = await openMachinePoolsPage(frame);

        await selectNamespaces(frame, [POOL.namespace]);

        const notice = page.getByTestId("capi-notice-kind-Cluster");

        await until(
          "the notice of the Clusters refused over the list of the MachinePools",
          async () => (await notice.count()) === 1,
        );
        expect(await notice.textContent()).toContain(refusalMessage(refused));
        expect(await notice.textContent()).toContain("the Cluster column is text");
        await expect
          .poll(
            async () => (await machinePoolRows(page)).map((row) => `${row.name} ${row.cluster} ${row.clusterIsLink}`),
            viewTimeout,
          )
          .toEqual([`${POOL.name} ${POOL.cluster} false`]);
        expect(await replicasTooltip(page, POOL.name)).toMatch(/^Desired: 1 Machine, Not read\./);

        const view = await poolDetailsByAddress(POOL);
        const reference = view.getByTestId("capi-machine-pool-bootstrap-reference");
        const bootstrap = view.getByTestId("capi-machine-pool-section-bootstrap");

        expect(await desiredBesideButton(view.getByTestId("capi-machine-pool-counter-desired"))).toEqual({
          words: "1 Machine, Not read.",
          why: SCALE_OFF_CLUSTER_NOT_READ,
        });
        expect((await reference.textContent())?.trim()).toBe(`KubeadmConfig ${POOL.config}`);
        expect(await bootstrap.locator("a, [data-capi-opens]").count(), "the links of the section Bootstrap").toBe(0);
        expect((await view.getByTestId("capi-machine-pool-bootstrap-reference-unread").textContent())?.trim()).toMatch(
          /^It opens in the tree of its Cluster, which the view does not know\./,
        );
        expect(await bootstrap.textContent()).toContain(refusalMessage(refused));
        expect(await bootstrap.textContent()).toContain(
          "Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.",
        );
        await shot("machine-pools-clusters-refused");
        await closePoolDetails();
        await settlePools(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  // The cases of the page of the ClusterClasses (SPEC-0012, "Tests", the restricted identity), with the accesses of
  // `CLUSTER_CLASSES_ACCESSES`, as those of the page of the Machines: each leaves out the refusals of what that page reads
  // alone, on that page alone, and ends with the page in `default`. With TEST_PLANT_CLUSTER_CLASSES_GRANTED each takes its
  // access with nothing refused, so that its first check of what a refusal shows fails with its words.
  function plantedForClasses(access: Access): Access {
    return process.env.TEST_PLANT_CLUSTER_CLASSES_GRANTED ? grantedWhole(access, CLUSTER_CLASS_NAMESPACES) : access;
  }

  function expectClassRefusals(access: Access): () => void {
    return expectRefusals(refusedLists(access, CLUSTER_CLASS_NAMESPACES, CLUSTER_CLASSES_PAGE_KINDS), {
      page: CLUSTER_CLASSES_ADDRESS,
    });
  }

  // The page of the ClusterClasses in `default` alone, which holds none, with the words of the Empty state and no notice,
  // before the frame leaves it.
  async function settleClasses(page: Locator) {
    await selectNamespaces(opened().frame, ["default"]);
    await until(
      "the page of the ClusterClasses in default to say that it holds none, with no notice",
      async () =>
        (await page.getByTestId("capi-cluster-classes-empty").count()) === 1 &&
        (await machineNotices(page)).length === 0,
    );
  }

  // The addresses of the classes that the list draws, sorted: most states name their class alike, so a name tells none.
  async function classAddresses(page: Locator): Promise<string[]> {
    const drawn = await page
      .locator("[data-capi-cluster-class]")
      .evaluateAll((names) => names.map((name) => name.getAttribute("data-capi-cluster-class") ?? ""));

    return drawn.sort();
  }

  // The details of the class of healthy over its page, opened by their address, once no section shows a spinner.
  async function classDetailsOfHealthy(): Promise<Locator> {
    const { frame } = opened();

    await openClusterClassesPage(frame, { details: `${HEALTHY}/${HEALTHY_CLASS.name}` });
    return clusterClassDetailsOf(frame, HEALTHY_CLASS.name);
  }

  // Closes the details of a ClusterClass by the close icon of their drawer.
  async function closeClassDetails() {
    const drawer = clusterClassDrawer(opened().frame);

    await drawer.getByTestId("capi-cluster-class-details-close").click();
    await drawer.waitFor({ state: "detached", ...viewTimeout });
  }

  // The row Template of the section Infrastructure of the details of a class.
  function infrastructureTemplate(view: Locator): Locator {
    return view.getByTestId("capi-class-details-infrastructure-template");
  }

  it(
    "case 25: the ClusterClasses refused in the namespace of healthy, the page of the ClusterClasses says it once, over the class of paused and in the place of the rows with healthy alone, with the message of the answer and the permission (SPEC-0012, The states that are not the happy one)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForClasses(CLUSTER_CLASSES_ACCESSES.classesRefused);
      const refused = listPath(CLUSTER_CLASSES, HEALTHY);
      const stop = expectClassRefusals(access);
      // The notices that name the ClusterClasses or their permission, each by its test id.
      const said = async (page: Locator) =>
        (await machineNotices(page))
          .filter((notice) => notice.text.includes("clusterclasses of cluster.x-k8s.io"))
          .map((notice) => notice.id);

      try {
        await startStep(access, { reload: true });

        const page = await openClusterClassesPage(frame);

        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await until(
          "the notice of Partial over the list of the ClusterClasses",
          async () => (await page.getByTestId("capi-notice-list-partial").count()) === 1,
        );
        await expect.poll(() => classAddresses(page), viewTimeout).toEqual([`${PAUSED}/${PAUSED_CLASS.name}`]);

        const partial = (await page.getByTestId("capi-notice-list-partial").textContent()) ?? "";

        expect(partial).toContain("The ClusterClasses could not all be read");
        expect(partial).toContain(refusalMessage(refused));
        expect(partial).toContain(CLUSTER_CLASSES_LIST_PERMISSION);
        expect(await said(page)).toEqual(["capi-notice-list-partial"]);
        await shot("cluster-classes-partial");

        await selectNamespaces(frame, [HEALTHY]);
        await until(
          "the notice of Restricted in the place of the rows of the ClusterClasses",
          async () => (await page.getByTestId("capi-notice-list-restricted").count()) === 1,
        );

        const restricted = (await page.getByTestId("capi-notice-list-restricted").textContent()) ?? "";

        expect(restricted).toContain("You may not list the ClusterClasses of the namespaces that the filter selects");
        expect(restricted).toContain(refusalMessage(refused));
        expect(restricted).toContain(CLUSTER_CLASSES_LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-cluster-classes-not-counted").waitFor(viewTimeout);
        expect(await classAddresses(page)).toEqual([]);
        expect(await said(page)).toEqual(["capi-notice-list-restricted"]);
        await shot("cluster-classes-restricted");
        await settleClasses(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 26: the Clusters refused in the namespace of healthy, its ClusterClass reads Not counted with the message of the answer, never 0, and so does that of paused, read by the same load, until the filter selects its namespace alone, and the row Use it of the details of the first says Not read. with why (SPEC-0012, P4, The states that are not the happy one; SPEC-0004, P25)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForClasses(CLUSTER_CLASSES_ACCESSES.clustersRefused);
      const refused = listPath(CLUSTERS, HEALTHY);
      const stop = expectClassRefusals(access);
      const held = `The Clusters of the namespaces ${HEALTHY} and ${PAUSED} could not be read, and are held back until a load of them ends well.`;

      try {
        await startStep(access, { reload: true });

        const page = await openClusterClassesPage(frame);
        const counts = async () =>
          (await clusterClassRows(page))
            .map((row) => `${row.namespace} ${row.clusters} ${row.clustersIsButton}`)
            .sort();

        await selectNamespaces(frame, [HEALTHY, PAUSED]);

        const notice = page.getByTestId("capi-notice-kind-Cluster");

        await until(
          "the notice of the Clusters refused over the list of the ClusterClasses",
          async () => (await notice.count()) === 1,
        );
        expect(await notice.textContent()).toContain(refusalMessage(refused));
        expect(await notice.textContent()).toContain(CLUSTERS_PERMISSION);
        expect(await notice.textContent()).toContain(
          "Until they can be read, the Clusters of those namespaces that use the ClusterClasses are not counted, and the search does not find a ClusterClass by them.",
        );
        // One load reads the two namespaces, and the store of the host names none in a failure: both are held back.
        await expect
          .poll(counts, viewTimeout)
          .toEqual([`${HEALTHY} Not counted false`, `${PAUSED} Not counted false`].sort());

        const cell = page
          .locator(`.TableRow:has([data-capi-cluster-class="${HEALTHY}/${HEALTHY_CLASS.name}"])`)
          .getByTestId("capi-class-clusters");
        const lines = await tooltipLines(frame, session.window, cell);

        expect(lines).toContain(held);
        expect(lines).toContain(refusalMessage(refused));
        await shot("cluster-classes-clusters-refused");

        const view = await classDetailsOfHealthy();
        const useIt = view.getByTestId("capi-class-details-use-it");
        const why = (await useIt.getByTestId("capi-class-details-clusters-why").allTextContents()).map((line) =>
          line.trim(),
        );

        expect(await useIt.textContent()).toContain("Not read.");
        expect(await useIt.getByTestId("capi-class-details-open-clusters").count()).toBe(0);
        expect(why).toContain(held);
        expect(why).toContain(refusalMessage(refused));
        expect(why.join("\n")).toContain("get, list and watch on clusters of cluster.x-k8s.io");
        await shot("cluster-classes-details-clusters-refused");
        await closeClassDetails();

        // A load of the namespace of paused alone ends well, and counts the Cluster of its class.
        await selectNamespaces(frame, [PAUSED]);
        await expect.poll(counts, viewTimeout).toEqual([`${PAUSED} 1 true`]);
        await settleClasses(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 27: the DevClusterTemplates refused in the namespace of healthy, the template of the infrastructure of its ClusterClass is text with why, the message of the answer and the permission, and opens nothing (SPEC-0012, P8, P13)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForClasses(CLUSTER_CLASSES_ACCESSES.templatesRefused);
      const refused = listPath(CLUSTER_TEMPLATE, HEALTHY);
      const stop = expectClassRefusals(access);

      try {
        await startStep(access, { reload: true });

        const page = await openClusterClassesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        const notice = page.getByTestId("capi-notice-kind-DevClusterTemplate");

        await until(
          "the notice of the DevClusterTemplates refused over the list of the ClusterClasses",
          async () => (await notice.count()) === 1,
        );
        expect(await notice.textContent()).toContain(refusalMessage(refused));
        expect(await notice.textContent()).toContain(TEMPLATES_PERMISSION);
        expect(await notice.textContent()).toContain(
          "Until they can be read, the details of the ClusterClasses of those namespaces show a template of this kind as text, with the reason.",
        );

        const row = infrastructureTemplate(await classDetailsOfHealthy());
        const text = row.getByTestId("capi-class-details-template-text");

        await until(
          `the template of the infrastructure of ${HEALTHY_CLASS.name} to be text`,
          async () => (await text.count()) === 1,
        );
        expect((await text.textContent())?.trim()).toBe(`DevClusterTemplate ${HEALTHY_CLASS.template}`);
        expect(await row.locator("a, [data-capi-opens]").count(), "the links of the row Template").toBe(0);

        const lines = await tooltipLines(frame, session.window, text);

        expect(lines).toContain("Not read.");
        expect(lines).toContain(refusalMessage(refused));
        expect(lines.join("\n")).toContain(TEMPLATES_PERMISSION);
        await shot("cluster-classes-templates-refused");
        await closeClassDetails();
        await settleClasses(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  // The rights of the identity in the cases of the upgrade of the Cluster of healthy (SPEC-0025, "Tests", D7): every kind
  // read, or every kind but its class, whose list and whose one GET are then refused; and, for two of them, the patch of
  // the Clusters of that namespace, by a role with the label of the session, which the grant of the next case deletes. The
  // page of the Clusters is on that namespace alone, and in `default` at the end.
  async function withUpgradeRights(rights: RestrictedRights, run: () => Promise<void>) {
    const { session, frame } = opened();
    const leftOutBefore = session.refusalsLeftOut().length;
    const { classesRefused } = CLUSTER_CLASSES_ACCESSES;
    const noClass = rights === "reads-no-class";
    const refused = noClass
      ? [
          listPath(CLUSTER_CLASSES, HEALTHY),
          upgradePathOf("clusterclasses", { namespace: HEALTHY, name: HEALTHY_CLASS.name }),
        ]
      : [];
    const stop = expectRefusals(refused);

    try {
      await startStep(noClass ? classesRefused : grantedWhole(classesRefused), { reload: true });
      if (rights !== "reads") {
        cluster.apply(list(patchOfClustersObjects()));
        await until(
          "the cluster to let the identity patch the Clusters of healthy",
          async () =>
            cluster
              .impersonate(IDENTITY_USER, ["auth", "can-i", "patch", "clusters.cluster.x-k8s.io", "-n", HEALTHY])
              .stdout.trim() === "yes",
        );
      }
      await selectNamespaces(frame, [HEALTHY]);
      await run();
      await settle(await openPage());
      expectRefusalsSeen(refused, leftOutBefore);
      expect(await session.newErrors()).toEqual([]);
    } finally {
      stop();
    }
  }

  // The role that patches the Clusters, and nothing else, bound to the identity in the namespace of healthy alone.
  function patchOfClustersObjects() {
    const name = `${IDENTITY.serviceAccount}-patches-clusters`;
    const labels = { [IDENTITY.label]: IDENTITY.labelValue };

    return [
      {
        apiVersion: "rbac.authorization.k8s.io/v1",
        kind: "ClusterRole",
        metadata: { name, labels },
        rules: [{ apiGroups: ["cluster.x-k8s.io"], resources: ["clusters"], verbs: ["patch"] }],
      },
      {
        apiVersion: "rbac.authorization.k8s.io/v1",
        kind: "RoleBinding",
        metadata: { name, namespace: HEALTHY, labels },
        roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: "ClusterRole", name },
        subjects: [{ kind: "ServiceAccount", name: IDENTITY.serviceAccount, namespace: IDENTITY.namespace }],
      },
    ];
  }

  const rightsOnHealthy: RestrictedUpgradeInputs = {
    opened,
    cluster: { namespace: HEALTHY, name: HEALTHY_CLUSTER },
    read: () =>
      JSON.parse(
        cluster.kubectl([
          ...["get", "clusters.v1beta2.cluster.x-k8s.io", HEALTHY_CLUSTER],
          ...["--namespace", HEALTHY, "--output", "json"],
        ]),
      ) as KubeObject,
    withRights: withUpgradeRights,
  };

  upgradeWithoutPermission(rightsOnHealthy);
  scalingWithoutCheck(rightsOnHealthy);

  it(
    "case 68: an identity that may read and not create opens the form that creates a Cluster, which names what it could not read and says, before a dry run, that the account may not create Clusters in that namespace: its button stays off, nothing but the question is sent, and the object can be copied (SPEC-0024, scenario 5, P14)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const recorder = recordRequests(session.window);
      const [name, version] = ["not-created", "v1.36.1"];
      // The form reads the ClusterClasses and the Clusters of every namespace that the host knows, which this identity may
      // list, and so also of those that no access grants: over the whole cluster first, then one by one.
      const others = cluster
        .kubectl(["get", "namespaces", "--output", "jsonpath={.items[*].metadata.name}"])
        .split(" ")
        .filter((namespace) => !NAMESPACES.includes(namespace));
      const classesRefused = [...others, PAUSED].map((namespace) => listPath(CLUSTER_CLASSES, namespace));
      const setsRefused = listPath(kindOf("clusterresourcesets"), HEALTHY);
      const refused = [
        listPath(CLUSTERS),
        listPath(CLUSTER_CLASSES),
        ...others.map((namespace) => listPath(CLUSTERS, namespace)),
        ...classesRefused,
        setsRefused,
      ];
      const stop = expectRefusals(refused);

      try {
        await startStep(CREATION_READS_REFUSED, { reload: true });
        await selectNamespaces(frame, [HEALTHY]);

        const from = Date.now();
        const dialog = await openFormOfPage(frame);

        await controlOf(dialog, ROWS.name).fill(name);
        await controlOf(dialog, ROWS.version).fill(version);
        expect(await untilState(dialog, "not-allowed")).toBe(
          `Your account may not create clusters in the namespace ${HEALTHY}. You can copy the object.`,
        );
        expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may not create").toBe(false);
        await untilSaid(
          dialog,
          `The ClusterResourceSets of ${HEALTHY} could not be read: write the labels that your add-ons look for.`,
        );
        await untilSaid(dialog, "The ClusterClasses of ");

        const [, unread = ""] = /The ClusterClasses of (.+?) could not be read\./.exec(await wordsOf(dialog)) ?? [];

        expect(unread.split(", ").sort(), "the namespaces whose ClusterClasses were not read").toEqual(
          [...others, PAUSED].sort(),
        );

        // The object, with the class of the one namespace that the page shows, as the copy gives it. The clipboard of the
        // machine is left as it was, and one that the frame may not write tells nothing: what is copied is read here.
        const shown = await paneOf(dialog);

        expect(objectOfPane(shown)).toMatchObject({
          metadata: { name, namespace: HEALTHY },
          spec: { topology: { classRef: { name: clusterClassOf("healthy").name }, version } },
        });
        await frame.evaluate(() => {
          const copied: string[] = [];

          Object.assign(window, { capiCopied: copied });
          Object.defineProperty(navigator.clipboard, "writeText", {
            configurable: true,
            value: async (text: string) => {
              copied.push(text);
            },
          });
        });
        try {
          const copy = dialog.getByTestId(CREATION_IDS.object).locator(".CopyToClipboardIcon");

          await copy.click(viewTimeout);
          await expect.poll(() => copy.getAttribute("aria-label"), viewTimeout).toBe("Copied!");
          expect(await frame.evaluate(() => (window as unknown as { capiCopied: string[] }).capiCopied)).toEqual([
            shown,
          ]);
        } finally {
          await frame.evaluate(() => Reflect.deleteProperty(navigator.clipboard, "writeText"));
        }

        await untilQuiet(recorder, from);
        expect(creationRequestsOf(requestsBetween(recorder.requests(), from))).toEqual([creationReviewOf(HEALTHY)]);
        await cancelForm(dialog);
        await settle(await openPage());
        expectRefusalsSeen([listPath(CLUSTER_CLASSES), ...classesRefused, setsRefused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        recorder.stop();
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 30: the events refused in the namespace of healthy, then listed and not watched: the section Events of a worker and the column Events of the tree say each, with the message of the answer and the permission, never that there are none for a refusal, and every other part of both stays as with the full identity, with one watch refused for each view and never asked again (SPEC-0017, P6, P12, P13, P14)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const eventsOfHealthy = eventsPath(HEALTHY);
      const expected = (EXPECTED_MACHINES.healthy ?? []).find((machine) => machine.role === "Worker");
      const worker = expected?.name ?? "";
      // The read of the events of the worker is known by its uid (SPEC-0017, P2).
      const uid = cluster
        .kubectl([
          "get",
          "machines.v1beta2.cluster.x-k8s.io",
          worker,
          "--namespace",
          HEALTHY,
          "--output",
          "jsonpath={.metadata.uid}",
        ])
        .trim();
      const ofWorker = selectorOf(uid);
      // TEST_PLANT_EVENTS_GRANTED: nothing refused, so that the section shows no notice.
      const accessOf = (access: Access) => (process.env.TEST_PLANT_EVENTS_GRANTED ? grantedWhole(access) : access);
      const refused = accessOf(EVENTS_ACCESSES.refused);
      const unwatched = accessOf(EVENTS_ACCESSES.unwatched);
      const events = recordEventRequests(session.window);
      const watches = (requests: readonly EventRequest[]) =>
        requests.filter((request) => new URL(request.url).searchParams.has("watch"));
      const leftOut = () => session.refusalsLeftOut().slice(leftOutBefore);

      // Waits until every list of the events that the frame sent, one that failed with no answer apart, which no refusal
      // follows, has been refused and left out, that of the selector among them, before the frame leaves the page on which
      // the case expects them.
      const untilListRefused = async (selector: string) => {
        await expect
          .poll(() => refusalsNotSeen([{ path: eventsOfHealthy, fieldSelector: selector }], leftOut()), viewTimeout)
          .toEqual([]);
        await expect
          .poll(
            () =>
              selectedListsNotRefused(
                eventsOfHealthy,
                events
                  .requests()
                  .filter((request) => !endedUnanswered(request))
                  .map((request) => request.url),
                leftOut(),
              ),
            viewTimeout,
          )
          .toEqual([]);
      };
      // Checks the requests for the events that a view sent since it opened, once its watch has been refused and left
      // out and the host would have asked for it again: one list, answered, and one watch, by its selector alone (E6).
      const expectOneWatchRefused = async (selector: string, sentBefore: number) => {
        const requests = () => events.requests().slice(sentBefore);

        await expect
          .poll(
            () => refusalsNotSeen([{ path: eventsOfHealthy, fieldSelector: selector, watch: true }], leftOut()),
            viewTimeout,
          )
          .toEqual([]);

        const [watch] = watches(requests());

        await until(
          `the time within which the host would ask again for the watch of ${selector}`,
          async () => Date.now() - watch.at > ASKED_AGAIN_MILLISECONDS,
        );
        expect(eventRequestProblems(requests(), { namespace: HEALTHY, fieldSelector: selector })).toEqual([]);
      };
      // The section Events of a view, once it shows a notice: that of a list refused as its read ends, and that of a
      // watch refused after the list has been read, which the section shows first with no notice.
      const sectionWithNotice = async (view: Locator): Promise<ReadEventsSection & { notice: string }> => {
        let section = await readEventsSection(view);

        await until(`the section Events of the Machine ${worker} to show the notice of a refusal`, async () => {
          section = await readEventsSection(view);
          return section.notice !== null;
        });
        return { ...section, notice: section.notice ?? "" };
      };
      // The other sections of the details of the worker, as with the full identity (P14): the same ones, with its health
      // and its activity, and none that says a refusal of the events, which is that of the section Events alone.
      const expectTheRestOfTheDetails = async (view: Locator) => {
        const sections = await readSections(view);
        const activities = await view
          .getByTestId("capi-details-activity")
          .evaluateAll((marks) => marks.map((mark) => mark.getAttribute("data-word")));

        expect(Object.keys(sections)).toEqual(WORKER_SECTIONS);
        expect((await view.getByTestId("capi-details-health").textContent())?.trim()).toBe(expected?.condition);
        expect(activities).toEqual(expected?.activities);
        expect(
          Object.entries(sections).filter(([, text]) => /resource "events"|on events of the core group/.test(text)),
          "the sections, but that of the events, that say a refusal of the events",
        ).toEqual([]);
      };
      const stops = [
        expectRefusals(refusedLists(refused, [HEALTHY]), { page: MACHINES_ADDRESS }),
        expectRefusals(refusedLists(refused, [HEALTHY]), { page: TREE_PAGE }),
        expectRefusals([{ path: eventsOfHealthy, fieldSelector: ofWorker, watch: true }], { page: MACHINES_ADDRESS }),
        expectRefusals([{ path: eventsOfHealthy, fieldSelector: WARNINGS_SELECTOR, watch: true }], { page: TREE_PAGE }),
      ];

      try {
        // List and watch refused. The section of a worker: the notice of the refusal, and never the words of a section
        // with no event.
        await startStep(refused, { reload: true });

        let page = await openMachinesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        let view = await machineDetailsOfHealthy(worker);
        let section = await sectionWithNotice(view);

        expect(section.notice).toContain("The events could not be read");
        expect(section.notice).toContain(refusalMessage(eventsOfHealthy));
        expect(section.notice).toContain(EVENTS_READ_PERMISSION);
        expect(section).toMatchObject({ rows: [], empty: null, more: null, newestWarning: null });
        await expectTheRestOfTheDetails(view);
        await shot("events-refused");
        await untilListRefused(ofWorker);
        await closeMachineDetails();
        await settleMachines(page);

        // The tree: its rows and their states as with the full identity, each object Not read in the column Events, with
        // the message of the answer in its tooltip, after the words of the cell, under the one notice of the events.
        const refusedTree = await treeOfHealthy(EXPECTED_TREES.healthy);
        let { rows } = refusedTree;
        const notice = frame.getByTestId("capi-notice-kind-Event");

        await notice.waitFor(viewTimeout);

        const refusal = (await notice.textContent()) ?? "";

        expect(refusal).toContain("The events could not all be read");
        expect(refusal).toContain(refusalMessage(eventsOfHealthy));
        expect(refusal).toContain(EVENTS_READ_PERMISSION);
        expect(refusal).toContain(EVENTS_HELD_BACK);
        expect(eventsProblems(rows, "Not read")).toEqual([]);
        expect(marksProblems(rows, EXPECTED_MARKS.healthy)).toEqual([]);

        const row = await rowInView(refusedTree.tree, rowWith(rows, `Cluster ${HEALTHY_CLUSTER}`).id);

        expect(await tooltipLines(frame, session.window, row.getByTestId("capi-tree-events"))).toEqual([
          "Not read",
          refusalMessage(eventsOfHealthy),
        ]);
        await untilListRefused(WARNINGS_SELECTOR);
        await leaveTree();
        // A list that is refused starts no watch, in the section as in the tree. The overview of the workloads, the page
        // of the host that the frame opens with, watches the events of the namespace `default`.
        expect(
          watches(events.requests())
            .map((request) => request.url)
            .filter((url) => new URL(url).pathname.endsWith(eventsOfHealthy)),
        ).toEqual([]);

        // List alone given: the events were read, and the cluster refuses their watch. No read of the host rests on a
        // watch of the events, so the frame needs no load of its own.
        await startStep(unwatched, { reload: false });
        page = await openMachinesPage(frame);
        await selectNamespaces(frame, [HEALTHY]);

        let sentBefore = events.requests().length;

        view = await machineDetailsOfHealthy(worker);
        section = await sectionWithNotice(view);
        expect(section.notice).toMatch(/Read at .+, not followed/);
        expect(section.notice).toContain(refusalMessage(`${eventsOfHealthy}?watch=1`));
        expect(section.notice).toContain(EVENTS_READ_PERMISSION);
        expect(section).toMatchObject({ rows: [], more: null, newestWarning: null });
        expect(section.empty).toBe(NO_EVENTS_OF_A_MACHINE);
        await expectTheRestOfTheDetails(view);
        await shot("events-not-followed");
        await expectOneWatchRefused(ofWorker, sentBefore);
        await closeMachineDetails();
        await settleMachines(page);

        // The tree: no object has a Warning, which the list told, and the notice says that nothing follows it.
        sentBefore = events.requests().length;
        rows = (await treeOfHealthy(EXPECTED_TREES.healthy)).rows;

        const notFollowed = frame.getByTestId("capi-notice-events-not-followed");

        await notFollowed.waitFor(viewTimeout);

        const words = (await notFollowed.textContent()) ?? "";

        expect(words).toMatch(/The events were read once, at .+, and are not followed/);
        expect(words).toContain(refusalMessage(`${eventsOfHealthy}?watch=1`));
        expect(words).toContain(EVENTS_READ_PERMISSION);
        expect(words).toContain("Refresh the tree to read them again.");
        expect(await notice.count()).toBe(0);
        expect(eventsProblems(rows)).toEqual([]);
        expect(marksProblems(rows, EXPECTED_MARKS.healthy)).toEqual([]);
        await expectOneWatchRefused(WARNINGS_SELECTOR, sentBefore);
        await leaveTree();
        expect(await session.newErrors()).toEqual([]);
      } finally {
        events.stop();
        for (const stop of stops) stop();
      }
    },
    stepTimeout,
  );

  // The cases of the page of the ClusterResourceSets and of the details of a set (SPEC-0014, "In Freelens", case 3), with
  // the accesses of `CLUSTER_RESOURCE_SETS_ACCESSES`, as those of the page of the Machines: each leaves out the refusals of
  // what that page reads alone, on that page alone, and ends with the page in `default`. With
  // TEST_PLANT_CLUSTER_RESOURCE_SETS_GRANTED each takes its access with nothing refused, so that its first notice never
  // comes.
  function plantedForSets(access: Access): Access {
    return process.env.TEST_PLANT_CLUSTER_RESOURCE_SETS_GRANTED
      ? grantedWhole(access, CLUSTER_RESOURCE_SET_NAMESPACES)
      : access;
  }

  // Starts a step of these cases with an access, its refusals left out from before the frame reads anything until the step
  // ends, and ends it with the page in `default` alone, which holds no set, with the words of the Empty state and no
  // notice, and every refusal seen.
  async function withSetsAccess(access: Access, refused: readonly string[], step: (page: Locator) => Promise<void>) {
    const { session, frame } = opened();
    const leftOutBefore = session.refusalsLeftOut().length;
    const planted = plantedForSets(access);
    const stop = expectRefusals(
      refusedLists(planted, CLUSTER_RESOURCE_SET_NAMESPACES, CLUSTER_RESOURCE_SETS_PAGE_KINDS),
      { page: CLUSTER_RESOURCE_SETS_ADDRESS },
    );

    try {
      await startStep(planted, { reload: true });

      const page = await openClusterResourceSetsPage(frame);

      await selectNamespaces(frame, [HEALTHY, PAUSED]);
      await step(page);
      await openClusterResourceSetsPage(frame);
      await selectNamespaces(frame, ["default"]);
      await until(
        "the page of the ClusterResourceSets in default to say that it holds none, with no notice",
        async () =>
          (await page.getByTestId("capi-cluster-resource-sets-empty").count()) === 1 &&
          (await machineNotices(page)).length === 0,
      );
      expectRefusalsSeen(refused, leftOutBefore);
      expect(await session.newErrors()).toEqual([]);
    } finally {
      stop();
    }
  }

  // The words of a notice of the page, by its test id, once it shows.
  async function noticeWords(page: Locator, id: string): Promise<string> {
    const notice = page.getByTestId(id);

    await until(`the notice ${id} of the page`, async () => (await notice.count()) === 1);
    return (await notice.textContent()) ?? "";
  }

  // The page under the chip of the Cluster of healthy, with the namespaces of the filter as they are.
  async function setsOfHealthyCluster(): Promise<Locator> {
    const { frame } = opened();
    const page = await openClusterResourceSetsPage(frame, { cluster: `${HEALTHY}/${HEALTHY_CLUSTER}` });

    await until(
      "the chip of the Cluster of healthy",
      async () =>
        (await frame.getByTestId(CLUSTER_RESOURCE_SETS_CHIP).getAttribute("aria-label", viewTimeout)) ===
        `Remove the filter by Cluster ${HEALTHY_CLUSTER}`,
    );
    return page;
  }

  // The details of the set of healthy over the page, opened by their address, with the namespaces of the filter as they
  // are: the sections once and in their order, and the tables of the view.
  async function detailsOfHealthySet() {
    const { frame } = opened();
    const name = HEALTHY_SET.slice(HEALTHY_SET.indexOf("/") + 1);

    await openClusterResourceSetsPage(frame, { details: HEALTHY_SET });

    const read = await readClusterResourceSetDetails(frame, name);
    const view = clusterResourceSetDrawer(frame).getByTestId("capi-cluster-resource-set-details-view");

    return { read, view, tables: await readSetTables(view, `the details of the ClusterResourceSet ${name}`) };
  }

  // The rows while a kind that they join is refused in the namespace of healthy: both sets stay, as one load reads the two
  // namespaces and holds both back when it fails (SPEC-0004, P25), each with its Clusters N/A and the health that its
  // `ResourcesApplied` gives, and the tooltip of the cell says what the read takes; then, with the namespace of paused
  // alone, the set of paused with its Cluster counted and no notice.
  async function expectClustersNotRead(page: Locator, reading: string, name: string) {
    const { session, frame } = opened();
    const read = async () =>
      (await clusterResourceSetRows(page))
        .map((row) => `${row.namespace}/${row.name} ${row.clusters} ${row.health}`)
        .sort();

    await expect.poll(read, viewTimeout).toEqual([`${HEALTHY_SET} N/A Healthy`, `${PAUSED_SET} N/A Healthy`].sort());

    const cell = clusterResourceSetCell(page, HEALTHY_SET, "clusters");

    expect((await tooltipLines(frame, session.window, cell)).join("\n")).toContain(reading);
    await shot(name);
    await selectNamespaces(frame, [PAUSED]);
    await expect.poll(read, viewTimeout).toEqual([`${PAUSED_SET} 1 of 1 Healthy`]);
    await expect.poll(() => machineNotices(page), viewTimeout).toEqual([]);
    await selectNamespaces(frame, [HEALTHY, PAUSED]);
  }

  it(
    "case 31: the ClusterResourceSetBindings refused in the namespace of healthy, the page of the ClusterResourceSets keeps its rows with their Clusters N/A and the permission, and the chip of the Cluster of healthy keeps the set that selects it, under what it cannot tell (SPEC-0014, P2, P3, The states that are not the happy one)",
    async () => {
      const refused = listPath(kindOf("clusterresourcesetbindings"), HEALTHY);

      await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.bindingsRefused, [refused], async (page) => {
        const words = await noticeWords(page, "capi-notice-kind-ClusterResourceSetBinding");

        expect(words).toContain("The ClusterResourceSetBindings could not all be read");
        expect(words).toContain(refusalMessage(refused));
        expect(words).toContain(BINDINGS_READING);
        expect(words).toContain("their health rests on ResourcesApplied alone");
        await expectClustersNotRead(page, BINDINGS_READING, "cluster-resource-sets-bindings-refused");

        const filtered = await setsOfHealthyCluster();
        const chip = await noticeWords(filtered, "capi-notice-capi-add-on-chip-bindings");

        expect(chip).toContain(
          `The ClusterResourceSetBindings could not be read: a ClusterResourceSet that no longer selects ${HEALTHY_CLUSTER} is not shown.`,
        );
        expect(chip).toContain(BINDINGS_READING);
        await expect.poll(() => clusterResourceSetAddresses(filtered), viewTimeout).toEqual([HEALTHY_SET]);
        await shot("cluster-resource-sets-chip-bindings-refused");
      });
    },
    stepTimeout,
  );

  it(
    "case 32: the Clusters refused in the namespace of healthy, the page of the ClusterResourceSets keeps its rows with their Clusters N/A and the permission, and the chip of the Cluster of healthy keeps the set that its binding names, under what it cannot tell (SPEC-0014, P2, P3, The states that are not the happy one)",
    async () => {
      const refused = listPath(CLUSTERS, HEALTHY);

      await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.clustersRefused, [refused], async (page) => {
        const words = await noticeWords(page, "capi-notice-kind-Cluster");

        expect(words).toContain("The Clusters could not all be read");
        expect(words).toContain(refusalMessage(refused));
        expect(words).toContain(CLUSTERS_PERMISSION);
        expect(words).toContain("counts in every Cluster that a binding names");
        await expectClustersNotRead(page, CLUSTERS_READING, "cluster-resource-sets-clusters-refused");

        const filtered = await setsOfHealthyCluster();
        const chip = await noticeWords(filtered, "capi-notice-capi-add-on-chip-clusters");

        expect(chip).toContain(
          `The Clusters could not be read: a ClusterResourceSet that selects ${HEALTHY_CLUSTER} and recorded nothing for it is not shown.`,
        );
        expect(chip).toContain(CLUSTERS_READING);
        await expect.poll(() => clusterResourceSetAddresses(filtered), viewTimeout).toEqual([HEALTHY_SET]);
        await shot("cluster-resource-sets-chip-clusters-refused");
      });
    },
    stepTimeout,
  );

  it(
    "case 33: the ClusterResourceSets refused in the namespace of healthy, their page says it once, over the set of paused, in the place of the rows with healthy alone and under the chip of its Cluster, and in the place of the rows when both namespaces refuse them, with the message of the answer and the permission (SPEC-0014, P3, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const [inHealthy, inPaused] = [HEALTHY, PAUSED].map((each) => listPath(kindOf("clusterresourcesets"), each));
      const said = async (page: Locator) =>
        (await machineNotices(page))
          .filter((notice) => notice.text.includes("clusterresourcesets of addons.cluster.x-k8s.io"))
          .map((notice) => notice.id);
      // Restricted in the place of the rows, said once, with no row, "not counted" in the header and the messages of the
      // answers.
      const expectRestricted = async (page: Locator, paths: readonly string[]) => {
        const words = await noticeWords(page, "capi-notice-list-restricted");

        expect(words).toContain("You may not list the ClusterResourceSets of the namespaces that the filter selects");
        for (const each of paths) expect(words).toContain(refusalMessage(each));
        expect(words).toContain(CLUSTER_RESOURCE_SETS_LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-cluster-resource-sets-not-counted").waitFor(viewTimeout);
        expect(await clusterResourceSetAddresses(page)).toEqual([]);
        expect(await said(page)).toEqual(["capi-notice-list-restricted"]);
      };

      await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.setsRefused, [inHealthy], async (page) => {
        const words = await noticeWords(page, "capi-notice-list-partial");

        expect(words).toContain("The ClusterResourceSets could not all be read");
        expect(words).toContain(refusalMessage(inHealthy));
        expect(words).toContain(CLUSTER_RESOURCE_SETS_LIST_PERMISSION);
        await expect.poll(() => clusterResourceSetAddresses(page), viewTimeout).toEqual([PAUSED_SET]);
        expect(await said(page)).toEqual(["capi-notice-list-partial"]);
        await shot("cluster-resource-sets-partial");

        await selectNamespaces(frame, [HEALTHY]);
        await expectRestricted(page, [inHealthy]);
        await shot("cluster-resource-sets-restricted");
        await expectRestricted(await setsOfHealthyCluster(), [inHealthy]);
      });
      await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.setsRefusedInBoth, [inHealthy, inPaused], async (page) => {
        await expectRestricted(page, [inHealthy, inPaused]);
        await expectRestricted(await setsOfHealthyCluster(), [inHealthy, inPaused]);
      });
    },
    stepTimeout,
  );

  // The cases of the pages of the MachineDeployments and of the MachineSets (SPEC-0009, "Tests", the restricted
  // identity), with the accesses of `MACHINE_DEPLOYMENTS_ACCESSES`, as those of the page of the Machines: each leaves
  // out the refusals of what the two pages read alone, on those pages alone, and ends with the page in `default`. With
  // TEST_PLANT_MACHINE_DEPLOYMENTS_GRANTED each takes its access with nothing refused, so that its first check of what
  // a refusal shows fails with its words.
  function plantedForReplicas(access: Access): Access {
    return process.env.TEST_PLANT_MACHINE_DEPLOYMENTS_GRANTED
      ? grantedWhole(access, MACHINE_DEPLOYMENT_NAMESPACES)
      : access;
  }

  // Leaves out the refusals at these paths on both pages, since a case opens the one after the other in one frame.
  function expectReplicasRefusals(paths: readonly string[]): (() => void)[] {
    return REPLICAS_ADDRESSES.map((page) => expectRefusals(paths, { page }));
  }

  // The page of a kind in `default` alone, which holds none, with the words of the Empty state and no notice, before
  // the frame leaves it.
  async function settleReplicas(page: Locator, list: ListKind) {
    await selectNamespaces(opened().frame, ["default"]);
    await until(
      `the page of the ${list.plural} in default to say that it holds none, with no notice`,
      async () =>
        (await page.getByTestId(`${list.pageTestId}-empty`).count()) === 1 && (await machineNotices(page)).length === 0,
    );
  }

  // A case of the two pages whose access refuses lists in the namespace of healthy: the frame loaded again, since it
  // read them before, the steps of the case, which give the page that they end on, that page in `default`, and every
  // refusal seen.
  async function withReplicasAccess(
    given: Access,
    steps: (refused: readonly string[]) => Promise<{ readonly page: Locator; readonly list: ListKind }>,
  ) {
    const { session } = opened();
    const leftOutBefore = session.refusalsLeftOut().length;
    const access = plantedForReplicas(given);
    const refused = refusedLists(access, MACHINE_DEPLOYMENT_NAMESPACES, MACHINE_DEPLOYMENTS_PAGE_KINDS);
    const stops = expectReplicasRefusals(refused);

    try {
      await startStep(access, { reload: true });

      const { page, list } = await steps(refused);

      // The loads of the refused namespace end before the refusals stop being expected.
      await settleReplicas(page, list);
      expectRefusalsSeen(refused, leftOutBefore);
      expect(await session.newErrors()).toEqual([]);
    } finally {
      for (const stop of stops) stop();
    }
  }

  // The words of a notice of a page, by its test id, once it shows.
  async function replicasNotice(page: Locator, list: ListKind, id: string): Promise<string> {
    const notice = page.getByTestId(id);

    await until(`the notice ${id} on the page of the ${list.plural}`, async () => (await notice.count()) === 1);
    return (await notice.textContent()) ?? "";
  }

  // The lines of the tooltip of a cell of the row of an object, joined.
  async function replicasTooltipOf(page: Locator, list: ListKind, name: string, cell: string): Promise<string> {
    const { session, frame } = opened();
    const row = await replicaRow(page, list, name);

    return (await tooltipLines(frame, session.window, row.getByTestId(`${list.cellTestId}-${cell}`))).join("\n");
  }

  // The details of the MachineDeployment or of the MachineSet of healthy over its page, opened by their address.
  async function replicaDetailsByAddress(list: ListKind, { namespace, name }: ReplicasOfFiles): Promise<Locator> {
    const { frame } = opened();
    const open = list === MACHINE_DEPLOYMENT_LIST ? openMachineDeploymentsPage : openMachineSetsPage;

    await open(frame, { details: `${namespace}/${name}` });
    return replicaDetailsOf(frame, list, name);
  }

  // The page of a kind under the filter by the Cluster of an object, while an access refuses what the page reads beside
  // its rows (SPEC-0009, P5, "Changes to the approved specs", SPEC-0007: the restricted session walks it): its chip, the
  // row of that object alone, and the notice of the kind refused still over the list. With
  // TEST_PLANT_MACHINE_DEPLOYMENTS_WALK the page opens with no parameter, which shows no chip.
  async function expectFilteredByCluster(
    list: ListKind,
    { namespace, name, cluster: clusterName }: ReplicasOfFiles,
    notice: string,
  ) {
    const { frame } = opened();
    const open = list === MACHINE_DEPLOYMENT_LIST ? openMachineDeploymentsPage : openMachineSetsPage;
    const filter = `${namespace}/${clusterName}`;
    const page = await open(frame, process.env.TEST_PLANT_MACHINE_DEPLOYMENTS_WALK ? {} : { cluster: filter });

    await expectChip(
      `${list.pageTestId}-cluster-chip`,
      `Cluster ${clusterName}`,
      `The page of the ${list.plural}, opened with the filter by the Cluster ${filter} under a refusal,`,
    );
    await replicasNotice(page, list, notice);
    await expect
      .poll(
        async () => (await page.getByTestId(`${list.cellTestId}-name`).allTextContents()).map((each) => each.trim()),
        viewTimeout,
      )
      .toEqual([name]);
  }

  // What the views say of the objects of a kind that a load that failed holds back.
  const heldBack = (noun: string) =>
    `The ${noun} of this namespace could not be read, and are held back until a load of them ends well.`;
  // The permission in a section of the details that could not read a kind of Cluster API.
  const readingTakes = (plural: string) =>
    `Reading it takes get, list and watch on ${plural} of cluster.x-k8s.io, in that namespace or over the whole cluster.`;

  it(
    "case 34: the MachineDeployments refused in the namespace of healthy, their page says it once, over the MachineDeployment of paused and in the place of the rows with healthy alone, with the message of the answer and the permission, and the page of the MachineSets shows the owner of that of healthy as text with why and its revision with no word (SPEC-0009, P4, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(kindOf("machinedeployments"), HEALTHY);
      const names = async (page: Locator) =>
        (await page.getByTestId("capi-machine-deployment-name").allTextContents()).map((name) => name.trim());
      // The notices that name the MachineDeployments or their permission, each by its test id.
      const said = async (page: Locator) =>
        (await machineNotices(page))
          .filter((notice) => notice.text.includes("machinedeployments of cluster.x-k8s.io"))
          .map((notice) => notice.id);

      await withReplicasAccess(MACHINE_DEPLOYMENTS_ACCESSES.deploymentsRefused, async () => {
        const page = await openMachineDeploymentsPage(frame);

        await selectNamespaces(frame, MACHINE_DEPLOYMENT_NAMESPACES);

        const partial = await replicasNotice(page, MACHINE_DEPLOYMENT_LIST, "capi-notice-list-partial");

        expect(partial).toContain("The MachineDeployments could not all be read");
        expect(partial).toContain(refusalMessage(refused));
        expect(partial).toContain(MACHINE_DEPLOYMENTS_LIST_PERMISSION);
        await expect.poll(() => names(page), viewTimeout).toEqual([PAUSED_DEPLOYMENT.name]);
        expect(await said(page)).toEqual(["capi-notice-list-partial"]);
        await shot("machine-deployments-partial");

        await selectNamespaces(frame, [HEALTHY]);

        const restricted = await replicasNotice(page, MACHINE_DEPLOYMENT_LIST, "capi-notice-list-restricted");

        expect(restricted).toContain(
          "You may not list the MachineDeployments of the namespaces that the filter selects",
        );
        expect(restricted).toContain(refusalMessage(refused));
        expect(restricted).toContain(MACHINE_DEPLOYMENTS_LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-machine-deployments-not-counted").waitFor(viewTimeout);
        expect(await names(page)).toEqual([]);
        expect(await said(page)).toEqual(["capi-notice-list-restricted"]);
        await shot("machine-deployments-restricted");

        // The page of the MachineSets with the same filter: the owner and the revision from the MachineSet alone.
        const sets = await openMachineSetsPage(frame);
        const notice = await replicasNotice(sets, MACHINE_SET_LIST, "capi-notice-kind-MachineDeployment");
        const { name } = HEALTHY_MACHINE_SET;
        const [, , , revision] = expectedReplicas(MACHINE_SET_ROWS, HEALTHY_MACHINE_SET);

        expect(notice).toContain(refusalMessage(refused));
        expect(notice).toContain("the MachineDeployment column is text, and their revision carries no word");
        await expect
          .poll(
            async () =>
              (await machineSetRows(sets)).map(
                (row) => `${row.name} ${row.machineDeployment} ${row.machineDeploymentIsLink} ${row.revision}`,
              ),
            viewTimeout,
          )
          .toEqual([`${name} ${HEALTHY_DEPLOYMENT.name} false ${revision.split(" ")[0]}`]);
        for (const cell of ["machine-deployment", "revision"]) {
          expect(await replicasTooltipOf(sets, MACHINE_SET_LIST, name, cell), `the tooltip of ${cell}`).toContain(
            heldBack("MachineDeployments"),
          );
        }
        await shot("machine-sets-machine-deployments-refused");
        return { page: sets, list: MACHINE_SET_LIST };
      });
    },
    stepTimeout,
  );

  it(
    "case 35: the MachineSets and the Machines refused in the namespace of healthy, its MachineDeployment keeps its counters and its Condition, its activity Unknown, never Idle, beside that of its conditions for the one of paused, and the sections Rollout and Machines of its details say what they could not read, with the message of the answer and the permission, and the filter by its Cluster keeps its row and its chip (SPEC-0009, P5, The states that are not the happy one; SPEC-0003, P1)",
    async () => {
      const { frame } = opened();
      const [sets, machines] = ["machinesets", "machines"].map((plural) => listPath(kindOf(plural), HEALTHY));

      await withReplicasAccess(MACHINE_DEPLOYMENTS_ACCESSES.setsAndMachinesRefused, async () => {
        const page = await openMachineDeploymentsPage(frame);

        await selectNamespaces(frame, MACHINE_DEPLOYMENT_NAMESPACES);
        for (const [id, path, permission] of [
          ["capi-notice-kind-MachineSet", sets, "get, list and watch on machinesets of cluster.x-k8s.io"],
          ["capi-notice-kind-Machine", machines, "get, list and watch on machines of cluster.x-k8s.io"],
        ]) {
          const notice = await replicasNotice(page, MACHINE_DEPLOYMENT_LIST, id);

          expect(notice).toContain(refusalMessage(path));
          expect(notice).toContain(permission);
          expect(notice).toContain("their activities read Unknown where their Machines count, never Idle");
        }

        // The counters and the Condition of the files, whatever is refused; one load reads the two namespaces and holds
        // both back when it fails (SPEC-0004, P25), so the Machines of paused are not given either, and its Paused,
        // which comes from its own condition, stands beside Unknown.
        const expected = [
          [HEALTHY_DEPLOYMENT, "Unknown"],
          [PAUSED_DEPLOYMENT, "Paused, Unknown"],
        ] as const;

        await expect
          .poll(
            async () =>
              (await machineDeploymentRows(page))
                .map(
                  (row) =>
                    `${row.name} ${row.replicas} ${row.upToDate} ${row.health}: ${row.activities.map(({ word }) => word).join(", ")}`,
                )
                .sort(),
            viewTimeout,
          )
          .toEqual(
            expected
              .map(([deployment, activities]) => {
                const [, , replicas, upToDate, , , health] = expectedReplicas(MACHINE_DEPLOYMENT_ROWS, deployment);

                return `${deployment.name} ${replicas} ${upToDate} ${health.split(" ")[0]}: ${activities}`;
              })
              .sort(),
          );

        const view = await replicaDetailsByAddress(MACHINE_DEPLOYMENT_LIST, HEALTHY_DEPLOYMENT);

        for (const [section, unread] of [
          ["capi-machine-deployment-section-rollout", "capi-machine-deployment-sets-unread"],
          ["capi-machine-deployment-section-machines", "capi-machine-deployment-machines-unread"],
        ]) {
          const words = (await view.getByTestId(section).textContent()) ?? "";

          expect((await view.getByTestId(unread).textContent())?.trim(), unread).toMatch(/^Not read\./);
          // The Machines of a MachineDeployment are found through its MachineSets, so both rest on the read of these.
          expect(words, section).toContain(refusalMessage(sets));
          expect(words, section).toContain(readingTakes("machinesets"));
        }
        expect(await view.getByTestId("capi-details-notes").textContent()).toContain(MACHINES_NOT_GIVEN);
        await shot("machine-deployments-machine-sets-refused");
        await closeReplicaDetails(frame, MACHINE_DEPLOYMENT_LIST);
        await expectFilteredByCluster(MACHINE_DEPLOYMENT_LIST, HEALTHY_DEPLOYMENT, "capi-notice-kind-MachineSet");
        // The case ends on the page with no filter, whose words in `default` are those of no object.
        return { page: await openMachineDeploymentsPage(frame), list: MACHINE_DEPLOYMENT_LIST };
      });
    },
    stepTimeout,
  );

  it(
    "case 65: an identity that reads everything and may patch nothing: the confirmations of Restart rollout and of Pause rollouts name the permission, the button of each stays off, and no PATCH is sent (SPEC-0020, scenario 7, P10; SPEC-0019, scenario 5, P8)",
    async () => {
      const { session, frame } = opened();
      const recorder = recordRequests(session.window);
      const { namespace, name } = RESTARTED_DEPLOYMENT;
      const readsAlone = grantedWhole(MACHINE_DEPLOYMENTS_ACCESSES.clustersRefused, MACHINE_DEPLOYMENT_NAMESPACES);

      try {
        await withReplicasAccess(readsAlone, async () => {
          const page = await openMachineDeploymentsPage(frame);

          await selectNamespaces(frame, [namespace]);
          await replicaRow(page, MACHINE_DEPLOYMENT_LIST, name);
          await restartWithoutPermission(
            { frame, recorder, kubectl: cluster.kubectl },
            { kind: "MachineDeployment", namespace, name },
          );
          await rolloutsWithoutPermission({ frame, recorder, kubectl: cluster.kubectl }, { namespace, name });
          await closeReplicaDetails(frame, MACHINE_DEPLOYMENT_LIST);
          return { page, list: MACHINE_DEPLOYMENT_LIST };
        });
      } finally {
        recorder.stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 36: the Clusters refused in the namespace of healthy, the Cluster is text on the pages of the MachineDeployments and of the MachineSets, the row Desired of the MachineDeployment, which a topology manages, says Not read., and its KubeadmConfigTemplate is text, with why, the message of the answer and the permission, and the filter by the Cluster keeps the row of the MachineSet and its chip (SPEC-0009, P5, P8, P11)",
    async () => {
      const { frame } = opened();
      const refused = listPath(CLUSTERS, HEALTHY);
      const { name, cluster, desired, bootstrap } = HEALTHY_DEPLOYMENT;

      await withReplicasAccess(MACHINE_DEPLOYMENTS_ACCESSES.clustersRefused, async () => {
        const page = await openMachineDeploymentsPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        const notice = await replicasNotice(page, MACHINE_DEPLOYMENT_LIST, "capi-notice-kind-Cluster");

        expect(notice).toContain(refusalMessage(refused));
        expect(notice).toContain("the Cluster column is text");
        await expect
          .poll(
            async () =>
              (await machineDeploymentRows(page)).map((row) => `${row.name} ${row.cluster} ${row.clusterIsLink}`),
            viewTimeout,
          )
          .toEqual([`${name} ${cluster} false`]);

        const tooltip = await replicasTooltipOf(page, MACHINE_DEPLOYMENT_LIST, name, "replicas");

        expect(tooltip).toContain(`Desired: ${desired} Machines, Not read.`);
        expect(tooltip).toContain(heldBack("Clusters"));

        const view = await replicaDetailsByAddress(MACHINE_DEPLOYMENT_LIST, HEALTHY_DEPLOYMENT);
        const reference = view.getByTestId("capi-machine-deployment-bootstrap-reference");
        const template = (await view.getByTestId("capi-machine-deployment-section-template").textContent()) ?? "";

        expect(await desiredBesideButton(view.getByTestId("capi-machine-deployment-counter-desired"))).toEqual({
          words: `${desired} Machines, Not read.`,
          why: SCALE_OFF_CLUSTER_NOT_READ,
        });
        // The topology that this Cluster may have can set the date, so the button of the rollout is off and says so.
        await expectRestartOffWithNoCluster(view);
        expect((await reference.textContent())?.trim()).toBe(`KubeadmConfigTemplate ${bootstrap}`);
        expect(await reference.locator("a, [data-capi-opens]").count(), "the links of the bootstrap template").toBe(0);
        expect(
          (await view.getByTestId("capi-machine-deployment-bootstrap-reference-unread").textContent())?.trim(),
        ).toMatch(/^It opens in the tree of its Cluster, which the view does not know\./);
        expect(template).toContain(refusalMessage(refused));
        expect(template).toContain(readingTakes("clusters"));
        await shot("machine-deployments-clusters-refused");
        await closeReplicaDetails(frame, MACHINE_DEPLOYMENT_LIST);

        const sets = await openMachineSetsPage(frame);
        const ofSets = await replicasNotice(sets, MACHINE_SET_LIST, "capi-notice-kind-Cluster");

        expect(ofSets).toContain(refusalMessage(refused));
        expect(ofSets).toContain("the Cluster column is text");
        await expect
          .poll(
            async () => (await machineSetRows(sets)).map((row) => `${row.name} ${row.cluster} ${row.clusterIsLink}`),
            viewTimeout,
          )
          .toEqual([`${HEALTHY_MACHINE_SET.name} ${HEALTHY_MACHINE_SET.cluster} false`]);
        await expectFilteredByCluster(MACHINE_SET_LIST, HEALTHY_MACHINE_SET, "capi-notice-kind-Cluster");
        return { page: await openMachineSetsPage(frame), list: MACHINE_SET_LIST };
      });
    },
    stepTimeout,
  );

  it(
    "case 63: an identity that reads everything and may patch nothing: the confirmation of Scale says so before a request and its button stays off; and when the question about the permission has no answer, the one PATCH is refused, its message is shown once, and the object is as it was (SPEC-0018, scenario 5, G6, G7)",
    async () => {
      const { session, frame } = opened();
      const recorder = recordRequests(session.window);
      const { namespace, name, desired } = PLAIN_DEPLOYMENT;
      const target = { kind: "MachineDeployment", namespace, name } as const;
      const object = () =>
        JSON.parse(
          cluster.kubectl([
            ...["get", "machinedeployments.v1beta2.cluster.x-k8s.io", name],
            ...["--namespace", namespace, "--output", "json"],
          ]),
        ) as KubeObject;
      const before = object();
      const readsAlone = grantedWhole(MACHINE_DEPLOYMENTS_ACCESSES.clustersRefused, MACHINE_DEPLOYMENT_NAMESPACES);

      try {
        await withReplicasAccess(readsAlone, async () => {
          const page = await openMachineDeploymentsPage(frame);

          await selectNamespaces(frame, [namespace]);
          await replicaRow(page, MACHINE_DEPLOYMENT_LIST, name);

          const view = await replicaDetailsByAddress(MACHINE_DEPLOYMENT_LIST, PLAIN_DEPLOYMENT);
          const from = Date.now();
          const asked = await openScale(frame, view);

          await asked.getByTestId(SCALE_FIELD).fill(String(desired + 1));
          expect(await untilState(asked, "not-allowed")).toBe(
            `Your account may not patch machinedeployments in the namespace ${namespace}.`,
          );
          expect(await asked.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may not patch").toBe(false);
          await cancel(asked);
          await untilQuiet(recorder, from);
          expect(namedWrites(requestsBetween(recorder.requests(), from))).toEqual([reviewOf(target)]);

          // The question held past its five seconds: nobody knows, and the button is on, since the cluster decides.
          const second = Date.now();
          const held = await holdRequest(session, frame, { method: "POST", path: ACCESS_REVIEWS, at: "sent" });
          const answered = session.writeAnswersLeftOut().length;
          const end = session.expectWriteAnswers([
            { frameHost: new URL(frame.url()).host, method: "PATCH", path: pathOf(target), status: "403" },
          ]);

          try {
            const dialog = await openScale(frame, view);

            await held.arrived();
            await dialog.getByTestId(SCALE_FIELD).fill(String(desired + 1));
            await untilState(dialog, "ready");
            await confirm(dialog, `Scale to ${desired + 1}`);

            const said = await untilState(dialog, "refused");

            expect(said).toContain("The API server refused this. Nothing was written.");
            expect(said.split('cannot patch resource "machinedeployments"').length - 1, "the message, once").toBe(1);
            expect(await notificationsOf(frame), "the notifications of a refusal").toEqual([]);
            await cancel(dialog);
            await untilQuiet(recorder, second);
            expect(namedWrites(requestsBetween(recorder.requests(), second))).toEqual([
              reviewOf(target),
              scaleOf(target, String(before.metadata.uid), desired, desired + 1),
            ]);
            expect(session.writeAnswersLeftOut().length - answered, "the refusals left out of the errors").toBe(1);
          } finally {
            await held.end();
            end();
          }
          expect(object().metadata.resourceVersion, "the version of the object").toBe(before.metadata.resourceVersion);
          await closeReplicaDetails(frame, MACHINE_DEPLOYMENT_LIST);
          return { page, list: MACHINE_DEPLOYMENT_LIST };
        });
      } finally {
        recorder.stop();
      }
    },
    stepTimeout,
  );

  restrictedPauseCase({
    opened,
    kubectl: cluster.kubectl,
    namespace: HEALTHY,
    cluster: HEALTHY_CLUSTER,
    ready: () => startStep(grantedWhole(CLUSTERS_IN_HEALTHY), { reload: true }),
    dialog: { confirm, cancel, untilState, notificationsOf },
    step: async (run) => {
      const { session } = opened();
      const recorder = recordRequests(session.window);
      const from = Date.now();

      try {
        const expected = await run();

        await untilQuiet(recorder, from);
        expect(namedWrites(requestsBetween(recorder.requests(), from))).toEqual(expected);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        recorder.stop();
      }
    },
  });

  // The access of a case of the page of the control planes, or, with TEST_PLANT_CONTROL_PLANES_GRANTED, the same with
  // nothing refused, so that the first wait of the case for what a refusal shows ends with its words.
  function plantedForControlPlanes(access: Access): Access {
    return process.env.TEST_PLANT_CONTROL_PLANES_GRANTED ? grantedWhole(access, CONTROL_PLANE_NAMESPACES) : access;
  }

  function expectControlPlaneRefusals(access: Access): () => void {
    return expectRefusals(refusedLists(access, CONTROL_PLANE_NAMESPACES, CONTROL_PLANES_PAGE_KINDS), {
      page: CONTROL_PLANES_ADDRESS,
    });
  }

  // The page of the control planes in `default` alone, which holds none, with the words of the Empty state and no notice,
  // before the frame leaves it.
  async function settleControlPlanes(page: Locator) {
    await selectNamespaces(opened().frame, ["default"]);
    await until(
      "the page of the control planes in default to say that it holds none, with no notice",
      async () =>
        (await page.getByTestId("capi-control-planes-empty").count()) === 1 &&
        (await machineNotices(page)).length === 0,
    );
  }

  // The rows of the list, each by what a case reads of it, sorted; none while the list draws none, since the reader of
  // every row waits for the first.
  async function controlPlanesRead(page: Locator, read: (row: ReadControlPlaneRow) => string): Promise<string[]> {
    if ((await rowsOfList(page, CONTROL_PLANE_LIST).count()) === 0) return [];
    return (await controlPlaneRows(page)).map((row) => `${row.namespace}/${row.name} ${read(row)}`.trim()).sort();
  }

  const controlPlaneNames = (page: Locator) => controlPlanesRead(page, () => "");
  const fullNameOf = ({ namespace, name }: ControlPlaneOfFiles) => `${namespace}/${name}`;

  // The ids of the notices of the page that name a permission, each once.
  async function noticesOf(page: Locator, permission: string): Promise<string[]> {
    return (await machineNotices(page)).filter((notice) => notice.text.includes(permission)).map((notice) => notice.id);
  }

  // The details of a control plane over its page, opened by their address, once no section shows a spinner.
  async function controlPlaneDetailsByAddress(plane: ControlPlaneOfFiles): Promise<Locator> {
    const { frame } = opened();

    await openControlPlanesPage(frame, { details: controlPlaneAddressOf(plane) });
    return controlPlaneDetailsOf(frame, plane);
  }

  // The lines of the words that the drawer shows in the place of an object that could not be read, once it shows them.
  async function unreadLines(what: string): Promise<string[]> {
    const unread = controlPlaneDrawer(opened().frame).getByTestId("capi-details-unread");

    await until(`the details to say that ${what} could not be read`, async () => (await unread.count()) === 1);
    return unread
      .locator("> *")
      .evaluateAll((lines) => lines.map((line) => (line.textContent ?? "").replace(/\s+/g, " ").trim()));
  }

  // Closes the details of a control plane or of a template by the close icon of their drawer.
  async function closeControlPlaneDetails() {
    const drawer = controlPlaneDrawer(opened().frame);

    await drawer.getByTestId("capi-control-plane-details-close").click();
    await drawer.waitFor({ state: "detached", ...viewTimeout });
  }

  it(
    "case 39: the Clusters refused in the namespace of healthy, the page of the control planes says it once, with the message of the answer, the permission and what it cannot find, and the KubeadmControlPlane there stays with its Cluster as text and why, as that of paused, read by the same load, until the filter selects its namespace alone (SPEC-0011, P1, P2; SPEC-0004, P25)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForControlPlanes(CONTROL_PLANES_ACCESSES.clustersRefused);
      const refused = listPath(CLUSTERS, HEALTHY);
      const stop = expectControlPlaneRefusals(access);
      const noticeId = "capi-notice-list-partial-cluster-x-k8s-io-Cluster";
      const clusters = (page: Locator) =>
        controlPlanesRead(page, (row) => `${row.cluster} ${row.clusterIsLink ? "a link" : "text"}`);

      try {
        await startStep(access, { reload: true });

        const page = await openControlPlanesPage(frame);

        await selectNamespaces(frame, CONTROL_PLANE_NAMESPACES);

        const notice = page.getByTestId(noticeId);

        await until(
          "the notice of the Clusters refused over the list of the control planes",
          async () => (await notice.count()) === 1,
        );
        // One load reads the two namespaces, and the store of the host names none in a failure: both are held back.
        await expect
          .poll(() => clusters(page), viewTimeout)
          .toEqual(
            [
              `${fullNameOf(HEALTHY_CONTROL_PLANE)} ${HEALTHY_CLUSTER} text`,
              `${fullNameOf(PAUSED_CONTROL_PLANE)} ${PAUSED_CLUSTER} text`,
            ].sort(),
          );

        const said = (await notice.textContent()) ?? "";

        expect(said).toContain("The Clusters could not all be read");
        expect(said).toContain(refusalMessage(refused));
        expect(said).toContain("get, list and watch on clusters of cluster.x-k8s.io");
        expect(said).toContain(CONTROL_PLANES_WITHOUT_CLUSTERS);
        expect(await noticesOf(page, "clusters of cluster.x-k8s.io")).toEqual([noticeId]);

        const cell = page
          .locator(`.TableRow:has([data-capi-control-plane="${controlPlaneAddressOf(HEALTHY_CONTROL_PLANE)}"])`)
          .getByTestId("capi-control-plane-cluster");

        expect(await tooltipLines(frame, session.window, cell)).toContain(CLUSTERS_HELD);
        await shot("control-planes-clusters-refused");

        // A load of the namespace of paused alone ends well, and links the Cluster of its control plane.
        await selectNamespaces(frame, [PAUSED]);
        await expect
          .poll(() => clusters(page), viewTimeout)
          .toEqual([`${fullNameOf(PAUSED_CONTROL_PLANE)} ${PAUSED_CLUSTER} a link`]);
        await settleControlPlanes(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 40: the KubeadmControlPlanes refused in the namespace of healthy, the page of the control planes says it once, over the row of paused and in the place of the rows with healthy alone, with the message of the answer and the permission (SPEC-0011, P1, The states that are not the happy one)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForControlPlanes(CONTROL_PLANES_ACCESSES.controlPlanesRefused);
      const refused = listPath(KUBEADM_CONTROL_PLANES, HEALTHY);
      const stop = expectControlPlaneRefusals(access);
      const idOf = (state: "partial" | "restricted") =>
        `capi-notice-list-${state}-controlplane-cluster-x-k8s-io-KubeadmControlPlane`;
      const permission = "kubeadmcontrolplanes of controlplane.cluster.x-k8s.io";

      try {
        await startStep(access, { reload: true });

        const page = await openControlPlanesPage(frame);

        await selectNamespaces(frame, CONTROL_PLANE_NAMESPACES);
        await until(
          "the notice of the KubeadmControlPlanes refused over the list of the control planes",
          async () => (await page.getByTestId(idOf("partial")).count()) === 1,
        );
        await expect.poll(() => controlPlaneNames(page), viewTimeout).toEqual([fullNameOf(PAUSED_CONTROL_PLANE)]);

        const partial = (await page.getByTestId(idOf("partial")).textContent()) ?? "";

        expect(partial).toContain("The KubeadmControlPlanes could not all be read");
        expect(partial).toContain(refusalMessage(refused));
        expect(partial).toContain(CONTROL_PLANES_LIST_PERMISSION);
        expect(partial).toContain(CONTROL_PLANES_UNREAD);
        expect(await noticesOf(page, permission)).toEqual([idOf("partial")]);
        await shot("control-planes-partial");

        await selectNamespaces(frame, [HEALTHY]);
        await until(
          "the notice of the KubeadmControlPlanes refused in the place of the rows of the control planes",
          async () => (await page.getByTestId(idOf("restricted")).count()) === 1,
        );

        const restricted = (await page.getByTestId(idOf("restricted")).textContent()) ?? "";

        expect(restricted).toContain(
          "You may not list the KubeadmControlPlanes of the namespaces that the filter selects",
        );
        expect(restricted).toContain(refusalMessage(refused));
        expect(restricted).toContain(CONTROL_PLANES_LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-control-planes-not-counted").waitFor(viewTimeout);
        expect(await controlPlaneNames(page)).toEqual([]);
        expect(await page.getByTestId("capi-control-planes-empty").count()).toBe(0);
        expect(await noticesOf(page, permission)).toEqual([idOf("restricted")]);
        await shot("control-planes-restricted");
        await settleControlPlanes(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 41: the Machines refused in the namespace of healthy, its control plane reads Unknown for its Activity, never Idle, and its details say Not read. for its Machines, those not up to date, the pending remediation and the certificates of its members, each with the message of the answer and the permission (SPEC-0011, P9, P10, P12)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForControlPlanes(CONTROL_PLANES_ACCESSES.machinesRefused);
      const refused = listPath(MACHINES, HEALTHY);
      const stop = expectControlPlaneRefusals(access);

      try {
        await startStep(access, { reload: true });

        const page = await openControlPlanesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        const notice = page.getByTestId("capi-notice-kind-Machine");

        await until(
          "the notice of the Machines refused over the list of the control planes",
          async () => (await notice.count()) === 1,
        );

        const said = (await notice.textContent()) ?? "";
        const message = refusalMessage(refused);

        expect(said).toContain(message);
        expect(said).toContain(MACHINES_PERMISSION);
        expect(said).toContain("the control planes of those namespaces are evaluated without them");
        await expect
          .poll(() => controlPlanesRead(page, (row) => row.activities.map(({ word }) => word).join(", ")), viewTimeout)
          .toEqual([`${fullNameOf(HEALTHY_CONTROL_PLANE)} Unknown`]);
        await shot("control-planes-machines-refused");

        const view = await controlPlaneDetailsByAddress(HEALTHY_CONTROL_PLANE);

        for (const [section, row, unread] of [
          ["members", "machine-count", "machines-unread"],
          ["rollout", "not-up-to-date", "not-up-to-date-unread"],
          ["remediation", "remediation-pending", "remediation-pending-unread"],
          ["certificates", "certificates-members", "certificates-members-unread"],
        ]) {
          const shown = view
            .getByTestId(`capi-control-plane-section-${section}`)
            .getByTestId(`capi-control-plane-${row}`);

          await until(
            `the section ${section} to say that the Machines were not read`,
            async () => (await shown.getByTestId(`capi-control-plane-${unread}`).count()) === 1,
          );
          expect(
            (await shown.getByTestId(`capi-control-plane-${unread}`).textContent())?.trim(),
            `the section ${section}`,
          ).toMatch(/^Not read\./);

          const text = (await shown.textContent()) ?? "";

          expect(text, `the section ${section}`).toContain(message);
          expect(text, `the section ${section}`).toContain(MACHINES_IN_THAT_NAMESPACE);
        }
        // No member is drawn, since none was read.
        expect(await view.getByTestId("capi-control-plane-member").count()).toBe(0);
        await shot("control-planes-details-machines-refused");
        await closeControlPlaneDetails();
        await settleControlPlanes(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 42: the get of the KubeadmControlPlaneTemplates refused in the namespace of healthy, the row Made from of its control plane still opens its template, whose details say that it could not be read, with the message of the answer and the permission, and nothing else (SPEC-0011, P13)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForControlPlanes(CONTROL_PLANES_ACCESSES.templateRefused);
      const { template } = HEALTHY_CONTROL_PLANE;

      if (template === undefined) throw new Error("The control plane of healthy names no template in its files");

      // The template by its name alone: a list of the kind, which the page never asks for, is an error of the case.
      const refused = `${listPath(CONTROL_PLANE_TEMPLATE, HEALTHY)}/${template}`;
      const stop = expectRefusals([refused], { page: CONTROL_PLANES_ADDRESS });

      try {
        await startStep(access, { reload: true });

        const page = await openControlPlanesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        const view = await controlPlaneDetailsByAddress(HEALTHY_CONTROL_PLANE);
        const madeFrom = view.getByTestId("capi-control-plane-place-made-from").locator("button");

        expect((await madeFrom.textContent())?.trim()).toBe(`KubeadmControlPlaneTemplate ${template}`);
        await madeFrom.click();

        const drawer = controlPlaneDrawer(frame);

        await until(
          `the details titled for the KubeadmControlPlaneTemplate ${template}`,
          async () => (await titleOf(drawer)) === `KubeadmControlPlaneTemplate: ${template}`,
        );
        expect(await unreadLines(`the KubeadmControlPlaneTemplate ${template}`)).toEqual([
          `The KubeadmControlPlaneTemplate ${template} of the namespace ${HEALTHY} could not be read.`,
          refusalMessage(refused),
          CONTROL_PLANE_TEMPLATE_PERMISSION,
        ]);
        // Neither a section of the template nor one of the control plane under it.
        expect(await drawer.getByTestId(CONTROL_PLANE_TEMPLATE_VIEW).count()).toBe(0);
        expect(await drawer.locator('[data-testid*="-section-"]').count()).toBe(0);
        await shot("control-planes-template-refused");
        await closeControlPlaneDetails();
        await settleControlPlanes(page);
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 48: the ClusterResourceSetBindings refused in the namespace of healthy, the details of its ClusterResourceSet say that its Cluster was not read, with the permission, and the section Add-ons of that Cluster has a door with no number (SPEC-0014, P3, P5)",
    async () => {
      const { frame } = opened();
      const refused = listPath(kindOf("clusterresourcesetbindings"), HEALTHY);
      // The page of the Clusters reads the two kinds of the section Add-ons too.
      const stop = expectRefusals([refused], { page: PAGE });

      try {
        await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.bindingsRefused, [refused], async (page) => {
          await noticeWords(page, "capi-notice-kind-ClusterResourceSetBinding");

          const { read, tables } = await detailsOfHealthySet();

          expect(read.sections).toEqual(CLUSTER_RESOURCE_SET_SECTIONS);
          // The Cluster that the set selects now, whose name still opens it, with nothing of what was applied: no count,
          // no line of a resource and no count beside one.
          expect(
            tables.clusters.map(({ name, reached, applied, lastTry, lines }) => [
              name,
              reached,
              applied,
              lastTry,
              lines,
            ]),
          ).toEqual([[HEALTHY_CLUSTER, "Selected", "not read", "N/A", []]]);
          expect(tables.unread).toMatch(/^ClusterResourceSetBindings: /);
          expect(tables.unread).toContain(BINDINGS_READING);
          expect(tables.resources.filter(({ text }) => text.includes("applied to"))).toEqual([]);
          await shot("cluster-resource-set-details-bindings-refused");

          // The section Add-ons of the Cluster: the door, whose number would be that of what could be read.
          await navigateCluster(frame, `${PAGE}?${new URLSearchParams({ details: `${HEALTHY}/${HEALTHY_CLUSTER}` })}`);

          const details = frame.getByTestId("capi-cluster-details");
          const door = details.getByTestId(ADD_ONS_SECTION).getByTestId(ADD_ONS_DOOR);

          await noticeWords(frame.getByTestId("capi-clusters-page"), "capi-notice-kind-ClusterResourceSetBinding");
          await door.waitFor(viewTimeout);
          expect((await door.textContent())?.trim()).toBe("ClusterResourceSets");
          expect(await door.getAttribute("data-capi-opens")).toBe(
            `cluster-resource-sets:${HEALTHY}/${HEALTHY_CLUSTER}`,
          );
          await closeDetails(details);
        });
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 49: the Clusters refused in the namespace of healthy, the details of its ClusterResourceSet name the Cluster of its binding as text, Not known, with the permission, and no Cluster not selected (SPEC-0014, P5)",
    async () => {
      const refused = listPath(CLUSTERS, HEALTHY);

      await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.clustersRefused, [refused], async (page) => {
        await noticeWords(page, "capi-notice-kind-Cluster");

        const { read, tables } = await detailsOfHealthySet();

        expect(read.sections).toEqual(CLUSTER_RESOURCE_SET_SECTIONS);
        // What the binding records stays, with its line and its time.
        expect(
          tables.clusters.map(({ name, reached, applied, opens, lines }) => [
            name,
            reached,
            applied,
            opens,
            lines.length,
          ]),
        ).toEqual([[HEALTHY_CLUSTER, "Not known", "1 of 1", [], 1]]);
        expect(tables.unread).toMatch(/^Clusters: /);
        expect(tables.unread).toContain(CLUSTERS_READING);
        expect(tables.notSelected).toBeNull();
        expect(tables.none).toBeNull();
        expect(tables.resources.filter(({ text }) => text.includes("applied to"))).toEqual([]);
        await shot("cluster-resource-set-details-clusters-refused");
      });
    },
    stepTimeout,
  );

  it(
    "case 50: with the filter on the namespace of paused alone, the address of the ClusterResourceSet of healthy opens its details in full, over the row of paused, from reads of its one namespace (SPEC-0014, P4)",
    async () => {
      const { session, frame } = opened();
      const expected = expectedClusterResourceSets(
        readFixtureSet(path.join(repository, FIXTURES_FOLDER, "healthy")),
      ).find((set) => `${set.namespace}/${set.name}` === HEALTHY_SET);

      if (expected === undefined) throw new Error(`The fixtures of healthy hold no ClusterResourceSet ${HEALTHY_SET}`);
      await withSetsAccess(CLUSTER_RESOURCE_SETS_ACCESSES.nothingRefused, [], async (page) => {
        await selectNamespaces(
          frame,
          process.env.TEST_PLANT_CLUSTER_RESOURCE_SETS_IN_FILTER ? [HEALTHY, PAUSED] : [PAUSED],
        );
        await expect.poll(() => clusterResourceSetAddresses(page), viewTimeout).toEqual([PAUSED_SET]);

        const recorder = recordRequests(session.window);

        try {
          const from = Date.now();
          const { read, tables } = await detailsOfHealthySet();

          expect(setDetailsProblems(read, expected)).toEqual([]);
          // The times of the fixtures are those of their apply, which this session does not know: less than a day ago.
          expect(setTablesProblems(tables, expected, 24 * 3600)).toEqual([]);
          expect(await clusterResourceSetAddresses(page), "the rows of the page under the details").toEqual([
            PAUSED_SET,
          ]);

          // The lists of the kinds of Cluster API since the address, by their namespace, without the inventory of
          // clusterctl and the kinds of the operator, which the read of the providers takes over the whole cluster: the
          // three that the details need in the namespace of the set, and none over the whole cluster.
          const lists = (await untilQuiet(recorder, from)).flatMap(({ url }) => {
            const found =
              /\/apis\/(?!(?:clusterctl|operator)\.)(?:[a-z]+\.)*cluster\.x-k8s\.io\/[^/]+\/(?:namespaces\/([^/]+)\/)?([a-z]+)$/.exec(
                new URL(url).pathname,
              );

            return found === null ? [] : [{ namespace: found[1] ?? "every namespace", plural: found[2] }];
          });
          const readIn = (namespace: string) => [
            ...new Set(lists.filter((each) => each.namespace === namespace).map((each) => each.plural)),
          ];

          expect(readIn(HEALTHY).sort(), `the kinds read in ${HEALTHY}`).toEqual(
            CLUSTER_RESOURCE_SETS_PAGE_KINDS.map((kind) => kind.plural).sort(),
          );
          expect(lists.filter(({ namespace }) => ![HEALTHY, PAUSED].includes(namespace))).toEqual([]);
        } finally {
          recorder.stop();
        }
        await shot("cluster-resource-set-details-outside-the-filter");
      });
    },
    stepTimeout,
  );

  // The cases of the pages of the health checks and of the drain rules (SPEC-0013, "The states that are not the happy
  // one"), with the accesses of `HEALTH_CHECKS_ACCESSES`, as those of the page of the ClusterResourceSets. With
  // TEST_PLANT_HEALTH_CHECKS_GRANTED each takes its access with nothing refused, so that its first notice never comes.
  async function withChecksAccess(
    list: ListKind,
    access: Access,
    refused: readonly string[],
    step: (page: Locator) => Promise<void>,
  ) {
    const { session, frame } = opened();
    const ofRules = list === DRAIN_RULE_LIST;
    const inScope = ofRules ? DRAIN_RULE_NAMESPACES : HEALTH_CHECK_NAMESPACES;
    const openList = () => (ofRules ? openDrainRulesPage(frame) : openHealthChecksPage(frame));
    const leftOutBefore = session.refusalsLeftOut().length;
    const planted = process.env.TEST_PLANT_HEALTH_CHECKS_GRANTED ? grantedWhole(access, inScope) : access;
    const stop = expectRefusals(
      refusedLists(planted, inScope, ofRules ? DRAIN_RULES_PAGE_KINDS : HEALTH_CHECKS_PAGE_KINDS),
      { page: ofRules ? DRAIN_RULES_ADDRESS : HEALTH_CHECKS_ADDRESS },
    );

    try {
      await startStep(planted, { reload: true });

      const page = await openList();

      await step(page);
      await openList();
      await selectNamespaces(frame, ["default"]);
      await until(
        `the page of the ${list.plural} in default to say that it holds none, with no notice`,
        async () =>
          (await page.getByTestId(`${list.pageTestId}-empty`).count()) === 1 &&
          (await machineNotices(page)).length === 0,
      );
      expectRefusalsSeen(refused, leftOutBefore);
      expect(await session.newErrors()).toEqual([]);
    } finally {
      stop();
    }
  }

  // The notices of a page that name the permission on a kind, by their test ids: a refusal is said once.
  const noticesOn = async (page: Locator, plural: string) =>
    (await machineNotices(page)).filter(({ text }) => text.includes(permissionOn(plural))).map(({ id }) => id);

  // The checks that the page lists, each by its address.
  const checksListed = async (page: Locator) =>
    (await healthCheckRows(page)).map(({ namespace, name }) => `${namespace}/${name}`).sort();

  // The sections of the details of an object of one of the two lists, opened by its address over the page.
  async function sectionsOfCheck(list: ListKind, address: string): Promise<Record<string, string>> {
    const { frame } = opened();
    const name = address.slice(address.indexOf("/") + 1);

    await (list === DRAIN_RULE_LIST ? openDrainRulesPage : openHealthChecksPage)(frame, { details: address });
    return readHealthCheckSections(await healthCheckDetailsOf(frame, list, name), list);
  }

  it(
    "case 51: the MachineHealthChecks refused in the namespace of healthy, the page of the health checks says it once, over the checks of paused and in the place of the rows with healthy alone, with the message of the answer and the permission (SPEC-0013, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(kindOf("machinehealthchecks"), HEALTHY);

      await withChecksAccess(HEALTH_CHECK_LIST, HEALTH_CHECKS_ACCESSES.checksRefused, [refused], async (page) => {
        await selectNamespaces(frame, [HEALTHY, PAUSED]);

        const partial = await noticeWords(page, "capi-notice-list-partial");

        await expect.poll(() => checksListed(page), viewTimeout).toEqual(PAUSED_CHECKS);
        expect(partial).toContain("The MachineHealthChecks could not all be read");
        expect(partial).toContain(refusalMessage(refused));
        expect(partial).toContain(HEALTH_CHECKS_LIST_PERMISSION);
        expect(await noticesOn(page, "machinehealthchecks")).toEqual(["capi-notice-list-partial"]);
        await shot("machine-health-checks-partial");

        await selectNamespaces(frame, [HEALTHY]);

        const restricted = await noticeWords(page, "capi-notice-list-restricted");

        expect(restricted).toContain(
          "You may not list the MachineHealthChecks of the namespaces that the filter selects",
        );
        expect(restricted).toContain(refusalMessage(refused));
        expect(restricted).toContain(HEALTH_CHECKS_LIST_PERMISSION);
        await page.locator(".header").getByTestId("capi-machine-health-checks-not-counted").waitFor(viewTimeout);
        expect(await rowsOfList(page, HEALTH_CHECK_LIST).count(), "the rows under the notice").toBe(0);
        expect(await noticesOn(page, "machinehealthchecks")).toEqual(["capi-notice-list-restricted"]);
        await shot("machine-health-checks-restricted");
      });
    },
    stepTimeout,
  );

  it(
    "case 52: the Machines refused in the namespace of healthy, each of its checks keeps its Targets and has Unhealthy N/A, and its details say that what rests on the Machines was not read, with the permission (SPEC-0013, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(MACHINES, HEALTHY);

      await withChecksAccess(HEALTH_CHECK_LIST, HEALTH_CHECKS_ACCESSES.machinesRefused, [refused], async (page) => {
        await selectNamespaces(frame, [HEALTHY]);
        expect(await noticeWords(page, "capi-notice-kind-Machine")).toContain(permissionOn("machines"));
        await expect.poll(() => checksListed(page), viewTimeout).toEqual(HEALTHY_CHECKS);
        // What the check wrote in its own status stays: the count of its targets, and whether it may remediate.
        for (const row of await healthCheckRows(page)) {
          expect(row.unhealthy, row.name).toBe("N/A");
          expect(row.targets, row.name).toMatch(/^\d+ of \d+ healthy$/);
          expect(row.remediation, row.name).toBe("Allowed");
        }
        expect(await noticesOn(page, "machines")).toEqual(["capi-notice-kind-Machine"]);
        await shot("machine-health-checks-machines-refused");

        const { targets, unhealthy } = await sectionsOfCheck(HEALTH_CHECK_LIST, HEALTHY_CHECKS[0]);

        for (const section of [targets, unhealthy]) {
          expect(section).toContain("Not read.");
          expect(section).toContain(permissionOn("machines"));
        }
        for (const row of ["Waiting", "Next", "Skipped", "Not yet in"]) expect(targets).toContain(`${row}Not read.`);
        await shot("machine-health-check-details-machines-refused");
        await closeHealthCheckDetails(frame, HEALTH_CHECK_LIST);
      });
    },
    stepTimeout,
  );

  it(
    "case 53: the Clusters refused in the namespace of healthy, the Cluster of each of its checks is text, and its details say that what holds a remediation back is not all known (SPEC-0013, P5, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(CLUSTERS, HEALTHY);

      await withChecksAccess(HEALTH_CHECK_LIST, HEALTH_CHECKS_ACCESSES.clustersRefused, [refused], async (page) => {
        await selectNamespaces(frame, [HEALTHY]);
        expect(await noticeWords(page, "capi-notice-kind-Cluster")).toContain(permissionOn("clusters"));
        await expect.poll(() => checksListed(page), viewTimeout).toEqual(HEALTHY_CHECKS);
        expect((await healthCheckRows(page)).map(({ cluster, clusterIsLink }) => [cluster, clusterIsLink])).toEqual(
          HEALTHY_CHECKS.map(() => [HEALTHY_CLUSTER, false]),
        );

        const { place, remediation } = await sectionsOfCheck(HEALTH_CHECK_LIST, HEALTHY_CHECKS[0]);

        expect(place).toContain(`${HEALTHY_CLUSTER}Not read.`);
        expect(place).toContain(permissionOn("clusters"));
        expect(remediation).toContain(REMEDIATION_NOT_KNOWN);
        await shot("machine-health-check-details-clusters-refused");
        await closeHealthCheckDetails(frame, HEALTH_CHECK_LIST);
      });
    },
    stepTimeout,
  );

  it(
    "case 54: the MachineDrainRules refused in the namespace of health-check-states, the page of the drain rules says it once, over the rule of no-status, and the row Drain rules of a Machine of that namespace says that they were not read, with the permission (SPEC-0013, P12, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(MACHINE_DRAIN_RULES, RULES);
      // The page of the Machines reads the rules for the details of a Machine (P13).
      const stop = expectRefusals([refused], { page: MACHINES_ADDRESS });

      try {
        await withChecksAccess(DRAIN_RULE_LIST, HEALTH_CHECKS_ACCESSES.rulesRefused, [refused], async (page) => {
          await selectNamespaces(frame, [RULES, NO_STATUS]);

          const partial = await noticeWords(page, "capi-notice-list-partial");

          await expect
            .poll(
              async () => (await drainRuleRows(page)).map(({ namespace, name }) => `${namespace}/${name}`),
              viewTimeout,
            )
            .toEqual(RULES_OF_NO_STATUS);
          expect(partial).toContain("The MachineDrainRules could not all be read");
          expect(partial).toContain(refusalMessage(refused));
          expect(partial).toContain(DRAIN_RULES_LIST_PERMISSION);
          expect(await noticesOn(page, "machinedrainrules")).toEqual(["capi-notice-list-partial"]);
          await shot("machine-drain-rules-partial");

          // A Machine that two of the rules select, with the filter on its namespace alone.
          const machine = workerOf("bk4zt");

          await selectNamespaces(frame, [RULES]);

          const machines = await openMachinesPage(frame, { details: `${RULES}/${machine}` });
          const row = (await machineDetailsOf(frame, machine)).getByTestId("capi-machine-place-drain-rules");

          await expect.poll(async () => (await row.textContent()) ?? "", viewTimeout).toContain("Not read.");
          expect(await row.textContent()).toContain(permissionOn("machinedrainrules"));
          expect(await row.locator("[data-capi-opens]").count(), "the doors of the row").toBe(0);
          await shot("machine-details-drain-rules-refused");
          await closeMachineDetails();
          await settleMachines(machines);
        });
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 55: the Machines, then the Clusters, refused in the namespace of health-check-states, the cell Machines of a drain rule with a selector is a door with no number, and its row Applies to says what was not read, with the permission (SPEC-0013, P9, P10, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const ofTheNamespace = ({ machines }: { readonly machines: string }) => machines === "All of the namespace";

      for (const [access, kind, plural, notice] of [
        [HEALTH_CHECKS_ACCESSES.machinesOfRulesRefused, MACHINES, "machines", "capi-notice-kind-Machine"],
        [HEALTH_CHECKS_ACCESSES.clustersOfRulesRefused, CLUSTERS, "clusters", "capi-notice-kind-Cluster"],
      ] as const) {
        await withChecksAccess(DRAIN_RULE_LIST, access, [listPath(kind, RULES)], async (page) => {
          await selectNamespaces(frame, [RULES]);
          expect(await noticeWords(page, notice)).toContain(permissionOn(plural));

          const rows = await drainRuleRows(page);
          const skips = rows.find(({ namespace, name }) => `${namespace}/${name}` === SKIP_RULE);

          expect(rows.map(({ namespace, name }) => `${namespace}/${name}`)).toEqual(RULES_OF_STATES);
          expect([skips?.machines, skips?.opens]).toEqual(["Machines", `drain-rule:${SKIP_RULE}`]);
          // What the spec of a rule says alone stays.
          expect(rows.filter(ofTheNamespace).map(({ name }) => name)).toEqual(
            EXPECTED_DRAIN_RULES[CHECK_STATES].filter(ofTheNamespace).map(({ name }) => name),
          );
          await shot(`machine-drain-rules-${plural}-refused`);

          const { machines } = await sectionsOfCheck(DRAIN_RULE_LIST, SKIP_RULE);

          expect(machines).toContain("Applies toNot read.");
          expect(machines).toContain(permissionOn(plural));
          await shot(`machine-drain-rule-details-${plural}-refused`);
          await closeHealthCheckDetails(frame, DRAIN_RULE_LIST);
        });
      }
    },
    stepTimeout,
  );

  // The cases of the page of the IP addresses and of that of the runtime extensions (SPEC-0015, "Tests", the restricted
  // identity), with the accesses of `IP_ADDRESSES_ACCESSES` and of `RUNTIME_EXTENSIONS_ACCESSES`, as those of the page of
  // the ClusterResourceSets: each leaves out the refusals of what its page reads alone and ends in `default`. With
  // TEST_PLANT_IP_ADDRESSES_GRANTED, and for cases 61 and 62 with TEST_PLANT_RUNTIME_EXTENSIONS_GRANTED, each takes its
  // access with nothing refused, so that its first notice never comes.
  //
  // Starts a step of the page of the IP addresses with an access, in a frame loaded again, since each refuses a kind that
  // the frame of the step before read there, with the namespaces of `ip-addresses` and of `no-status` in the filter; and
  // ends it with the page in `default`, which holds no claim, with the words of the Empty state and no notice, and every
  // refusal seen.
  async function withIPAddressesAccess(
    access: Access,
    refused: readonly string[],
    step: (page: Locator) => Promise<void>,
  ) {
    const { session, frame } = opened();
    const leftOutBefore = session.refusalsLeftOut().length;
    const planted = process.env.TEST_PLANT_IP_ADDRESSES_GRANTED ? grantedWhole(access, IP_ADDRESS_NAMESPACES) : access;
    const stop = expectRefusals(refusedLists(planted, IP_ADDRESS_NAMESPACES, IP_ADDRESSES_PAGE_KINDS), {
      page: IP_ADDRESSES_ADDRESS,
    });

    try {
      await startStep(planted, { reload: true });

      const page = await openIPAddressesPage(frame);

      await selectNamespaces(frame, IP_ADDRESS_NAMESPACES);
      await step(page);
      await openIPAddressesPage(frame);
      await selectNamespaces(frame, ["default"]);
      await until(
        "the page of the IP addresses in default to say that it holds none, with no notice",
        async () =>
          (await page.getByTestId("capi-ip-addresses-empty").count()) === 1 &&
          (await machineNotices(page)).length === 0 &&
          (await unclaimedNotice(page)) === null,
      );
      expectRefusalsSeen(refused, leftOutBefore);
      expect(await session.newErrors()).toEqual([]);
    } finally {
      stop();
    }
  }

  // The row of the claim `fulfilled`, found by a search of its name, which leaves it at the top of the list whatever the
  // notices over it; the search, which the host keeps, is empty again once the step ends.
  async function withFulfilledRow(page: Locator, step: () => Promise<void>) {
    try {
      await rowBySearch(page, IP_ADDRESS_LIST, FULFILLED.name);
      await step();
    } finally {
      await searchList(page, "");
    }
  }

  // The lines of the tooltip of a cell of that row, in one text.
  async function tooltipOfFulfilled(page: Locator, column: string): Promise<string> {
    const { session, frame } = opened();

    return (
      await tooltipLines(frame, session.window, ipAddressCell(page, `${IP_ADDRESSES}/${FULFILLED.name}`, column))
    ).join("\n");
  }

  // The details of the claim `fulfilled` over the page, opened by their address, once no section shows a spinner.
  async function detailsOfFulfilled() {
    const { frame } = opened();
    const details = `${IP_ADDRESSES}/${FULFILLED.name}`;

    await openIPAddressesPage(frame, { details });

    const view = await ipAddressDetailsOf(frame, details);

    return { view, read: await readIPAddressSections(view, `the details of the claim ${details}`) };
  }

  it(
    "case 58: the IPAddressClaims refused in the namespace of ip-addresses, the page of the IP addresses says it once, over the claim of no-status, and in the place of the rows when both namespaces refuse them, with the message of the answer and the permission, and names no address as one with no claim (SPEC-0015, P9, The states that are not the happy one)",
    async () => {
      const [inAddresses, inNoStatus] = IP_ADDRESS_NAMESPACES.map((each) => listPath(kindOf("ipaddressclaims"), each));
      const said = async (page: Locator) =>
        (await machineNotices(page))
          .filter((notice) => notice.text.includes("ipaddressclaims of ipam.cluster.x-k8s.io"))
          .map((notice) => notice.id);

      await withIPAddressesAccess(IP_ADDRESSES_ACCESSES.claimsRefused, [inAddresses], async (page) => {
        const words = await noticeWords(page, "capi-notice-list-partial");

        expect(words).toContain("The IPAddressClaims could not all be read");
        expect(words).toContain(refusalMessage(inAddresses));
        expect(words).toContain(IP_ADDRESS_CLAIMS_LIST_PERMISSION);
        await expect.poll(() => ipAddressClaimAddresses(page), viewTimeout).toEqual([NO_STATUS_CLAIM]);
        expect(await said(page)).toEqual(["capi-notice-list-partial"]);
        // The addresses of ip-addresses were read and their claims were not, so none of them is said to have no claim.
        expect((await ipAddressRows(page)).map(({ name }) => name)).toHaveLength(1);
        expect(await unclaimedNotice(page)).toBeNull();
        await shot("ip-addresses-partial");
      });
      await withIPAddressesAccess(
        IP_ADDRESSES_ACCESSES.claimsRefusedInBoth,
        [inAddresses, inNoStatus],
        async (page) => {
          const words = await noticeWords(page, "capi-notice-list-restricted");

          expect(words).toContain("You may not list the IPAddressClaims of the namespaces that the filter selects");
          for (const each of [inAddresses, inNoStatus]) expect(words).toContain(refusalMessage(each));
          expect(words).toContain(IP_ADDRESS_CLAIMS_LIST_PERMISSION);
          await page.locator(".header").getByTestId("capi-ip-addresses-not-counted").waitFor(viewTimeout);
          expect(await ipAddressClaimAddresses(page)).toEqual([]);
          expect(await said(page)).toEqual(["capi-notice-list-restricted"]);
          expect(await unclaimedNotice(page)).toBeNull();
          await shot("ip-addresses-restricted");
        },
      );
    },
    stepTimeout,
  );

  it(
    "case 59: the IPAddresses refused in the namespace of ip-addresses, the page keeps its claims with their Address N/A, not read, with the permission, and no notice of the addresses with no claim, and the section Address of the details says the same (SPEC-0015, P2, P7, P9)",
    async () => {
      const refused = listPath(kindOf("ipaddresses"), IP_ADDRESSES);

      await withIPAddressesAccess(IP_ADDRESSES_ACCESSES.addressesRefused, [refused], async (page) => {
        const words = await noticeWords(page, "capi-notice-kind-IPAddress");

        expect(words).toContain("The IPAddresses could not all be read");
        expect(words).toContain(refusalMessage(refused));
        expect(words).toContain(IP_ADDRESSES_READING);
        expect(words).toContain("the page cannot tell which addresses of those namespaces have no claim");
        await expect
          .poll(async () => (await ipAddressRows(page)).map((row) => `${row.name} ${row.address}`).sort(), viewTimeout)
          .toEqual([...IP_ADDRESS_CLAIM_NAMES, NO_STATUS_CLAIM_NAME].map((name) => `${name} N/A`).sort());
        expect(await unclaimedNotice(page)).toBeNull();
        await shot("ip-addresses-addresses-refused");
        await withFulfilledRow(page, async () => {
          const why = await tooltipOfFulfilled(page, "address");

          expect(why).toContain("Not read.");
          expect(why).toContain(IP_ADDRESSES_READING);
        });

        const { view, read } = await detailsOfFulfilled();

        expect(read.sections).toContain("address");
        expect((await view.getByTestId("capi-ip-address-claim-address-none").textContent())?.trim()).toBe("Not read.");
        expect(read.texts.address).toContain(refusalMessage(refused));
        expect(read.texts.address).toContain(inTheDetails(IP_ADDRESSES_READING));
        await shot("ip-address-details-address-refused");
      });
    },
    stepTimeout,
  );

  it(
    "case 60: the two kinds of pool and the Machines refused in the namespace of ip-addresses, the page keeps its claims with their pool and their owner as text, with why, and the section Pool of the details says that the pool was not read, with the permission (SPEC-0015, P2, P4, P5, P7)",
    async () => {
      const refused = refusedLists(
        IP_ADDRESSES_ACCESSES.poolsAndMachinesRefused,
        [IP_ADDRESSES],
        IP_ADDRESSES_PAGE_KINDS,
      );
      const [inMachines, inPools] = ["machines", "addresspools"].map((plural) =>
        listPath(kindOf(plural), IP_ADDRESSES),
      );

      expect(refused).toHaveLength(3);
      await withIPAddressesAccess(IP_ADDRESSES_ACCESSES.poolsAndMachinesRefused, refused, async (page) => {
        for (const [kind, noun, path, reading] of [
          ["AddressPool", "AddressPool objects", inPools, ADDRESS_POOLS_READING],
          ["Machine", "Machines", inMachines, MACHINES_READING],
        ]) {
          const words = await noticeWords(page, `capi-notice-kind-${kind}`);

          expect(words).toContain(`The ${noun} could not all be read`);
          expect(words).toContain(refusalMessage(path));
          expect(words).toContain(reading);
        }
        await noticeWords(page, "capi-notice-kind-PrefixPool");
        // The pool by its kind and its name, and the owner in the place of the Machine that names it, each as text.
        await expect
          .poll(async () => {
            const row = (await ipAddressRows(page)).find(({ name }) => name === FULFILLED.name);

            return [row?.pool, row?.machine];
          }, viewTimeout)
          .toEqual([FULFILLED.pool, FULFILLED.owner]);
        await shot("ip-addresses-pools-refused");
        await withFulfilledRow(page, async () => {
          for (const column of ["pool", "machine"]) {
            const cell = ipAddressCell(page, `${IP_ADDRESSES}/${FULFILLED.name}`, column);

            expect(await cell.locator("a, button").count(), `the links of the cell ${column}`).toBe(0);
          }
          expect(await tooltipOfFulfilled(page, "pool")).toContain(POOL_KIND_NOT_READ);

          const why = await tooltipOfFulfilled(page, "machine");

          expect(why).toContain("Not read.");
          expect(why).toContain(MACHINES_READING);
        });

        const { view, read } = await detailsOfFulfilled();

        expect((await view.getByTestId("capi-ip-address-claim-pool-reference-unread").textContent())?.trim()).toBe(
          POOL_KIND_NOT_READ,
        );
        expect(read.texts.pool).toContain(FULFILLED.pool);
        expect(read.texts.pool).toContain(refusalMessage(inPools));
        expect(read.texts.pool).toContain(inTheDetails(ADDRESS_POOLS_READING));
        expect((await view.getByTestId("capi-ip-address-claim-place-machine-none").textContent())?.trim()).toBe(
          "Not read.",
        );
        expect(read.texts.place).toContain(FULFILLED.owner);
        expect(read.texts.place).toContain(inTheDetails(MACHINES_READING));
        await shot("ip-address-details-pool-refused");
      });
    },
    stepTimeout,
  );

  // Starts a step of the page of the runtime extensions with an access and these namespaces in the filter; the refusals
  // are left out on that page and on that of the ClusterClasses, whose details have the door. It ends with the page of the
  // ClusterClasses in `default`, which holds none, since that of the extensions lists the same rows whatever the filter.
  async function withExtensionsAccess(
    access: Access,
    { reload, namespaces, refused }: { reload: boolean; namespaces: readonly string[]; refused: readonly string[] },
    step: (page: Locator) => Promise<void>,
  ) {
    const { session, frame } = opened();
    const leftOutBefore = session.refusalsLeftOut().length;
    const planted = process.env.TEST_PLANT_RUNTIME_EXTENSIONS_GRANTED ? grantedToExtensions(access) : access;
    const stops = [RUNTIME_EXTENSIONS_ADDRESS, CLUSTER_CLASSES_ADDRESS].map((page) =>
      expectRefusals(refusedLists(planted, namespaces, RUNTIME_EXTENSIONS_PAGE_KINDS), { page }),
    );

    try {
      await startStep(planted, { reload });

      const page = await openRuntimeExtensionsPage(frame);

      await selectNamespaces(frame, namespaces);
      await step(page);
      await openRuntimeExtensionsPage(frame);
      await selectNamespaces(frame, ["default"]);
      await until(
        "the page of the runtime extensions in default to say nothing of the ClusterClasses",
        async () => !(await machineNotices(page)).some(({ id }) => id === "capi-notice-kind-ClusterClass"),
      );
      await settleClasses(await openClusterClassesPage(frame));
      expectRefusalsSeen(refused, leftOutBefore);
      expect(await session.newErrors()).toEqual([]);
    } finally {
      for (const stop of stops) stop();
    }
  }

  it(
    "case 61: the ExtensionConfigs refused, the page of the runtime extensions says it in the place of the rows, with the permission over the whole cluster, and the door of the ClusterClass whose upgrade plan names an extension opens details that say that they were not read (SPEC-0015, P13, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(EXTENSION_CONFIGS);

      await withExtensionsAccess(
        RUNTIME_EXTENSIONS_ACCESSES.extensionConfigsRefused,
        // The namespace of the class alone, so that the frame reads no ClusterClass where case 62 refuses them.
        { reload: true, namespaces: [IP_ADDRESSES], refused: [refused] },
        async (page) => {
          const words = await noticeWords(page, "capi-notice-list-restricted");

          expect(words).toContain("You may not list the ExtensionConfigs of this cluster");
          expect(words).toContain(refusalMessage(refused));
          expect(words).toContain(`Listing them takes ${EXTENSION_CONFIGS_READING}, over the whole cluster.`);
          // The kind has no namespace, so no change of the filter helps.
          expect(words).not.toContain("Select in the namespace filter");
          await page.locator(".header").getByTestId("capi-runtime-extensions-not-counted").waitFor(viewTimeout);
          expect(await extensionConfigRows(page)).toEqual([]);
          expect(await page.getByTestId("capi-runtime-extensions-empty").count()).toBe(0);
          await shot("runtime-extensions-restricted");

          await openClusterClassesPage(frame, { details: `${IP_ADDRESSES}/${PLAN_CLASS}` });

          const view = await clusterClassDetailsOf(frame, PLAN_CLASS);
          const drawer = extensionConfigDrawer(frame);

          await view.locator(`[data-capi-opens="runtime-extension:${PLAN_EXTENSION}"]`).first().click(viewTimeout);
          await until(
            `the details of the ExtensionConfig ${PLAN_EXTENSION}`,
            async () => (await titleOf(drawer)) === `ExtensionConfig: ${PLAN_EXTENSION}`,
          );

          const notRead = drawer.getByTestId("capi-details-not-read");

          await notRead.waitFor(viewTimeout);

          const said = await notRead.textContent();

          expect(said).toContain("The ExtensionConfigs cannot be read: you may not list them.");
          expect(said).toContain(refusalMessage(refused));
          expect(said).toContain(`Reading them takes ${EXTENSION_CONFIGS_READING}, over the whole cluster.`);
          await shot("extension-config-details-refused");
        },
      );
    },
    stepTimeout,
  );

  it(
    "case 62: the ExtensionConfigs granted and the ClusterClasses refused in the namespace of no-status, the page of the runtime extensions keeps its rows under what it cannot tell, and Used by of the details says that the ClusterClasses were not read, with the message of the answer and the permission (SPEC-0015, P11, The states that are not the happy one)",
    async () => {
      const { frame } = opened();
      const refused = listPath(CLUSTER_CLASSES, NO_STATUS);

      await withExtensionsAccess(
        RUNTIME_EXTENSIONS_ACCESSES.classesRefused,
        // In the frame of case 61, which read no ClusterClass there and no ExtensionConfig.
        { reload: false, namespaces: IP_ADDRESS_NAMESPACES, refused: [refused] },
        async (page) => {
          const words = await noticeWords(page, "capi-notice-kind-ClusterClass");

          expect(words).toContain("The ClusterClasses could not all be read");
          expect(words).toContain(refusalMessage(refused));
          expect(words).toContain(CLUSTER_CLASSES_READING);
          expect(words).toContain(
            "do not say which ClusterClasses of those namespaces name one of its handlers for their upgrade plan",
          );
          // The frame of case 61 drew the refusal in the place of the rows, which may still show.
          await expect
            .poll(async () => (await extensionConfigRows(page)).map(({ name }) => name).sort(), viewTimeout)
            .toEqual(EXTENSION_CONFIG_NAMES);
          await shot("runtime-extensions-classes-refused");

          await openRuntimeExtensionsPage(frame, PLAN_EXTENSION);

          const view = await extensionConfigDetailsOf(frame, PLAN_EXTENSION);
          const read = await readExtensionConfigSections(view, `the details of the ExtensionConfig ${PLAN_EXTENSION}`);
          const notRead = (await view.getByTestId("capi-extension-config-used-by-not-read").textContent()) ?? "";

          expect(read.sections).toContain("used-by");
          expect(notRead).toMatch(/^Not read\./);
          expect(notRead).toContain(refusalMessage(refused));
          expect(notRead).toContain(inTheDetails(CLUSTER_CLASSES_READING));
          await shot("extension-config-details-classes-refused");
        },
      );
    },
    stepTimeout,
  );

  it(
    "case 10: the Provider objects of clusterctl refused over the whole cluster, the other reads of the providers granted, say so in the part of the providers alone, with the row infrastructure-docker from its definitions and its version and namespace N/A (SPEC-0006, P10, P15)",
    async () => {
      const { session, frame } = opened();

      // The refusals of the inventory, over the whole cluster and in the namespaces of the filter, are those that the
      // session leaves out for its whole length, as every refusal of the read of the providers.
      await startStep(PROVIDERS_BUT_THE_INVENTORY, { reload: true });
      await selectNamespaces(frame, [HEALTHY, PAUSED]);

      const overview = await openOverview();

      // The notice of the inventory, in the part of the providers alone, with the kind and the permission.
      await expect
        .poll(() => providersNoticesOf(overview), viewTimeout)
        .toContain("The Provider objects of clusterctl could not be read.");
      expect(await providersNoticesOf(overview)).toContain(
        "list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster",
      );

      // The row of the inventory from its definitions: its kinds and its contracts, its version and its namespace N/A.
      const [, type, version, namespace, kinds, contract] = await providerCells(overview, INVENTORY_ROW.label);

      expect(type).toBe(INVENTORY_ROW.type);
      expect(version).toBe("N/A");
      expect(namespace).toBe("N/A");
      expect(Number(kinds)).toBeGreaterThan(0);
      expect(contract).not.toBe("N/A");

      // The reason of each N/A, in its tooltip: the inventory that could not be read, and the permission (P10).
      const cellOf = (place: number) =>
        overview
          .getByTestId("capi-overview-provider")
          .filter({
            has: frame.getByTestId("capi-overview-provider-label").getByText(INVENTORY_ROW.label, { exact: true }),
          })
          .locator(":scope > .TableCell")
          .nth(place)
          .locator("> *")
          .first();

      for (const place of [2, 3]) {
        const why = (await tooltipLines(frame, session.window, cellOf(place))).join(" ");

        expect(why, `the cell ${place}`).toContain("could not be read");
        expect(why, `the cell ${place}`).toContain("providers");
      }

      // No notice over the page for it, no mark of the host in the header of the list, and never Restricted: the parts
      // as with the grant.
      const overList = (await overview.locator('[data-testid^="capi-notice-"]').allTextContents()).join("\n");

      expect(overList).not.toContain("Provider objects of clusterctl");
      expect(await overview.locator(".KubeObjectListLayout .header .load-error").count()).toBe(0);
      expect(await overview.getByTestId("capi-notice-list-restricted").count()).toBe(0);
      await overview.getByTestId("capi-overview-panels").waitFor(viewTimeout);
      await expect
        .poll(() => panelTitle(overview, "Cluster"), viewTimeout)
        .toBe(`Clusters (${panelTotal("healthy", "Cluster") + panelTotal("paused", "Cluster")})`);
      await shot("overview-inventory-refused");

      // The page of the providers, which reads the same (SPEC-0016, P11): every provider Not known in Recorded by, since
      // the inventory could name each, never Not recorded, its version and its namespace N/A, with the permission, and the
      // notice of the inventory.
      const providers = await openProviders();

      await expect
        .poll(() => saidOfProviders(providers), viewTimeout)
        .toContain("The Provider objects of clusterctl could not be read.");
      await expect
        .poll(() => providersColumn(providers, "recordedBy"), viewTimeout)
        .toEqual(forEveryProvider("Not known"));
      expect(await providersColumn(providers, "version")).toEqual(forEveryProvider("N/A"));
      expect(await providersColumn(providers, "namespace")).toEqual(forEveryProvider("N/A"));
      for (const column of ["recorded-by", "version"]) {
        expect(await whyOfProvider(providers, INVENTORY_ROW.label, column), column).toContain(INVENTORY_NOT_READ);
      }

      // The read refused again, in a frame loaded again, so that the notice of a read that is not followed, which the
      // grant over the whole cluster gives the views (H22), does not reach the next case, as case 13 ends; the filter
      // goes to `default` alone first, as `startStep` leaves it.
      const page = await openPage();

      await selectNamespaces(frame, ["default"]);
      await page.locator(".NoItems").waitFor(viewTimeout);
      await grant(PROVIDERS_REFUSED);
      await reloadClusterFrame(session, frame);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "case 46: the whole read of the providers refused, the page of the providers keeps the rows of the definitions, Not known in Recorded by and in Controller and never Not recorded, N/A with the permission in Version and in Namespace, with their Clusters counted and a notice for each refusal (SPEC-0016, P3, P10, P11)",
    async () => {
      const { session, frame } = opened();

      // The access that case 10 leaves, in the frame that it loaded again for it. Its refusals are those that the session
      // leaves out for its whole length. The namespaces of the filter leave out `default`, whose Deployments every access
      // lets the identity read for the start page of the host.
      await grant(plantedForProviders(PROVIDERS_REFUSED));
      await openPage();
      await selectNamespaces(frame, [HEALTHY, PAUSED]);

      const page = await openProviders();

      // A notice for each source of the read, with the message of an answer and the permission.
      for (const noun of ["Provider objects of clusterctl", "Deployments of the providers", ...OPERATOR_NOUNS]) {
        await expect.poll(() => saidOfProviders(page), viewTimeout).toContain(`The ${noun} could not be read.`);
      }

      const said = await saidOfProviders(page);
      const messages = [undefined, HEALTHY, PAUSED].map((namespace) => refusalMessage(listPath(INVENTORY, namespace)));

      expect(
        messages.some((message) => said.includes(message)),
        `the notices say ${said}, and none of ${messages.join("; ")}`,
      ).toBe(true);
      expect(said).toContain("Reading them takes list and watch on providers of clusterctl.cluster.x-k8s.io");

      // Each provider of the definitions: what only a source that was refused could say is not known, never a "no".
      await expect.poll(() => providersColumn(page, "recordedBy"), viewTimeout).toEqual(forEveryProvider("Not known"));
      expect(await providersColumn(page, "controller")).toEqual(forEveryProvider("Not known"));
      expect(await providersColumn(page, "version")).toEqual(forEveryProvider("N/A"));
      expect(await providersColumn(page, "namespace")).toEqual(forEveryProvider("N/A"));
      expect(notRecordedProblems(await providerRows(page))).toEqual([]);
      for (const column of ["recorded-by", "version"]) {
        const why = await whyOfProvider(page, INVENTORY_ROW.label, column);

        expect(why, column).toContain("Provider objects of clusterctl");
        expect(why, column).toContain("could not be read over the whole cluster: reading them takes list and watch on");
        expect(why, column).toContain("providers of clusterctl.cluster.x-k8s.io");
      }

      // The Clusters and the Machines are read: their counts as with the grant, and no notice of them.
      await expect
        .poll(() => providersColumn(page, "clusters"), viewTimeout)
        .toEqual(clustersCounted(["healthy", "paused"]));
      expect(await machineNotices(page)).toEqual([]);
      await shot("providers-refused");
      await leaveProviders(page);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "case 3: a user who may not list the definitions sees the infrastructure cluster as a link when it may get its definition by its name, else as text with the reason and the permission (S2, P3)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const address = `${HEALTHY}/${HEALTHY_CLUSTER}`;
      const details = frame.getByTestId("capi-cluster-details");
      const reference = details.getByTestId("capi-details-infrastructure-reference");
      // The list of the definitions that the host makes as the frame starts, whatever page the frame shows then, and
      // the get of the definition of the infrastructure cluster once the identity may not read it, from the page.
      const stopList = expectRefusals([DEFINITIONS_PATH], { anyPage: true });
      const stopGets = expectRefusals([
        ...refusedDefinitions(DEFINITIONS_BY_NAME, CLUSTERS_PAGE_DEFINITIONS).filter(
          (path) => path !== DEFINITIONS_PATH,
        ),
        ...refusedDefinitions(INFRASTRUCTURE_DEFINITION_REFUSED, CLUSTERS_PAGE_DEFINITIONS).filter(
          (path) => path !== DEFINITIONS_PATH,
        ),
      ]);

      try {
        // A frame of its own, whose host lists the definitions as it starts, and may not.
        await startStep(DEFINITIONS_BY_NAME, { reload: true });

        // The details of the Cluster of healthy, whose namespace the page does not read, by their address: they read
        // the definitions of the kinds that the Cluster names by their names, and the infrastructure cluster is a link.
        await navigateCluster(frame, `${PAGE}?details=${encodeURIComponent(address)}`);
        await reference.locator("a").waitFor(viewTimeout);
        expect((await reference.textContent())?.trim()).toMatch(/^DevCluster \S+$/);
        await closeDetails(details);

        // The details of the Cluster of kamaji-healthy: its control plane, the one reference of a second provider in the
        // role of control plane, a link to the details of the host for its KamajiControlPlane at v1alpha2, from the
        // contract label of its definition read by its name (SPEC-0028, "Tests", In Freelens, 3).
        const controlPlane = details.getByTestId("capi-details-control-plane-reference");

        await navigateCluster(frame, `${PAGE}?details=${encodeURIComponent(`${KAMAJI}/${KAMAJI_CLUSTER}`)}`);
        await controlPlane.locator("a").waitFor(viewTimeout);
        expect((await controlPlane.textContent())?.trim()).toBe(`KamajiControlPlane ${KAMAJI_CLUSTER}`);
        expect(decodeURIComponent((await controlPlane.locator("a").getAttribute("href")) ?? "")).toContain(
          `/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/${KAMAJI}/kamajicontrolplanes/${KAMAJI_CLUSTER}`,
        );

        // Its row Tenant: the text of an extension not enabled, with the name of its package and no link, the case of
        // P17 that this identity is shown, which asks the cluster for nothing of Kamaji, so that no refusal of the
        // TenantControlPlanes, on which the identity has no grant, arrives (SPEC-0028, P16, P17).
        const tenant = details.getByTestId("capi-details-tenant");

        await tenant.waitFor(viewTimeout);
        expect((await tenant.textContent())?.trim()).toBe(`Tenant${TENANT_NOT_ENABLED}`);
        expect(await tenant.locator("a").count()).toBe(0);
        await closeDetails(details);

        // The definition of the infrastructure cluster refused: text, with the reason, the permission and the message
        // of the answer.
        await grant(INFRASTRUCTURE_DEFINITION_REFUSED);
        await navigateCluster(frame, `${PAGE}?details=${encodeURIComponent(address)}`);

        const unread = details.getByTestId("capi-details-infrastructure-reference-unread");

        await unread.waitFor(viewTimeout);
        expect(await reference.locator("a").count()).toBe(0);
        expect((await reference.textContent())?.trim()).toMatch(/^DevCluster \S+$/);
        expect(await unread.textContent()).toContain(
          "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
        );
        expect(await unread.textContent()).toContain(
          refusalMessage(`${DEFINITIONS_PATH}/${INFRASTRUCTURE_DEFINITION}`),
        );
        await closeDetails(details);
        expectRefusalsSeen([DEFINITIONS_PATH, `${DEFINITIONS_PATH}/${INFRASTRUCTURE_DEFINITION}`], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stopList();
        stopGets();
      }
    },
    stepTimeout,
  );
  it(
    "case 9: in the frame that may not list the definitions, the definition of the DevMachines refused gives their nodes not read, with the reason and the permission, and the node of their kind; that definition given, their rows (SPEC-0005, P12; R6.5)",
    async () => {
      const { session } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const stop = expectRefusals([`${DEFINITIONS_PATH}/${MACHINE_DEFINITION}`], { page: TREE_PAGE });

      try {
        // The frame of case 3, whose host could not list the definitions as it started: no load of its own.
        await grant(MACHINE_DEFINITION_REFUSED);

        const refused = await treeOfHealthy(RESTRICTED_TREES["machine-definition-refused"]);

        for (const row of refused.rows.filter((each) =>
          each.id.startsWith("infrastructure.cluster.x-k8s.io/DevMachine/"),
        )) {
          expect(row.activityWords, row.id).toBe("Not read");
          expect(row.status, row.id).toBe(DEFINITION_REFUSED);
        }

        const kind = rowWith(refused.rows, "DevMachine objects [not read]");

        expect(kind.activityWords).toBe("Not read");
        expect(kind.status).toBe(`${DEFINITION_REFUSED} Its objects are not shown, since they are never read.`);
        await leaveTree();

        // The definition given by its name: the rows of the DevMachines, and no node of their kind.
        await grant(EVERY_DEFINITION_BY_NAME);

        const given = await treeOfHealthy(EXPECTED_TREES.healthy);

        expect(given.rows.filter((row) => row.id.startsWith("kind:"))).toEqual([]);
        await leaveTree();
        expectRefusalsSeen([`${DEFINITIONS_PATH}/${MACHINE_DEFINITION}`], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 18: in a frame that may not list the definitions, the definition of the DevMachines refused gives the infrastructure machine of a Machine of healthy as text with why and the permission, and a link once it is given; its KubeadmConfig is a button to its node in the tree throughout, which needs no definition and no grant: the KubeadmConfigs of healthy are refused, and the frame asks nothing of them while it shows the page of the Machines (SPEC-0008, P8, Safety; SPEC-0004, S2)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const refused = planted(MACHINES_ACCESSES.definitionRefused);
      const given = planted(MACHINES_ACCESSES.definitionGiven);
      const name = (EXPECTED_MACHINES.healthy ?? []).find((machine) => machine.role === "Control plane")?.name ?? "";
      const infrastructure = referenceOf("healthy", name, "infrastructure");
      const config = referenceOf("healthy", name, "bootstrap");
      // The requests of the frame, and the windows in which it shows the page of the Machines, from the open of the page
      // to the moment before the frame leaves it: the check of the KubeadmConfigs reads them there (SPEC-0008, "Safety").
      const recorder = recordRequests(session.window);
      const windows: { from: number; to?: number }[] = [];
      const leave = () => {
        const last = windows.at(-1);

        if (last !== undefined && last.to === undefined) last.to = Date.now();
      };
      // The list of the definitions, which the host makes as a frame starts and the identity may not, on any page; and
      // the get of the definition of the DevMachines, from the page of the Machines.
      const stops = [
        expectRefusals([DEFINITIONS_PATH], { anyPage: true }),
        expectRefusals(
          refusedDefinitions(refused, MACHINES_PAGE_DEFINITIONS).filter((path) => path !== DEFINITIONS_PATH),
          { page: MACHINES_ADDRESS },
        ),
      ];

      try {
        // The access granted in `default`, then a frame loaded again, which still may not list the definitions: the
        // tree of case 9 read the KubeadmConfigs of healthy, which this access refuses, so that no API of the host keeps
        // a version of them from which a watch would start.
        const clusters = await openPage();

        await selectNamespaces(frame, ["default"]);
        await clusters.locator(".NoItems").waitFor(viewTimeout);
        await grant(refused);

        const leftOutBeforeReload = session.refusalsLeftOut().length;

        await reloadClusterFrame(session, frame);
        await expect
          .poll(
            () => refusalsNotSeen([DEFINITIONS_PATH], session.refusalsLeftOut().slice(leftOutBeforeReload)),
            viewTimeout,
          )
          .toEqual([]);
        await openPage();

        // The details of the control plane Machine of healthy, by their address: the DevMachine as text, with why and the
        // permission, since the identity may not get its definition by its name. The window of the check of the
        // KubeadmConfigs opens before the frame navigates, so that the reads of the page as it mounts are in it.
        windows.push({ from: Date.now() });

        const page = await openMachinesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        let view = await machineDetailsOfHealthy(name);
        const unread = view.getByTestId("capi-machine-infrastructure-reference-unread");

        await until(
          `the Infrastructure section to say why its DevMachine ${infrastructure} is not read`,
          async () => (await unread.count()) === 1,
        );
        expect((await view.getByTestId("capi-machine-infrastructure-reference").textContent())?.trim()).toBe(
          `DevMachine ${infrastructure}`,
        );
        expect(await view.getByTestId("capi-machine-section-infrastructure").locator("a").count()).toBe(0);
        expect((await unread.textContent())?.trim()).toBe(DEFINITION_REFUSED);

        // The KubeadmConfig: a button to its node in the tree of the Cluster of the Machine, which needs neither its
        // definition nor a grant on the KubeadmConfigs, both of which the identity lacks here.
        const button = () => view.getByTestId("capi-machine-bootstrap-reference").locator("[data-capi-opens]");

        expect(await button().getAttribute("data-capi-opens")).toBe(
          `node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${config}`,
        );
        expect(await view.getByTestId("capi-machine-section-bootstrap").locator("a").count()).toBe(0);
        await shot("machines-definition-refused");

        // TEST_PLANT_KUBEADM_CONFIG_READ: the KubeadmConfigs of healthy listed from the frame while it shows the page of
        // the Machines, which the check of the KubeadmConfigs below sees, the run that shows it failing.
        if (process.env.TEST_PLANT_KUBEADM_CONFIG_READ) {
          await frame.evaluate(async (namespace) => {
            await fetch(
              `${location.origin}/api-kube/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${namespace}/kubeadmconfigs`,
            );
          }, HEALTHY);
        }
        await closeMachineDetails();
        await settleMachines(page);
        leave();

        // The definition of the DevMachines given by its name: the page, mounted again, reads it, and the DevMachine is a
        // link to the details of the host, the KubeadmConfig still a button.
        await openPage();
        await grant(given);

        windows.push({ from: Date.now() });

        const again = await openMachinesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);
        view = await machineDetailsOfHealthy(name);
        await until(
          `the Infrastructure section to link its DevMachine ${infrastructure}`,
          async () => (await view.getByTestId("capi-machine-infrastructure-reference").locator("a").count()) === 1,
        );
        expect((await view.getByTestId("capi-machine-infrastructure-reference").textContent())?.trim()).toBe(
          `DevMachine ${infrastructure}`,
        );
        expect(await view.getByTestId("capi-machine-infrastructure-reference-unread").count()).toBe(0);
        expect(await button().getAttribute("data-capi-opens")).toBe(
          `node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${config}`,
        );
        await closeMachineDetails();
        await settleMachines(again);
        leave();
        await openPage();

        expectRefusalsSeen([`${DEFINITIONS_PATH}/${MACHINE_DEFINITION}`], leftOutBefore);

        const asked = kubeadmConfigRequests(requestsWithin(recorder.requests(), windows));

        expect(
          requestLines(asked),
          "the requests for the KubeadmConfigs while the frame showed the page of the Machines",
        ).toBe("");
        expect(await session.newErrors()).toEqual([]);

        // The access of case 9 again, which case 11 finds: every definition by its name, the KubeadmConfigs read.
        await grant(EVERY_DEFINITION_BY_NAME);
      } finally {
        leave();
        recorder.stop();
        for (const stop of stops) stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 23: in the frame that may not list the definitions, the definition of the DevMachinePools refused gives the infrastructure pool as text with why and the permission, the counters in replicas with Not read. in their tooltip, and, on the pool of machine-pool-without-machines, that whether its provider keeps Machines is not known (SPEC-0010, P4, P6, P9; SPEC-0004, S2)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForPools(MACHINE_POOLS_ACCESSES.definitionRefused);
      const stops = [
        expectRefusals([DEFINITIONS_PATH], { anyPage: true }),
        expectRefusals(
          refusedDefinitions(access, MACHINE_POOLS_PAGE_DEFINITIONS).filter((path) => path !== DEFINITIONS_PATH),
          { page: MACHINE_POOLS_ADDRESS },
        ),
      ];

      try {
        // The access granted with the page of the Clusters in `default`: no read of this frame asked for that definition
        // before, so the frame need not load again.
        const clusters = await openPage();

        await selectNamespaces(frame, ["default"]);
        await clusters.locator(".NoItems").waitFor(viewTimeout);
        await grant(access);

        const page = await openMachinePoolsPage(frame);

        await selectNamespaces(frame, MACHINE_POOL_NAMESPACES);

        // The counters of both pools in replicas, also of the pool whose provider keeps Machines, which the view cannot
        // tell with its infrastructure pool not read.
        for (const pool of [POOL, POOL_WITHOUT_MACHINES]) {
          const tooltip = await replicasTooltip(page, pool.name);

          expect(tooltip, `the tooltip of the Replicas of ${pool.name}`).toContain("Current: 1 replica");
          expect(tooltip, `the tooltip of the Replicas of ${pool.name}`).toContain(DEFINITION_REFUSED);
        }

        for (const pool of [POOL, POOL_WITHOUT_MACHINES]) {
          const view = await poolDetailsByAddress(pool);

          expect((await view.getByTestId("capi-machine-pool-infrastructure-reference").textContent())?.trim()).toBe(
            `DevMachinePool ${pool.infrastructure}`,
          );
          expect(await view.getByTestId("capi-machine-pool-section-infrastructure").locator("a").count()).toBe(0);
          expect(
            (await view.getByTestId("capi-machine-pool-infrastructure-reference-unread").textContent())?.trim(),
          ).toBe(DEFINITION_REFUSED);
          expect(
            (await view.getByTestId("capi-machine-pool-counter-desired-value").textContent())?.trim(),
            `the row Desired of ${pool.name}`,
          ).toBe("1 replica");
          if (pool === POOL_WITHOUT_MACHINES) {
            expect((await view.getByTestId("capi-machine-pool-no-machines").textContent())?.trim()).toBe(
              "None found. Whether its provider keeps Machines is not known.",
            );
            await shot("machine-pools-definition-refused");
          } else {
            // The Machines that the view found are counted, whatever its provider says.
            expect((await view.getByTestId("capi-machine-pool-machine-counts").textContent())?.trim()).toMatch(
              /^1 Machine/,
            );
          }
          await closePoolDetails();
        }
        await settlePools(page);
        await openPage();
        expectRefusalsSeen([`${DEFINITIONS_PATH}/${MACHINE_POOL_DEFINITION}`], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);

        // The access that case 11 finds: every definition by its name.
        await grant(EVERY_DEFINITION_BY_NAME);
      } finally {
        for (const stop of stops) stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 28: in the frame that may not list the definitions, the DevClusterTemplates given, the template of the infrastructure of the class of healthy is a link that opens the details of the host at the version that the class names, and the frame asks for no definition by its name while it shows the page of the ClusterClasses (SPEC-0012, P13, Safety; SPEC-0004, S2)",
    async () => {
      const { session, frame } = opened();
      const { templatesGiven, templatesNotGiven } = CLUSTER_CLASSES_ACCESSES;
      // Nothing that the page reads is refused here, so the planted run refuses the DevClusterTemplates, in the place of
      // granting: the template is then text, and the check of its link fails with its words.
      const access = process.env.TEST_PLANT_CLUSTER_CLASSES_GRANTED ? templatesNotGiven : templatesGiven;
      const { name, template } = HEALTHY_CLASS;
      const recorder = recordRequests(session.window);
      // The window in which the frame shows the page of the ClusterClasses, from the open of the page to the moment before
      // the frame leaves it.
      const shown: { from: number; to?: number } = { from: Number.POSITIVE_INFINITY };
      const stops = [expectRefusals([DEFINITIONS_PATH], { anyPage: true }), expectClassRefusals(access)];

      try {
        // The access granted with the page of the Clusters in `default`: the frame, which still may not list the
        // definitions, need not load again, since no read of it asked for the templates before.
        const clusters = await openPage();

        await selectNamespaces(frame, ["default"]);
        await clusters.locator(".NoItems").waitFor(viewTimeout);
        await grant(access);

        shown.from = Date.now();

        const page = await openClusterClassesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        const row = infrastructureTemplate(await classDetailsOfHealthy());
        const link = row.locator("a");
        const text = row.getByTestId("capi-class-details-template-text");

        await until(
          `the template ${template} of the infrastructure of ${name} to be drawn`,
          async () => (await link.count()) + (await text.count()) > 0,
        );
        if ((await link.count()) === 0) {
          // The words of the state in the place of the link: "the host has no API for <apiVersion>" is what P13 says of a
          // version that the host registered no API for, which it does not do for a kind that the cluster serves.
          const lines = await tooltipLines(frame, session.window, text);

          throw new Error(
            `The template ${template} of the infrastructure of ${name} is text, not a link: ${lines.join(" ")}`,
          );
        }
        expect((await link.textContent())?.trim()).toBe(template);
        expect((await row.getByTestId("capi-class-details-template").textContent())?.trim()).toBe(
          `DevClusterTemplate ${template}`,
        );

        const selfLink = `${listPath(CLUSTER_TEMPLATE, HEALTHY)}/${template}`;

        expect(decodeURIComponent((await link.getAttribute("href")) ?? "")).toContain(selfLink);
        await shot("cluster-classes-templates-given");
        await link.click();

        const hostDetails = frame.locator(".KubeObjectDetails");

        await until(
          `the details of the host of the DevClusterTemplate ${template}`,
          async () => (await titleOf(hostDetails))?.includes(template) === true,
        );
        expect(new URL(frame.url()).searchParams.get("kube-details") ?? "").toContain(selfLink);
        await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
        await hostDetails.waitFor({ state: "detached", ...viewTimeout });
        await closeClassDetails();
        await settleClasses(page);
        shown.to = Date.now();
        await openPage();

        const requests = requestsWithin(recorder.requests(), [shown]);

        // A check that read nothing would find nothing.
        expect(requests.length, "the requests that the check read").toBeGreaterThan(0);
        expect(
          requestLines(definitionRequestsByName(requests)),
          "the requests for a definition by its name while the frame showed the page of the ClusterClasses",
        ).toBe("");
        expect(await session.newErrors()).toEqual([]);

        // The access that case 11 finds: every definition by its name.
        await grant(EVERY_DEFINITION_BY_NAME);
      } finally {
        recorder.stop();
        for (const stop of stops) stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 43: in the frame that may not list the definitions, the definition of the KamajiControlPlanes refused, the page of the control planes says in the place of the rows that they could not be read, with the message of the answer and the permission, and so do the details of that of kamaji-healthy; that definition given, its row, with its Cluster as a link (SPEC-0011, P1; SPEC-0004, P3)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForControlPlanes(CONTROL_PLANES_ACCESSES.definitionRefused);
      const refused = `${DEFINITIONS_PATH}/${KAMAJI_CONTROL_PLANE_DEFINITION}`;
      const noticeId = "capi-notice-list-unread-controlplane-cluster-x-k8s-io-KamajiControlPlane";
      const stops = [
        expectRefusals([DEFINITIONS_PATH], { anyPage: true }),
        expectRefusals(
          refusedDefinitions(access, CONTROL_PLANES_PAGE_DEFINITIONS).filter((path) => path !== DEFINITIONS_PATH),
          { page: CONTROL_PLANES_ADDRESS },
        ),
      ];

      try {
        // The access granted with the page of the Clusters in `default`: the frame, which case 18 loaded again, asked for
        // that definition in no case since, so it need not load again.
        const clusters = await openPage();

        await selectNamespaces(frame, ["default"]);
        await clusters.locator(".NoItems").waitFor(viewTimeout);
        await grant(access);

        const page = await openControlPlanesPage(frame);

        await selectNamespaces(frame, [KAMAJI]);

        const notice = page.getByTestId(noticeId);

        await until(
          "the notice of the KamajiControlPlanes, whose definition is refused, in the place of the rows",
          async () => (await notice.count()) === 1,
        );

        const said = (await notice.textContent()) ?? "";
        const message = refusalMessage(refused);

        expect(said).toContain("could not be read");
        expect(said).toContain(message);
        expect(said).toContain(DEFINITION_PERMISSION);
        expect(said).toContain(CONTROL_PLANES_UNREAD);
        await page.locator(".header").getByTestId("capi-control-planes-not-counted").waitFor(viewTimeout);
        expect(await controlPlaneNames(page)).toEqual([]);
        await shot("control-planes-definition-refused");

        await openControlPlanesPage(frame, { details: controlPlaneAddressOf(KAMAJI_PLANE) });
        expect(await unreadLines(`the KamajiControlPlane ${KAMAJI_PLANE.name}`)).toEqual([
          `The KamajiControlPlane ${KAMAJI_PLANE.name} of the namespace ${KAMAJI}, which a Cluster names as its control plane, could not be read.`,
          message,
          DEFINITION_PERMISSION,
        ]);
        await closeControlPlaneDetails();
        await settleControlPlanes(page);

        // The definition given by its name: the page, mounted again, reads it, and lists the control plane.
        await openPage();
        await grant(CONTROL_PLANES_ACCESSES.definitionGiven);

        const again = await openControlPlanesPage(frame);

        await selectNamespaces(frame, [KAMAJI]);
        await expect
          .poll(
            () =>
              controlPlanesRead(again, (row) => `${row.kind} ${row.cluster} ${row.clusterIsLink ? "a link" : "text"}`),
            viewTimeout,
          )
          .toEqual([`${fullNameOf(KAMAJI_PLANE)} KamajiControlPlane ${KAMAJI_CLUSTER} a link`]);
        expect(await machineNotices(again)).toEqual([]);
        await settleControlPlanes(again);
        await openPage();
        expectRefusalsSeen([refused], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);

        // The access that case 11 finds: every definition by its name.
        await grant(EVERY_DEFINITION_BY_NAME);
      } finally {
        for (const stop of stops) stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 37: in a frame that may not list the definitions, the definition of the DevMachineTemplates refused gives the infrastructure template of the MachineDeployment and of the MachineSet of healthy as text with why and the permission, their KubeadmConfigTemplate still a button to its node in the tree, and the frame asks nothing of the KubeadmConfigTemplates while it shows the two pages (SPEC-0009, P11, P12, Safety; SPEC-0004, S2)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForReplicas(MACHINE_DEPLOYMENTS_ACCESSES.definitionRefused);
      const recorder = recordRequests(session.window);
      // The window in which the frame shows the two pages, from the open of the first to the moment before the frame
      // leaves the second.
      const shown: { from: number; to?: number } = { from: Number.POSITIVE_INFINITY };
      const stops = [
        expectRefusals([DEFINITIONS_PATH], { anyPage: true }),
        ...expectReplicasRefusals(
          refusedDefinitions(access, MACHINE_DEPLOYMENTS_PAGE_DEFINITIONS).filter((path) => path !== DEFINITIONS_PATH),
        ),
      ];

      try {
        // The access granted in `default`, then the frame loaded again, which still may not list the definitions: the
        // tree of case 9 may have read the definition of the DevMachineTemplates, which this access refuses.
        const clusters = await openPage();

        await selectNamespaces(frame, ["default"]);
        await clusters.locator(".NoItems").waitFor(viewTimeout);
        await grant(access);

        const leftOutBeforeReload = session.refusalsLeftOut().length;

        await reloadClusterFrame(session, frame);
        await expect
          .poll(
            () => refusalsNotSeen([DEFINITIONS_PATH], session.refusalsLeftOut().slice(leftOutBeforeReload)),
            viewTimeout,
          )
          .toEqual([]);
        await openPage();
        shown.from = Date.now();

        for (const [list, object] of [
          [MACHINE_DEPLOYMENT_LIST, HEALTHY_DEPLOYMENT],
          [MACHINE_SET_LIST, HEALTHY_MACHINE_SET],
        ] as const) {
          const page = await (list === MACHINE_DEPLOYMENT_LIST ? openMachineDeploymentsPage : openMachineSetsPage)(
            frame,
          );

          await selectNamespaces(frame, [HEALTHY]);

          const view = await replicaDetailsByAddress(list, object);
          const infrastructure = view.getByTestId(`${list.cellTestId}-infrastructure-reference`);
          const unread = view.getByTestId(`${list.cellTestId}-infrastructure-reference-unread`);
          const bootstrap = view.getByTestId(`${list.cellTestId}-bootstrap-reference`);

          await until(
            `the Template of ${object.name} to say why its DevMachineTemplate is not read`,
            async () => (await unread.count()) === 1,
          );
          expect((await infrastructure.textContent())?.trim()).toBe(`DevMachineTemplate ${object.infrastructure}`);
          expect(await infrastructure.locator("a").count()).toBe(0);
          expect((await unread.textContent())?.trim()).toBe(DEFINITION_REFUSED);
          expect((await bootstrap.textContent())?.trim()).toBe(`KubeadmConfigTemplate ${object.bootstrap}`);
          expect(await bootstrap.locator("[data-capi-opens]").getAttribute("data-capi-opens")).toBe(
            `node:bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${object.bootstrap}`,
          );
          await shot(
            list === MACHINE_DEPLOYMENT_LIST
              ? "machine-deployments-definition-refused"
              : "machine-sets-definition-refused",
          );
          await closeReplicaDetails(frame, list);
          await settleReplicas(page, list);
        }
        shown.to = Date.now();
        await openPage();
        expectRefusalsSeen([`${DEFINITIONS_PATH}/${MACHINE_TEMPLATE_DEFINITION}`], leftOutBefore);

        const requests = requestsWithin(recorder.requests(), [shown]);

        // A check that read nothing would find nothing.
        expect(requests.length, "the requests that the check read").toBeGreaterThan(0);
        expect(
          requestLines(kubeadmTemplateRequests(requests)),
          "the requests for the KubeadmConfigTemplates while the frame showed the two pages",
        ).toBe("");
        expect(await session.newErrors()).toEqual([]);

        // The access that case 11 finds: every definition by its name.
        await grant(EVERY_DEFINITION_BY_NAME);
      } finally {
        recorder.stop();
        for (const stop of stops) stop();
      }
    },
    stepTimeout,
  );

  it(
    "case 11: in the frame that may not list the definitions, with the read of the providers granted, the overview shows the row infrastructure-docker from the inventory alone, its kinds and contracts N/A with the permission (SPEC-0006, P15; SPEC-0004, P20)",
    async () => {
      const { session, frame } = opened();
      // The list of the definitions, which the frame of case 3 could not make, on any page, if a view asks again.
      const stop = expectRefusals([DEFINITIONS_PATH], { anyPage: true });

      try {
        // The frame of case 3, whose host could not list the definitions as it started: no load of its own.
        await grant(PROVIDERS_WITH_DEFINITIONS_BY_NAME);
        await selectNamespaces(frame, [HEALTHY]);

        const overview = await openOverview();

        // The inventory is read whatever the filter selects: its row, from it, with its version, its type and its
        // namespace; its kinds and its contracts N/A with the permission; and no other row, since only the
        // definitions name the others.
        await expect
          .poll(() => overview.getByTestId("capi-overview-provider-label").allTextContents(), viewTimeout)
          .toEqual([INVENTORY_ROW.label]);

        const [, type, version, namespace, kinds, contract] = await providerCells(overview, INVENTORY_ROW.label);

        expect(type).toBe(INVENTORY_ROW.type);
        expect(version).toBe(INVENTORY_ROW.version);
        expect(namespace).toBe(statesOf(["no-status"])[0].namespace);
        expect(kinds).toBe("N/A");
        expect(contract).toBe("N/A");

        const kindsWhy = await tooltipLines(
          frame,
          session.window,
          overview.getByTestId("capi-overview-provider").locator(":scope > .TableCell").nth(4).locator("> *").first(),
        );

        expect(kindsWhy.join("\n")).toContain("list on customresourcedefinitions");
        await shot("overview-definitions-refused");

        // The page of the providers (SPEC-0016, P11): the same row alone, recorded by clusterctl with its version and its
        // namespace, its Clusters N/A, since no definition says which kinds are of the provider, with the permission, and
        // the notice of the definitions.
        const providers = await openProviders();

        await expect
          .poll(
            async () =>
              (await providerRows(providers)).map((row) =>
                [row.name, row.recordedBy, row.version, row.namespace, row.clusters].join(" | "),
              ),
            viewTimeout,
          )
          .toEqual([[INVENTORY_ROW.label, "clusterctl", INVENTORY_ROW.version, namespace, "N/A"].join(" | ")]);
        await expect.poll(() => saidOfProviders(providers), viewTimeout).toContain(DEFINITIONS_NOT_LISTED);
        expect(await saidOfProviders(providers)).toContain(DEFINITIONS_LISTING);

        const clustersWhy = await whyOfProvider(providers, INVENTORY_ROW.label, "clusters");

        expect(clustersWhy).toContain(DEFINITIONS_NOT_LISTED);
        expect(clustersWhy).toContain(DEFINITIONS_LISTING);

        // The access of case 9 again, the read refused, in a frame loaded again, so that the notice of the read that
        // the grant over the whole cluster made once and does not follow (H22) does not reach the next case; the list of
        // the definitions that the frame makes as it starts is refused as in case 3.
        const page = await openPage();

        await selectNamespaces(frame, ["default"]);
        await page.locator(".NoItems").waitFor(viewTimeout);
        await grant(EVERY_DEFINITION_BY_NAME);

        // The refused list of the definitions comes from the store that the sidebar of the new frame subscribes as it
        // mounts, after the reload returns: the case waits for it before it stops leaving it out, as case 3 does.
        const leftOutBeforeReload = session.refusalsLeftOut().length;

        await reloadClusterFrame(session, frame);
        await expect
          .poll(
            () => refusalsNotSeen([DEFINITIONS_PATH], session.refusalsLeftOut().slice(leftOutBeforeReload)),
            viewTimeout,
          )
          .toEqual([]);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
      }
    },
    stepTimeout,
  );

  // The Deployments of SPEC-0006, P21, made through the scripts in their namespace, with the status that the cluster
  // writes on each read back, as the session of the controllers reads it, before a view is read.
  async function makeControllers() {
    applyObjects(cluster, CONTROLLERS_NAMESPACE, controllerDeployments());
    await expect
      .poll(
        () =>
          statusProblems(
            cluster.kubectl(["get", "deployments.apps", "--namespace", CONTROLLERS_NAMESPACE, "--output", "json"]),
          ),
        { timeout: 120 * 1000, interval: 1000 },
      )
      .toEqual([]);
  }

  // The details of the Cluster of healthy over the page, opened by a click on its name.
  async function detailsOfHealthy(page: Locator): Promise<Locator> {
    await page.getByTestId("capi-cluster-name").getByText(HEALTHY_CLUSTER, { exact: true }).click();

    const details = opened().frame.getByTestId("capi-cluster-details");

    await details.getByTestId("capi-details-section-status").waitFor(viewTimeout);
    return details;
  }

  // The one line of the refusal of the read of the providers in details, after their notes (SPEC-0006, P20): once, with
  // the message of an answer to that read as the cluster wrote it, and the permission, `list` and `watch` on
  // `deployments` of `apps` and on the kinds of `operator.cluster.x-k8s.io`; and no mark Controller not available.
  async function expectRefusalLine(details: Locator, messages: readonly string[]) {
    const line = details.getByTestId("capi-details-providers-held");

    await line.first().waitFor(viewTimeout);
    expect(await line.count()).toBe(1);

    const text = (await line.textContent()) ?? "";

    expect(
      messages.some((message) => text.includes(message)),
      `the line says ${text}, and none of ${messages.join("; ")}`,
    ).toBe(true);
    for (const words of ["list and watch on", "deployments of apps", "of operator.cluster.x-k8s.io"]) {
      expect(text).toContain(words);
    }
    expect(await details.getByTestId("capi-details-health-stale").count()).toBe(0);
  }

  // The panel of an object of a kind in the details of the host, opened by their address over the page, with the line of
  // the refusal of the read of the providers, once, and the note of the controller of cluster-api, which is not known;
  // then the details of the host closed by their close icon, found by what it is, in their title.
  async function expectRefusalInPanel(
    selfLink: string,
    kind: string,
    viewTestId: string,
    messages: readonly string[],
    screenshot: string,
  ) {
    const { frame } = opened();
    const hostDetails = frame.locator(".KubeObjectDetails");
    const panel = hostDetails.getByTestId(viewTestId);

    await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
    await panel
      .getByTestId("capi-details-section-status")
      .waitFor(viewTimeout)
      .catch((error: unknown) => {
        throw new Error(
          `The details of the host at ${selfLink} showed no panel of a ${kind} with its Status section: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
    await until(
      `the panel of the ${kind} at ${selfLink} in the details of the host to show no spinner`,
      async () => (await panel.locator(".Spinner").count()) === 0,
    );
    await expectRefusalLine(panel, messages);
    expect(await panel.getByTestId("capi-details-notes").textContent()).toContain(
      "The availability of the controller of cluster-api is not known.",
    );
    await shot(screenshot);
    await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
    await hostDetails.waitFor({ state: "detached", ...viewTimeout });
  }

  // The row of the Cluster of healthy on the page.
  function rowOfHealthy(page: Locator): Locator {
    return page
      .locator(".TableRow")
      .filter({ has: opened().frame.getByTestId("capi-cluster-name").getByText(HEALTHY_CLUSTER, { exact: true }) });
  }

  // The mark Controller not available and the time of the read that is not followed, in a view of details: the cause
  // next to the health with "read once at" and that time, and the line that says that the read is not followed.
  async function expectReadOnce(details: Locator) {
    await expect
      .poll(async () => (await details.getByTestId("capi-details-stale").allTextContents()).join("\n"), viewTimeout)
      .toContain(CORE_CAUSE);

    const once = (await details.getByTestId("capi-read-once").allTextContents()).join("\n");

    expect(once).toMatch(/read once at \S.*, not followed/);
    await details.getByTestId("capi-details-providers-not-followed").first().waitFor(viewTimeout);
  }

  // The overview, with the part of the providers drawn (SPEC-0006, P1, P10).
  async function openOverview(): Promise<Locator> {
    const { frame } = opened();

    await openExtensionPage(frame, "overview");

    const overview = frame.getByTestId("capi-overview-page");

    await overview.getByTestId("capi-overview-providers").locator(".TableHead").waitFor(viewTimeout);
    return overview;
  }

  // The title of the ring of a panel of the overview, its noun and its total, as charts show it (SPEC-0006, P4).
  async function panelTitle(overview: Locator, kind: string): Promise<string> {
    return ((await overview.getByTestId(`capi-overview-panel-${kind}-title`).textContent()) ?? "").trim();
  }

  // The words of a panel of the overview that cannot count, in the place of its numbers (SPEC-0006, P4).
  async function panelState(overview: Locator, kind: string): Promise<string> {
    return ((await overview.getByTestId(`capi-overview-panel-${kind}-state`).textContent()) ?? "").trim();
  }

  // The cells of the row of a provider in the part of the providers, in words.
  async function providerCells(overview: Locator, label: string): Promise<string[]> {
    const row = overview
      .getByTestId("capi-overview-provider")
      .filter({ has: opened().frame.getByTestId("capi-overview-provider-label").getByText(label, { exact: true }) });

    await row.waitFor(viewTimeout);
    return row.evaluate((element) =>
      [...element.querySelectorAll(":scope > .TableCell")].map((cell) => (cell.textContent ?? "").trim()),
    );
  }

  // The notices of the part of the providers of the overview, in words.
  async function providersNoticesOf(overview: Locator): Promise<string> {
    return (await overview.getByTestId("capi-overview-providers-notice").allTextContents()).join("\n");
  }

  // The words of the column Controller of every row of the part of the providers.
  async function controllerWords(overview: Locator): Promise<(string | null)[]> {
    return overview
      .getByTestId("capi-overview-controller")
      .evaluateAll((cells) => cells.map((cell) => cell.getAttribute("data-word")));
  }

  // Whether the row of the Cluster of healthy on the page carries the word stale.
  async function healthyStale(page: Locator): Promise<boolean> {
    const row = rowOfHealthy(page);

    await row.getByTestId("capi-cluster-health").waitFor(viewTimeout);
    return (await row.getByTestId("capi-cluster-stale").count()) > 0;
  }

  it(
    "case 12: the read of the providers refused, with the Deployments of SPEC-0006, P21 standing, leaves every view whole, with no mark, no notice over the list or the tree, and the line of the refusal in the details (SPEC-0006, P20)",
    async () => {
      const { session, frame } = opened();

      try {
        await makeControllers();

        const page = await startStep(PROVIDERS_REFUSED, { reload: true });
        // The messages of the refusals of the read of the Deployments, over the whole cluster and in the namespaces of
        // the filter, as the cluster writes them for the identity, once the access of the case is granted.
        const messages = [undefined, HEALTHY, PAUSED].map((namespace) =>
          refusalMessage(listPath(DEPLOYMENTS, namespace)),
        );

        await selectNamespaces(frame, [HEALTHY, PAUSED]);
        await expect.poll(() => listedNames(page), viewTimeout).toEqual([HEALTHY_CLUSTER, PAUSED_CLUSTER].sort());
        expect(await healthyStale(page)).toBe(false);
        expect(await page.locator('[data-testid^="capi-notice-"]').count()).toBe(0);

        // The details over the page: the note of each controller that is not known, and the one line of the refusal.
        const details = await detailsOfHealthy(page);

        await expectRefusalLine(details, messages);
        expect(await details.getByTestId("capi-details-notes").textContent()).toContain(
          "The availability of the controller of cluster-api is not known.",
        );
        await shot("details-providers-refused");
        await closeDetails(details);

        // The panel in the details of the host.
        await navigateCluster(
          frame,
          `?kube-details=${encodeURIComponent(CLUSTER_SELF_LINK(HEALTHY, HEALTHY_CLUSTER))}`,
        );
        await expectRefusalLine(frame.locator(":root"), messages);

        // The tree, every node, with no mark of a controller and no notice for the refusal.
        const { tree, rows } = await treeOfHealthy(EXPECTED_TREES.healthy);

        expect(rows.filter((row) => row.stale)).toEqual([]);
        expect(await tree.locator('[data-testid^="capi-notice-"]').count()).toBe(0);

        // The details of its node, and of the node of a Machine, opened over the tree at their address, with the same
        // line.
        const machine = rows.find((row) => row.id.startsWith("cluster.x-k8s.io/Machine/"));

        for (const node of [`cluster.x-k8s.io/Cluster/${HEALTHY_CLUSTER}`, machine?.id ?? ""]) {
          const [, kind, name] = node.split("/");

          await navigateCluster(frame, treeAddress(HEALTHY, HEALTHY_CLUSTER, node));
          await expect.poll(() => titleOf(detailsOf(frame)), viewTimeout).toBe(`${kind}: ${name}`);
          await expectRefusalLine(detailsOf(frame), messages);
        }

        // The overview: the part of the providers says the refusal of each read, with the message of the answer, the
        // permission and what a user may be granted, and Not known in its column Controller; every other part drawn,
        // with no notice over the parts for it (SPEC-0006, P15, P20).
        const overview = await openOverview();

        await expect
          .poll(() => providersNoticesOf(overview), viewTimeout)
          .toContain("The Deployments of the providers could not be read.");

        const said = await providersNoticesOf(overview);

        expect(
          messages.some((message) => message !== undefined && said.includes(message)),
          `the notices say ${said}, and none of ${messages.join("; ")}`,
        ).toBe(true);
        expect(said).toContain(
          "Reading them takes list and watch on deployments of apps over the whole cluster, with list on namespaces, or the same in every accessible namespace of this cluster set in Freelens",
        );
        expect(said).toContain("The Provider objects of clusterctl could not be read.");
        // A notice for each of the seven kinds of the operator, which the cluster of the definitions serves and whose
        // reads the identity is refused, by its noun (SPEC-0006, P15).
        for (const noun of OPERATOR_NOUNS) {
          await expect
            .poll(() => providersNoticesOf(overview), viewTimeout)
            .toContain(`The ${noun} could not be read.`);
        }
        await expect.poll(() => controllerWords(overview), viewTimeout).not.toEqual([]);
        expect(new Set(await controllerWords(overview))).toEqual(new Set(["Not known"]));
        await overview.getByTestId("capi-overview-panels").waitFor(viewTimeout);
        expect(await overview.locator('[data-testid^="capi-notice-"]').count()).toBe(0);
        await shot("overview-providers-refused");
        await leaveTree();
        expect(await session.newErrors()).toEqual([]);
      } finally {
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  it(
    "case 13: the read of the providers granted over the whole cluster, which the host does not follow, keeps its mark with its time under the notice for the controllers, until a view reads it anew (SPEC-0006, P20; H22)",
    async () => {
      const { session, frame } = opened();

      try {
        await makeControllers();

        const page = await startStep(PROVIDERS_OVER_THE_CLUSTER, { reload: true });

        await selectNamespaces(frame, [HEALTHY]);
        await expect.poll(() => healthyStale(page), viewTimeout).toBe(true);
        await page.getByTestId("capi-notice-providers-not-followed").waitFor(viewTimeout);

        // The row, with the time of the read in the tooltip of its mark, after the time at which the cause began.
        const rowLines = await tooltipLines(
          frame,
          session.window,
          rowOfHealthy(page).getByTestId("capi-cluster-condition"),
        );
        const inRow = staleCauseOf(rowLines);

        expect(inRow?.words, rowLines.join("\n")).toBe(CORE_CAUSE);
        expect(inRow?.readOnce, rowLines.join("\n")).toBeTruthy();

        const details = await detailsOfHealthy(page);

        await expectReadOnce(details);
        await closeDetails(details);

        // The panel in the details of the host, which takes the source of the page.
        await navigateCluster(
          frame,
          `?kube-details=${encodeURIComponent(CLUSTER_SELF_LINK(HEALTHY, HEALTHY_CLUSTER))}`,
        );
        await expectReadOnce(frame.locator(":root"));

        // The overview: the part of the providers read once, at its time, over the whole cluster, and not followed,
        // with Not available in the row cluster-api; and the notice for the controllers over its parts, as over the list
        // of the page of the Clusters (SPEC-0006, P15, P20; H22).
        const overview = await openOverview();

        await overview.getByTestId("capi-notice-providers-not-followed").waitFor(viewTimeout);
        await expect
          .poll(() => providersNoticesOf(overview), viewTimeout)
          .toMatch(
            /The Deployments of the providers were read once, at \S.*, over the whole cluster, and are not followed\./,
          );

        const core = overview
          .getByTestId("capi-overview-provider")
          .filter({ has: frame.getByTestId("capi-overview-provider-label").getByText("cluster-api", { exact: true }) });

        await expect
          .poll(async () => core.getByTestId("capi-overview-controller").getAttribute("data-word"), viewTimeout)
          .toBe("Not available");

        // The tree: the notice of the read that is not followed over it, the mark on the node of the Cluster with the
        // time of the read in its tooltip, and the details of that node.
        const tree = await openTree(frame, HEALTHY, HEALTHY_CLUSTER);

        await frame.getByTestId("capi-notice-providers-not-followed").waitFor(viewTimeout);

        const rootLines = await tooltipLines(
          frame,
          session.window,
          rowOf(tree, `cluster.x-k8s.io/Cluster/${HEALTHY_CLUSTER}`).getByTestId("capi-tree-condition"),
        );
        const inTree = staleCauseOf(rootLines);

        expect(inTree?.words, rootLines.join("\n")).toBe(CORE_CAUSE);
        expect(inTree?.readOnce, rootLines.join("\n")).toBeTruthy();
        await navigateCluster(
          frame,
          treeAddress(HEALTHY, HEALTHY_CLUSTER, `cluster.x-k8s.io/Cluster/${HEALTHY_CLUSTER}`),
        );
        await expectReadOnce(detailsOf(frame));

        // Back to the page, which takes the read anew, as a view that mounts takes a read that is not followed.
        await openPage();
        await expect.poll(() => healthyStale(page), viewTimeout).toBe(true);

        // The Deployment of cluster-api deleted: nothing follows the read, so the mark stays.
        cluster.kubectl([
          "delete",
          "deployments.apps",
          CORE_DEPLOYMENT,
          "--namespace",
          CONTROLLERS_NAMESPACE,
          "--wait",
        ]);
        await new Promise((resolve) => setTimeout(resolve, 10_000));
        expect(await healthyStale(page)).toBe(true);

        // A view that mounts takes the read anew, a read that is not followed among what it reads again: the mark goes.
        await navigateCluster(frame, TREE_PAGE);
        await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);

        const again = await openPage();

        await expect.poll(() => healthyStale(again), viewTimeout).toBe(false);

        // The read refused again, in a frame loaded again, so that the notice of a read that is not followed, which
        // stays until a view reads anew, does not reach the next case. The filter goes to `default` alone first, as
        // `startStep` leaves it: the frame starts on the address of the page, which the host takes to its start page,
        // whose overview of the workloads reads its kinds in the namespaces of the filter, which the identity may read
        // in `default` alone (`START_PAGE_RULES` of `restricted-access.ts`). `settle` would wait for that notice to go.
        await selectNamespaces(frame, ["default"]);
        await again.locator(".NoItems").waitFor(viewTimeout);
        await grant(PROVIDERS_REFUSED);
        await reloadClusterFrame(session, frame);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  kubeconfigRestrictedSteps({ opened, openPage, closeDetails, settle, namespace: HEALTHY, name: HEALTHY_CLUSTER });

  it(
    "case 15: the read of the providers granted in the namespaces of healthy and of the Deployments alone, refused over the whole cluster, reads them with the filter and gives the mark, followed, and, with every namespace selected, gives none (SPEC-0006, P3, P20)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      // The kinds of the page in the namespace of the Deployments, which this access does not grant, and the events
      // there, which the details of the host list as they open, since that namespace is in the filter
      // (freelens:packages/core/src/renderer/components/events/kube-event-details.tsx:103-106;
      // freelens:packages/core/src/renderer/kube-watch-api/kube-watch-api.ts:176). The identity may read those of
      // healthy, which the details of the host and those of the extension list (SPEC-0017, P2).
      const events = [eventsPath(CONTROLLERS_NAMESPACE)];
      const stop = expectRefusals([
        ...refusedLists(PROVIDERS_IN_TWO, [CONTROLLERS_NAMESPACE], CLUSTERS_PAGE_KINDS),
        ...events,
      ]);

      try {
        await makeControllers();

        const page = await startStep(PROVIDERS_IN_TWO, { reload: true });

        await selectNamespaces(frame, [HEALTHY, CONTROLLERS_NAMESPACE]);
        await expect.poll(() => healthyStale(page), viewTimeout).toBe(true);

        // The details: the mark next to the health, and the line of the cover, with the refusal over the whole cluster
        // as the cluster wrote it, the two namespaces read and the permission that covers the rest.
        const details = await detailsOfHealthy(page);
        const cover = details.getByTestId("capi-details-providers-cover");

        await cover.waitFor(viewTimeout);

        const coverText = (await cover.textContent()) ?? "";

        expect(coverText).toContain("after a refusal over the whole cluster");
        for (const namespace of [HEALTHY, CONTROLLERS_NAMESPACE]) expect(coverText).toContain(namespace);
        expect(coverText).toContain(refusalMessage(listPath(DEPLOYMENTS)));
        for (const words of ["list and watch on", "deployments of apps"]) expect(coverText).toContain(words);
        expect((await details.getByTestId("capi-details-stale").allTextContents()).join("\n")).toContain(CORE_CAUSE);
        await closeDetails(details);

        // The panel in the details of the host, which takes the source of the page.
        await navigateCluster(
          frame,
          `?kube-details=${encodeURIComponent(CLUSTER_SELF_LINK(HEALTHY, HEALTHY_CLUSTER))}`,
        );
        await expect
          .poll(async () => (await frame.getByTestId("capi-details-stale").allTextContents()).join("\n"), viewTimeout)
          .toContain(CORE_CAUSE);
        // The refused list of the events ends before the frame leaves the page.
        await untilEventsRefused(events, leftOutBefore);

        // The tree: the node of the Cluster with the mark, from the second load of the read that the tree takes.
        const tree = await openTree(frame, HEALTHY, HEALTHY_CLUSTER);
        const rootLines = await tooltipLines(
          frame,
          session.window,
          rowOf(tree, `cluster.x-k8s.io/Cluster/${HEALTHY_CLUSTER}`).getByTestId("capi-tree-condition"),
        );

        expect(staleCauseOf(rootLines)?.words, rootLines.join("\n")).toBe(CORE_CAUSE);

        // Back to the page, where the mark leaves below with no new mount.
        await openPage();
        await expect.poll(() => healthyStale(page), viewTimeout).toBe(true);

        // The second load is followed: the Deployment of cluster-api deleted, the mark leaves with no new mount.
        cluster.kubectl([
          "delete",
          "deployments.apps",
          CORE_DEPLOYMENT,
          "--namespace",
          CONTROLLERS_NAMESPACE,
          "--wait",
        ]);
        await expect.poll(() => healthyStale(page), viewTimeout).toBe(false);
        await settle(page);

        // Every namespace selected: the host reads them over the whole cluster in one request, refused, so no second
        // load is made, and no view carries the mark; the details say the refusal. The kinds of the page are granted
        // over the whole cluster for this part, since the identity of the first part may not list the Clusters there.
        await makeControllers();

        const every = await startStep(PROVIDERS_IN_TWO_PAGE_OVER_THE_CLUSTER, { reload: true });

        await selectNamespaces(frame, []);
        await expect.poll(() => listedNames(every), viewTimeout).toContain(HEALTHY_CLUSTER);

        // The details first, and the row after them: the load that the change of the filter starts has ended once the
        // details say the refusal and no longer the namespace that the read of the frame as it started reached,
        // `default`, which `startStep` selected; read before, the row would show what that earlier read holds.
        const held = await detailsOfHealthy(every);

        await expect
          .poll(
            async () => ({
              held: await held.getByTestId("capi-details-providers-held").count(),
              cover: await held.getByTestId("capi-details-providers-cover").count(),
            }),
            viewTimeout,
          )
          .toEqual({ held: 1, cover: 0 });
        expect(await held.getByTestId("capi-details-health-stale").count()).toBe(0);
        await closeDetails(held);
        expect(await healthyStale(every)).toBe(false);
        await settle(every);
        expectRefusalsSeen([listPath(DEPLOYMENTS)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        stop();
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  it(
    "case 19: the read of the providers refused, with the Deployments of SPEC-0006, P21 standing, leaves the rows of the Machines with no mark and no notice over the list, and the details of a Machine and its panel in the details of the host say the refusal once, the controller of cluster-api not known (SPEC-0008, The states that are not the happy one; SPEC-0006, P20)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const expected = EXPECTED_MACHINES.healthy ?? [];
      const name = expected.find((machine) => machine.role === "Control plane")?.name ?? "";
      const access = planted(MACHINES_ACCESSES.providersRefused);

      try {
        await makeControllers();

        // The read of the providers is refused in every access that grants it nothing, and the Deployments of the
        // controllers stand in a namespace that the frame never read: a frame loaded again, as in case 12.
        await startStep(access, { reload: true });

        const page = await openMachinesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        // The messages of the refusals of the read of the Deployments, over the whole cluster and in the namespace of
        // the filter where the access refuses it, as the cluster writes them for the identity.
        const messages = [undefined, ...(allowsProviders(access, DEPLOYMENTS, HEALTHY) ? [] : [HEALTHY])].map(
          (namespace) => refusalMessage(listPath(DEPLOYMENTS, namespace)),
        );

        // Every row, with its Condition, and no mark Controller not available: the Deployment of cluster-api, which is
        // not available, is never read.
        await expect
          .poll(
            async () => (await machineRows(page)).map((row) => `${row.name} ${row.health} ${row.stale}`),
            viewTimeout,
          )
          .toEqual(expected.map((machine) => `${machine.name} ${machine.condition} false`));
        expect(await machineNotices(page)).toEqual([]);

        // The details: the one line of the refusal, with the message of an answer and the permission, and the note of
        // the controller of cluster-api, which is not known.
        const view = await machineDetailsOfHealthy(name);

        await expectRefusalLine(view, messages);
        expect(await view.getByTestId("capi-details-notes").textContent()).toContain(
          "The availability of the controller of cluster-api is not known.",
        );
        await shot("machines-providers-refused");
        await closeMachineDetails();

        // The panel of the Machine in the details of the host, opened by their address over the page (SPEC-0008,
        // "Changes to the approved specs", SPEC-0007: the restricted session walks it), with the same line of the
        // refusal, once, and the same note. TEST_PLANT_MACHINES_WALK: the details of the host of the Cluster of
        // healthy, which hold no panel of a Machine.
        const selfLink = process.env.TEST_PLANT_MACHINES_WALK
          ? CLUSTER_SELF_LINK(HEALTHY, HEALTHY_CLUSTER)
          : `${listPath(MACHINES, HEALTHY)}/${name}`;

        await expectRefusalInPanel(
          selfLink,
          "Machine",
          "capi-machine-details-view",
          messages,
          "machines-panel-providers-refused",
        );
        await settleMachines(page);
        expectRefusalsSeen([listPath(DEPLOYMENTS)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  it(
    "case 24: the read of the providers refused, with the Deployments of SPEC-0006, P21 standing, leaves the rows of the MachinePools with no mark and no notice over the list, and the details of a MachinePool say the refusal once, the controller of cluster-api not known (SPEC-0010, The states that are not the happy one; SPEC-0006, P20)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForPools(MACHINE_POOLS_ACCESSES.providersRefused);

      try {
        await makeControllers();
        await startStep(access, { reload: true });

        const page = await openMachinePoolsPage(frame);

        await selectNamespaces(frame, [POOL.namespace]);

        // The messages of the refusals of the read of the Deployments, over the whole cluster and in the namespace of the
        // filter where the access refuses it.
        const messages = [
          undefined,
          ...(allowsProviders(access, DEPLOYMENTS, POOL.namespace) ? [] : [POOL.namespace]),
        ].map((namespace) => refusalMessage(listPath(DEPLOYMENTS, namespace)));
        const [expected] = EXPECTED_MACHINE_POOLS["machine-pools"];

        await expect
          .poll(
            async () => (await machinePoolRows(page)).map((row) => `${row.name} ${row.health} ${row.stale}`),
            viewTimeout,
          )
          .toEqual([`${expected.name} ${expected.condition} false`]);
        expect(await machineNotices(page)).toEqual([]);

        const view = await poolDetailsByAddress(POOL);

        await expectRefusalLine(view, messages);
        expect(await view.getByTestId("capi-details-notes").textContent()).toContain(
          "The availability of the controller of cluster-api is not known.",
        );
        await shot("machine-pools-providers-refused");
        await closePoolDetails();
        await settlePools(page);
        expectRefusalsSeen([listPath(DEPLOYMENTS)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  it(
    "case 29: the read of the providers refused, with the Deployments of SPEC-0006, P21 standing, leaves the rows of the ClusterClasses with no mark and no notice over the list, and the details of a ClusterClass say the refusal once, the controller of cluster-api not known (SPEC-0012, The states that are not the happy one; SPEC-0006, P20)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForClasses(CLUSTER_CLASSES_ACCESSES.providersRefused);

      try {
        await makeControllers();
        await startStep(access, { reload: true });

        const page = await openClusterClassesPage(frame);

        await selectNamespaces(frame, [HEALTHY]);

        // The messages of the refusals of the read of the Deployments, over the whole cluster and in the namespace of the
        // filter where the access refuses it.
        const messages = [undefined, ...(allowsProviders(access, DEPLOYMENTS, HEALTHY) ? [] : [HEALTHY])].map(
          (namespace) => refusalMessage(listPath(DEPLOYMENTS, namespace)),
        );
        const [expected] = EXPECTED_CLUSTER_CLASSES.healthy;

        await expect
          .poll(
            async () => (await clusterClassRows(page)).map((row) => `${row.name} ${row.health} ${row.stale}`),
            viewTimeout,
          )
          .toEqual([`${expected.name} ${expected.condition} false`]);
        expect(await machineNotices(page)).toEqual([]);

        const view = await classDetailsOfHealthy();

        await expectRefusalLine(view, messages);
        expect(await view.getByTestId("capi-details-notes").textContent()).toContain(
          "The availability of the controller of cluster-api is not known.",
        );
        await shot("cluster-classes-providers-refused");
        await closeClassDetails();
        await settleClasses(page);
        expectRefusalsSeen([listPath(DEPLOYMENTS)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  it(
    "case 38: every kind of the views read over the whole cluster with no watch of every resource of the core group, and the read of the providers refused, with the Deployments of SPEC-0006, P21 standing: the rows of the MachineDeployments and of the MachineSets of healthy have no mark and no notice over them, the details of each and its panel in the details of the host say the refusal once, the controller of cluster-api not known, and, with every namespace selected, each page says that its list was read once, at its time, and is not followed (SPEC-0009, The states that are not the happy one; SPEC-0006, P20; SPEC-0004, P34)",
    async () => {
      const { session, frame } = opened();
      const leftOutBefore = session.refusalsLeftOut().length;
      const access = plantedForReplicas(MACHINE_DEPLOYMENTS_ACCESSES.providersRefusedOverTheCluster);
      // The messages of the refusals of the read of the Deployments, over the whole cluster and in the namespace of the
      // filter where the access refuses it.
      const messages = [undefined, ...(allowsProviders(access, DEPLOYMENTS, HEALTHY) ? [] : [HEALTHY])].map(
        (namespace) => refusalMessage(listPath(DEPLOYMENTS, namespace)),
      );
      const deploymentHealth = expectedReplicas(MACHINE_DEPLOYMENT_ROWS, HEALTHY_DEPLOYMENT)[6];
      const setHealth = expectedReplicas(MACHINE_SET_ROWS, HEALTHY_MACHINE_SET)[6];

      try {
        await makeControllers();
        await startStep(access, { reload: true });

        for (const { list, object, health, open, rows, name } of [
          {
            list: MACHINE_DEPLOYMENT_LIST,
            object: HEALTHY_DEPLOYMENT,
            health: deploymentHealth,
            open: openMachineDeploymentsPage,
            rows: machineDeploymentRows,
            name: "machine-deployments",
          },
          {
            list: MACHINE_SET_LIST,
            object: HEALTHY_MACHINE_SET,
            health: setHealth,
            open: openMachineSetsPage,
            rows: machineSetRows,
            name: "machine-sets",
          },
        ]) {
          const page = await open(frame);

          await selectNamespaces(frame, [HEALTHY]);
          await expect
            .poll(async () => (await rows(page)).map((row) => `${row.name} ${row.health} ${row.stale}`), viewTimeout)
            .toEqual([`${object.name} ${health} false`]);
          expect(await machineNotices(page)).toEqual([]);

          const view = await replicaDetailsByAddress(list, object);

          await expectRefusalLine(view, messages);
          expect(await view.getByTestId("capi-details-notes").textContent()).toContain(
            "The availability of the controller of cluster-api is not known.",
          );
          await shot(`${name}-providers-refused`);
          await closeReplicaDetails(frame, list);

          // The panel of the same object in the details of the host (SPEC-0009, "Changes to the approved specs",
          // SPEC-0007: the restricted session walks it). TEST_PLANT_MACHINE_DEPLOYMENTS_WALK: the details of the host
          // of the Cluster of healthy, which hold no panel of either kind.
          await expectRefusalInPanel(
            process.env.TEST_PLANT_MACHINE_DEPLOYMENTS_WALK
              ? CLUSTER_SELF_LINK(HEALTHY, HEALTHY_CLUSTER)
              : `${listPath(kindOf(list.plural.toLowerCase()), HEALTHY)}/${object.name}`,
            list.kind,
            `${list.cellTestId}-details-view`,
            messages,
            `${name}-panel-providers-refused`,
          );

          // Every namespace selected: every object of the fixtures, under the notice of the list that the host read
          // once.
          await selectNamespaces(frame, []);

          const notice = page.getByTestId("capi-notice-list-not-followed");
          const words = await replicasNotice(page, list, "capi-notice-list-not-followed");

          expect(words).toMatch(/This list was read once, at .+, over the whole cluster, and is not followed/);
          for (const line of NOT_FOLLOWED_LINES) expect(words).toMatch(line);
          expect(await beforeTheTable(notice, `${list.pageTestId}-page`)).toBe(true);
          await expect
            .poll(
              async () => (await rows(page)).map((row) => `${row.namespace}/${row.name}`).sort(),
              // Each read scrolls the whole list.
              { timeout: viewTimeout.timeout, interval: 1000 },
            )
            .toEqual(addressesOfKind(list.kind));
          await shot(`${name}-not-followed`);
          await settleReplicas(page, list);
        }
        expectRefusalsSeen([listPath(DEPLOYMENTS)], leftOutBefore);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        removeObjects(cluster, CONTROLLERS_NAMESPACE);
      }
    },
    stepTimeout,
  );

  // The details of the class of healthy for an identity that may not list the namespaces, whose filter selects every
  // namespace that it has, that of healthy: its Clusters were counted there alone, which the row Use it says by the name
  // of the namespace, and never that they were counted in every namespace of the cluster (SPEC-0012, P4).
  async function expectCountedInHealthyAlone() {
    const useIt = (await classDetailsOfHealthy()).getByTestId("capi-class-details-use-it");
    const where = useIt.getByTestId("capi-class-details-counted-where");

    await where.first().waitFor(viewTimeout);
    expect((await where.allTextContents()).map((line) => line.trim())).toContain(
      `counted in the namespace ${HEALTHY} alone`,
    );
    expect(await useIt.textContent()).not.toContain("every namespace");
    await closeClassDetails();
  }

  // Case 14 of SPEC-0006, "With a restricted identity", last, since it opens a cluster of the identity of its own, and
  // its second part after it, which sets the accessible namespaces of the cluster of the identity in its settings.
  it(
    "case 14: an identity that may not list the namespaces, whose kubeconfig names the namespace of healthy, reads the providers in that namespace alone, which the part of the providers and the details of healthy say, every controller Not known with that reason (SPEC-0006, P3, P20; H13)",
    async () => {
      const { session } = opened();
      const parts = kubeconfigParts;
      const first = { frame, frameHost };

      if (parts === undefined) throw new Error("The kubeconfig of the identity was not written");

      // A second kubeconfig file in the folder that the profile syncs, whose context names the namespace of healthy
      // from its first write: a cluster of its own in the catalog, for which the host makes the proxy kubeconfig, with
      // that namespace, as it first connects it. The first file could not serve: the host copies the namespace of the
      // context into the proxy kubeconfig of a cluster once, at its first connect, made in the hook of the session
      // with no namespace, and keeps that file while the cluster stays in the catalog (SPEC-0006, "Notes and
      // deviations", the fix round of the fourth pull request).
      const stops: (() => void)[] = [];

      try {
        await settle(await openPage());
        // The list of the namespaces, which the grant below refuses, from the frame of the first cluster, on any page,
        // from the grant until that cluster is disconnected.
        stops.push(expectRefusals(["/api/v1/namespaces"], { anyPage: true }));
        await grant(NO_NAMESPACES);
        await disconnectCluster(session, IDENTITY.context);
        writeFileSync(
          namespacedFile,
          kubeconfigOf(parts.server, parts.certificateAuthorityData, parts.token, HEALTHY, IDENTITY.namespacedContext),
          { mode: 0o600 },
        );
        // The catalog that does not list the second file, or its frame that does not start, is a failure of the
        // environment (SPEC-0007, P16), as in the hook of the session.
        await environmentStep(() =>
          expect.poll(() => catalogLists(session, IDENTITY.namespacedContext), { timeout: 120 * 1000 }).toBe(true),
        );

        // The leave-outs of the session for the frame of the identity, registered again for the frame of this cluster
        // before it opens, by the host that its id in the catalog gives it: the frame lists the namespaces as it
        // mounts, which the identity may not do, on any page, and the read of the providers is refused where this
        // access refuses it.
        const host = await clusterFrameHost(session, IDENTITY.namespacedContext);

        stops.push(
          session.expectRefusals([
            ...refusedProviderReads(NO_NAMESPACES, [...NAMESPACES, CONTROLLERS_NAMESPACE]).map((refusal) => ({
              frameHost: host,
              ...refusal,
            })),
            { frameHost: host, path: "/api/v1/namespaces" },
          ]),
        );
        frame = await environmentStep(() => openCluster(session, IDENTITY.namespacedContext));
        frameHost = new URL(frame.url()).host;
        if (frameHost !== host) {
          throw new Error(`The frame of ${IDENTITY.namespacedContext} has the host ${frameHost}, not ${host}`);
        }
        await selectNamespaces(frame, [HEALTHY]);

        // The part of the providers: read in the namespace of healthy alone, with the permission that covers the
        // rest, and every controller Not known with that reason.
        const overview = await openOverview();

        await expect.poll(() => providersNoticesOf(overview), viewTimeout).toContain(`read in ${HEALTHY} alone`);
        expect(await providersNoticesOf(overview)).toContain("Reading the rest takes");
        await expect
          .poll(async () => [...new Set(await controllerWords(overview))], viewTimeout)
          .toEqual(["Not known"]);
        await shot("overview-one-namespace");

        // The page of the providers (SPEC-0016, P11): the same notice, and every provider Not known in Recorded by and in
        // Controller, never Not recorded, since a source read in one namespace could record it in another.
        const providers = await openProviders();

        await expect.poll(() => saidOfProviders(providers), viewTimeout).toContain(`read in ${HEALTHY} alone`);
        await expect
          .poll(() => providersColumn(providers, "recordedBy"), viewTimeout)
          .toEqual(forEveryProvider("Not known"));
        expect(await providersColumn(providers, "controller")).toEqual(forEveryProvider("Not known"));
        expect(await whyOfProvider(providers, INVENTORY_ROW.label, "recorded-by")).toContain(
          `were read in ${HEALTHY} alone, and not over the whole cluster`,
        );

        // The details of healthy say it in their line.
        const page = await openPage();
        const details = await detailsOfHealthy(page);
        const cover = details.getByTestId("capi-details-providers-cover");

        await cover.first().waitFor(viewTimeout);
        expect(await cover.first().textContent()).toContain(`in the namespace ${HEALTHY} alone`);
        await closeDetails(details);
        await expectCountedInHealthyAlone();
        expect(await session.newErrors()).toEqual([]);
      } finally {
        // The cluster of the second file disconnected before its refusals stop being left out, and the file removed,
        // also when a check failed; the frame of the session is the first one again, whose cluster the end disconnects.
        try {
          await disconnectCluster(session, IDENTITY.namespacedContext);
        } finally {
          for (const stop of stops) stop();
          rmSync(namespacedFile, { force: true });
          frame = first.frame;
          frameHost = first.frameHost;
        }
      }
    },
    stepTimeout,
  );

  // The settings of the cluster of the identity in the root window, its section Namespace, where Accessible Namespaces
  // lists the namespaces that the host takes for the cluster before it tries to list them (host,
  // `main/cluster/cluster-connection.injectable.ts:660-663` at v2.2.0), each written to the profile as it is added or
  // removed. The cluster is the one of that name whose kubeconfig is the file of the identity, never another of the
  // same name.
  async function accessibleNamespaces(
    app: AppSession,
  ): Promise<{ input: Locator; items: () => Promise<string[]>; list: Locator }> {
    const { window } = app;
    const files = [
      file,
      ...(folder !== undefined && existsSync(folder) ? [path.join(realpathSync(folder), IDENTITY.file)] : []),
    ];
    const id = await window.evaluate(
      ({ name, files }) =>
        globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities
          .getItemsForApiKind("entity.k8slens.dev/v1alpha1", "KubernetesCluster")
          .find(
            (entity) =>
              entity.getName() === name &&
              files.includes((entity.spec as { kubeconfigPath?: string }).kubeconfigPath ?? ""),
          )
          ?.getId(),
      { name: IDENTITY.context, files },
    );

    if (id === undefined) throw new Error(`The catalog does not list ${IDENTITY.context} from the file ${file}`);
    await navigate(window, `/entity/${id}/settings`);
    await window.getByTestId("namespace-tab").click();
    await window.getByTestId("namespace-header").waitFor(viewTimeout);

    const input = window.locator('input[placeholder="Add new namespaces (comma-separated)..."]');
    const list = window.locator(".EditableList").filter({ has: input });

    await input.waitFor(viewTimeout);
    return {
      input,
      list,
      items: async () => (await list.locator(".el-item .el-value").allTextContents()).map((item) => item.trim()),
    };
  }

  // Empties the accessible namespaces of the cluster of the identity, which the profile keeps: a run killed in the second
  // part of case 14 can leave the namespace of healthy there, which the host would then take for the cluster in every
  // case of a later run (host, `main/cluster/cluster-connection.injectable.ts:660-663` at v2.2.0).
  async function emptyAccessibleNamespaces(app: AppSession): Promise<void> {
    const settings = await accessibleNamespaces(app);

    for (let left = (await settings.items()).length; left > 0; left -= 1) {
      await settings.list.locator(".el-item .el-value-remove .Icon").first().click();
    }
    // `vi.waitFor`, since the hooks call it, where Vitest refuses `expect.poll`.
    await vi.waitFor(
      async () => {
        const items = await settings.items();

        if (items.length > 0) {
          throw new Error(`The accessible namespaces of ${IDENTITY.context} still list ${items.join(", ")}`);
        }
      },
      { timeout: viewTimeout.timeout, interval: 500 },
    );
  }

  it(
    "case 14, second part: the namespace of healthy among the accessible namespaces of the cluster in its settings, for an identity that may not list the namespaces, reads the providers in that namespace alone, which the part of the providers and the details of healthy say (SPEC-0006, P3, P20; H13)",
    async () => {
      const { session } = opened();
      // The list of the namespaces, which the identity may not make, on any page of the frame of its first cluster; the
      // refusals of the read of the providers there are those that the session leaves out for its whole length.
      const stop = expectRefusals(["/api/v1/namespaces"], { anyPage: true });

      try {
        // The cluster of the first file, disconnected by the first part, with the access of that part: the namespace of
        // healthy added to its accessible namespaces, which the host takes as it connects it.
        const settings = await accessibleNamespaces(session);

        await settings.input.fill(HEALTHY);
        await settings.input.press("Enter");
        await expect.poll(settings.items, viewTimeout).toEqual([HEALTHY]);
        // Its frame that does not start is a failure of the environment, as in the hook of the session (SPEC-0007, P16).
        frame = await environmentStep(() => openCluster(session, IDENTITY.context));
        frameHost = new URL(frame.url()).host;
        await selectNamespaces(frame, [HEALTHY]);

        const overview = await openOverview();

        await expect.poll(() => providersNoticesOf(overview), viewTimeout).toContain(`read in ${HEALTHY} alone`);
        expect(await providersNoticesOf(overview)).toContain("Reading the rest takes");
        await expect
          .poll(async () => [...new Set(await controllerWords(overview))], viewTimeout)
          .toEqual(["Not known"]);

        const page = await openPage();
        const details = await detailsOfHealthy(page);
        const cover = details.getByTestId("capi-details-providers-cover");

        await cover.first().waitFor(viewTimeout);
        expect(await cover.first().textContent()).toContain(`in the namespace ${HEALTHY} alone`);
        await closeDetails(details);
        await expectCountedInHealthyAlone();
        expect(await session.newErrors()).toEqual([]);
      } finally {
        // The cluster disconnected before its refusals stop being left out, and its accessible namespaces emptied, also
        // when a check failed, since they are written to the profile.
        try {
          await disconnectCluster(session, IDENTITY.context);
        } finally {
          stop();
          await emptyAccessibleNamespaces(session);
        }
      }
    },
    stepTimeout,
  );
});
