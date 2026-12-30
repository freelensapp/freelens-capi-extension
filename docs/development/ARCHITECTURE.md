# Architecture

How the extension reaches Cluster API, what runs in which process, and the
decisions that the specs share, as they are now. A spec records a decision
when it is taken; this document follows when a later spec changes one. The
facts behind each decision are in
[SPEC-0001](../specs/SPEC-0001-reconnaissance.md).

## What it reads

The management cluster that the user has open in Freelens, and nothing
else but, on a click, one object of another cluster ("Another cluster, on a
click", below):

- the kinds that Cluster API `v1.15.1` installs, at `v1beta2` only, through
  the stores of the host, watched, in the namespaces that the filter of the
  host selects;
- for every view, as the maintainer decided on 2026-11-30, through one read of
  the frame of the cluster that the views share, the read of the providers
  (SPEC-0006, P3, P20): the Deployments that carry the label
  `cluster.x-k8s.io/provider`, at `apps/v1`, of which it reads the label and
  the availability alone, as the maintainer decided on 2026-11-29, listed and
  watched by the selector of that label, of which it keeps the name, the
  namespace, the `uid`, the `resourceVersion`, the `selfLink`, the labels, the
  `Available` condition and the counts of the replicas, the selector, the
  identity of the object read and the rule of the availability from those
  counts decided under the delegation for M1 on 2026-11-30, and the kinds of
  the Cluster API Operator at `v1alpha2`, through stores of the extension's
  own, over the whole cluster, or, after a refusal there, in the namespaces of
  the filter (`src/renderer/reads/providers-read.ts`); and, for the overview and
  the page of the providers, while one of them holds that read, the `Provider`
  objects of `clusterctl` at
  `v1alpha3`, the inventory, with no selector, in the same read, apart from
  the sources of `controllers` (SPEC-0006, P3, P20);
- for a view of one Cluster whose namespace the page does not read, or reads
  with a kind that is read once and not followed, the same kinds in that
  namespace alone, through stores of the extension's own class, one for each
  kind, which the host never holds (SPEC-0004, P19, P31, P34);
- for the page of the Clusters and for a view of one Cluster with stores of its
  own, over the overview too, and never for the overview itself, which shares
  the other kinds of that page, the ClusterResourceSets
  and their bindings, for one row of the details, the door of the section
  Add-ons: they are the last of the dependent stores, so the first that the
  budget of the watches leaves out, and no cell of the list waits for them or
  loses its row to their refusal (SPEC-0014, P3; `clustersPageKinds` of
  `src/renderer/reads/page-stores.ts`);
- for the tree of a Cluster, always through stores of its own, those kinds and
  the bootstrap configs and their templates, the ClusterResourceSets and their
  bindings, and the IPAddressClaims and the IPAddresses, in the namespace of the
  Cluster, and its ClusterClass in the namespace that its class reference names
  (SPEC-0005, P6); of the kinds of pool that the claims of the Cluster and the
  addresses of its namespace name, the definitions alone, with no store of a
  pool, for which the first rows do not wait (SPEC-0015, P7); which of those
  ClusterResourceSets are of the Cluster is the
  answer of one function, `reachOf` of `src/common/views/add-on-reach.ts`
  (SPEC-0014, P5);
- for the page of the Machines, through the stores of the host as the
  dependent stores of its list, in the namespaces of the filter, the Clusters
  and the MachineHealthChecks that the status model reads of a Machine; the
  MachineDrainRules, which no model takes, for the filter by one of them and for
  the row Drain rules of the details (SPEC-0013, P8, P12, P13); the
  kinds that own a Machine, the MachineSets, the MachineDeployments and the
  MachinePools, and the control planes that the Clusters read name, a
  KubeadmControlPlane or the control plane of another provider at the version
  that the contract label of its definition gives, which no model of a Machine
  takes and the details of a Machine read: for its owner, for the threshold of
  its certificates, the one field `spec.rollout.before.certificatesExpiryDays`
  of a KubeadmControlPlane, and for what the controller skips of its deletion
  (SPEC-0008, "What the view reads", P5, P6), the MachineSets, the
  MachineDeployments and the MachinePools also for the filter by one of them as
  the owner of the Machines, which says that an owner is not there only where
  its kind was read, and which finds the Machines of a MachineDeployment
  through the MachineSets (SPEC-0009, P10; SPEC-0010, P3), and the control
  planes that its Clusters name also for the filter by one of them, which reads
  nothing more (SPEC-0011, P11); and the bootstrap objects and the
  infrastructure machines that its Machines name, each kind at the version
  that the contract label of its definition gives, of which the details show
  the name and the link alone, so that a link to one opens an object that is
  there (SPEC-0008, P8), but the KubeadmConfigs: the details open the
  KubeadmConfig of a Machine at its node in the tree of its Cluster, with no
  read of it, and the tree is the one view that lists the kind (SPEC-0008,
  "Notes and deviations", decided by the maintainer on 2026-12-08), whatever a
  Cluster names (SPEC-0004, "Safety"); the page holds the read of the providers
  as the page of the Clusters does (SPEC-0006, P20);
- for the details of a Machine whose namespace the page does not read, or reads
  with a kind that is read once and not followed, the same in that namespace
  alone, through stores of the extension's own, which the host never holds: the
  Machines, the Clusters, the three kinds that own a
  Machine, the KubeadmControlPlanes, the MachineHealthChecks and the
  MachineDrainRules, the control
  plane of another provider that the Cluster of the Machine names, and the
  bootstrap object and the infrastructure machine that this Machine alone
  names; no KubeadmConfig, no ClusterClass, no infrastructure cluster and no
  TenantControlPlane (SPEC-0008, P7;
  `src/renderer/reads/cluster-namespace-read.ts`);
- for the page of the MachineDeployments, through the stores of the host as the
  dependent stores of its list, in the namespaces of the filter, what the
  status model reads of a MachineDeployment, the Clusters, for its pause, the
  Cluster of a row and the item of the topology of its Cluster that names the
  MachineDeployment, which says who sets its replicas (SPEC-0009, P8), the
  MachineSets that it controls and their Machines, which give its activities,
  the current MachineSet also what holds a rollout, by the message of its scale
  up (SPEC-0009, P2), and the MachineHealthChecks, for the threshold of their
  tone (SPEC-0009, "What the view reads"); and the infrastructure machine
  templates and the bootstrap templates of a provider that its
  MachineDeployments name, each kind at the version that the contract label of
  its definition gives, of which the list shows nothing, for the links that the
  details show, and never a KubeadmConfigTemplate, whose list returns, in clear,
  the content of the files that the spec of each holds: the details open the
  KubeadmConfigTemplate of a MachineDeployment at its node in the tree of its
  Cluster, with no read of it (SPEC-0009, P11, P12). The page holds the read of
  the providers as the page of the Clusters does (SPEC-0006, P20);
- for the details of a MachineDeployment whose namespace the page does not read,
  or reads with a kind that is read once and not followed, the same in that
  namespace alone, through stores of the extension's own, which the host never
  holds: the MachineDeployments, the MachineSets, the Machines, the Clusters and
  the MachineHealthChecks, and the templates of a provider that this
  MachineDeployment alone names; no KubeadmConfigTemplate, no MachinePool, no
  control plane, no ClusterClass, no infrastructure cluster and no
  TenantControlPlane (SPEC-0009, P13;
  `src/renderer/reads/cluster-namespace-read.ts`);
- for the page of the MachineSets, through the stores of the host as the
  dependent stores of its list, in the namespaces of the filter, what the
  status model reads of a MachineSet, the Clusters, for its pause and the
  Cluster of a row, the Machines that it controls, which give its activities,
  and the MachineHealthChecks, for the threshold of their tone (SPEC-0009,
  "What the view reads"); the MachineDeployments, which no model of a
  MachineSet takes, for the link to the one that controls it and for its
  revision, which tells whether the MachineSet is the current one (SPEC-0009,
  P4); and the infrastructure machine templates and the bootstrap templates of
  a provider that its MachineSets name, each kind at the version that the
  contract label of its definition gives, of which the list shows nothing, for
  the links that the details show, and never a KubeadmConfigTemplate, which the
  details open at its node in the tree, with no read of it (SPEC-0009, P11,
  P12). The page holds the read of the providers as the page of the Clusters
  does (SPEC-0006, P20);
- for the details of a MachineSet whose namespace the page does not read, or
  reads with a kind that is read once and not followed, the same in that
  namespace alone, through stores of the extension's own, as for a
  MachineDeployment: the MachineSets, the MachineDeployments, which also give
  the bound of the remediations, the Machines, the Clusters and the
  MachineHealthChecks, and the templates of a provider that this MachineSet
  alone names, and none of the kinds that the details of a MachineDeployment
  leave out (SPEC-0009, P13; `src/renderer/reads/cluster-namespace-read.ts`);
- for the page of the MachinePools, through the stores of the host as the
  dependent stores of its list, in the namespaces of the filter, what the
  status model reads of a pool, the Clusters, for its pause, the Cluster of a
  row and the item of the topology of its Cluster that names the pool, which
  says who sets its replicas (SPEC-0010, P7), the Machines that the pool
  controls, which stand for its health and
  give its activities, and the MachineHealthChecks, for the threshold of their
  tone (SPEC-0010, "What the view reads"; SPEC-0003, P10); and the
  infrastructure pools and the bootstrap configs of a provider that its pools
  name, each kind at the version that the contract label of its definition
  gives, for the links to them in the details, each with the mark and the
  issues that the status model gives any object of a provider (SPEC-0010, P11,
  P15), but the KubeadmConfigs: the details open the KubeadmConfig of a pool at
  its node in the tree of its Cluster, with no read of it, and the tree is the
  one view that lists the kind (SPEC-0010, P11), whatever a Cluster names
  (SPEC-0004, "Safety").
  Of an infrastructure pool the view reads one field more,
  `status.infrastructureMachineKind`, a field of the contract of an
  infrastructure pool that the status model does not read of an object of a
  provider, and that field alone, as the maintainer decided on 2026-12-08, to
  tell whether the provider keeps Machines for the pool, which gives the
  counters of the pool their word, Machines or replicas, and never a health
  (SPEC-0010, P4, P6), and the tree reads it of the infrastructure pools that
  it holds, for the same word; the list of the kind returns each object whole,
  and the extension types no field of it. The page holds the read of the
  providers as the page of the Clusters does (SPEC-0006, P20);
- for the details of a MachinePool whose namespace the page does not read, or
  reads with a kind that is read once and not followed (SPEC-0004, P19, P34),
  the same in that namespace alone, through stores of the extension's own, which
  the host never holds: the MachinePools, the Clusters, the Machines and the
  MachineHealthChecks, and the infrastructure pool and the bootstrap config of a
  provider that this pool alone names; no KubeadmConfig, no MachineSet, no
  MachineDeployment, no control plane, no ClusterClass, no infrastructure
  cluster and no TenantControlPlane (SPEC-0010, "The reads";
  `src/renderer/reads/cluster-namespace-read.ts`);
- for the page of the control planes, through the stores of the host, in the
  namespaces of the filter, the Clusters as the store of its list, since only
  the reference of a Cluster tells that an object of another provider is a
  control plane, and for the Cluster of each row, its pause and the replicas
  that its topology sets (SPEC-0011, P1, P2, P8); and, as the dependent stores
  of that list, the KubeadmControlPlanes, when the cluster serves them at
  `v1beta2`, the control planes of the other providers that the Clusters read
  name, each kind at the version that the contract label of its definition
  gives, the Machines that a control plane controls, which give the status
  model its Provisioning, its Replacing and its Remediating, and the sections
  Members, Rollout, Remediation and Certificates of the details of a
  KubeadmControlPlane their rows for each member, whose conditions the control
  plane writes on the Machine, so that nothing is read in the workload cluster
  (SPEC-0011, P10, P12), the MachineHealthChecks, for the threshold of their
  tone, the templates of the infrastructure machines that the
  KubeadmControlPlanes read name, and those that `spec.machineTemplate` of a
  control plane of another provider names, when a Cluster read names that
  control plane, each kind at the version of its contract, for the link of the
  details, and last, for a KamajiControlPlane that a Cluster read names, the
  TenantControlPlanes, on the conditions below (SPEC-0011, P14, "What the view
  reads", "The reads"; SPEC-0003, D2, D3, P21). The rows are objects of those
  dependent stores. The list of the KubeadmControlPlanes returns each object
  whole, and with it, in clear, the kubeadm configuration of its spec, as it has
  since the page of the Clusters read the kind: no model types a field of that
  configuration, and no view reads or shows one (SPEC-0011, P3, P4). The page
  lists no KubeadmConfig, which the tree alone lists, and no
  KubeadmControlPlaneTemplate, which no page lists (SPEC-0011, P13), also when a
  Cluster names one of them as its control plane. It holds the read of the
  providers as the page of the Clusters does (SPEC-0006, P20);
- for the details of a KubeadmControlPlane whose namespace the page does not
  read, or reads with a kind that is read once and not followed (SPEC-0004, P19,
  P34), in that namespace alone, through stores of the extension's own, which
  the host never holds: the KubeadmControlPlanes, the Clusters, among which the
  view finds the one that names the control plane, the Machines and the
  MachineHealthChecks, and the template of the infrastructure machines that this
  control plane alone names; no KubeadmConfig, no KubeadmConfigTemplate, no
  KubeadmControlPlaneTemplate, no MachineSet, no MachineDeployment, no
  MachinePool, no ClusterClass, no infrastructure cluster and no
  TenantControlPlane (SPEC-0011, P13, P15;
  `src/renderer/reads/cluster-namespace-read.ts`);
- for the details of a control plane of another provider, under the same
  conditions, in that namespace alone and through stores of the extension's own:
  the Clusters first, since only the reference of one tells that the object is a
  control plane, and nothing more, no definition included, until one of them
  names it; then its kind, at the version that the contract label of its
  definition gives, the Machines, the MachineHealthChecks, the template of the
  infrastructure machines that this control plane alone names in
  `spec.machineTemplate`, and, for a KamajiControlPlane, the
  TenantControlPlanes, on the conditions below. It reads no kind of Cluster API
  as a control plane or as such a template, whatever names one (SPEC-0011, P14,
  P15; `src/renderer/reads/cluster-namespace-read.ts`);
- for the details of a KubeadmControlPlaneTemplate, which open on that page, the
  one template, with one `get` of its name in its namespace each time they open,
  through the API that the host registers for the kind, and nothing else: no
  list, no watch and no store of the kind, in any view, since a list returns the
  kubeadm configuration of every template in clear. The answer holds that of the
  one template, which no model types and no view shows. The details keep the
  answer while they are open, say when it was read, and do not follow the
  template; its class comes from its own owner references. One module names the
  kind for a read, `src/renderer/reads/control-plane-template-read.ts`, and the
  check of Safety, `src/renderer/read-only.test.ts`, holds it to that one `get`
  and every other module to no read of the kind (SPEC-0011, P4, P13, P15,
  "Safety");
- for the page of the ClusterClasses, through the stores of the host as the
  dependent stores of its list, in the namespaces of the filter, the Clusters,
  which give the count of the Clusters of each class, by the one rule by which a
  class reference finds its class, and the templates of the providers that the
  classes name, which the links of the details alone take (SPEC-0012, P4, P13,
  "The reads"). The status model takes of each of those Clusters the Cluster and
  its class: the page reads no MachinePool, no Machine and no control plane, so
  the model leaves out of that health the MachinePools and notes it. A template
  is read through the API that the host registered for its kind at the version
  that the class writes, one store for each version that the classes name, with
  no definition; where the host has no such API it has no store, and the details
  say so. No KubeadmConfigTemplate and no KubeadmControlPlaneTemplate is listed
  (SPEC-0012, P8, P13). What the words of the count and of the section Clusters
  of the details share, the names, where the Clusters were counted and why they
  were not, is `src/common/views/class-clusters.ts`. The page holds the read of
  the providers as the page of the Clusters does (SPEC-0006, P20). The list
  returns each class whole, and the extension types no field that holds what a
  variable is set to or what a patch writes (SPEC-0012, P1);
- for the details of a ClusterClass whose namespace the page does not read, or
  reads with a kind that is read once and not followed (SPEC-0004, P19, P34), the
  same kinds in the namespace of the class alone, through stores that the host
  never holds: the ClusterClasses, the Clusters and the templates of the
  providers that this class names, and no other kind (SPEC-0012, P14;
  `src/renderer/reads/cluster-namespace-read.ts`);
- for the form that creates a Cluster, while it is open, through stores that the
  host never holds: the ClusterClasses to choose from and the Clusters, for the
  names that are taken and the newest version of a class, over the whole cluster,
  or in each namespace that the host knows when the list of the whole fails or
  the host reads no whole cluster; and the ClusterResourceSets of the namespace of
  the form. Namespace by namespace the first ten of a kind are followed and the
  others read once, since the page under the form holds watches of its own
  (SPEC-0004, P19); the Clusters of the namespace of the form are always followed.
  It reads no template of a class. A namespace whose ClusterClasses or
  ClusterResourceSets could not be read is named, and the rest is offered. The
  reads end as the form closes, but for that of the Clusters after a create that
  was accepted, which waits 5 seconds at most for the new Cluster before its
  details open. The form alone reads the schemas of the variables of a
  class (SPEC-0024, P13, P14; `src/renderer/reads/creation-reads.ts`);
- for the page of the health checks, through the stores of the host, in the
  namespaces of the filter, the MachineHealthChecks as the store of its list,
  and, as its dependent stores, the Clusters, for the pause of a check and for
  the link to its Cluster, and the Machines, of which the status model takes
  those of the Cluster of the check that its targets name, for its health and
  for the targets that are unhealthy (SPEC-0013, P2, P5, P13;
  `machineHealthCheckPageKinds` of `src/renderer/reads/page-stores.ts`). It
  names no kind of a provider, so it asks for no definition of one, and it
  lists no KubeadmConfig, no Node, no Pod, and neither the template nor the
  request of a remediation, and reads no Secret. It holds the read of the
  providers as the page of the Clusters does (SPEC-0006, P20);
- for the details of a MachineHealthCheck whose namespace the page does not
  read, or reads with a kind that is read once and not followed, and for its
  panel in the details of the host where no such page is mounted, the same three
  kinds in the namespace of the check alone, through stores of the extension's
  own: the MachineHealthChecks, of which it shows one and finds the others that
  watch its targets, the Clusters and the Machines, and no other kind and no
  definition (SPEC-0013, P13; `MACHINE_HEALTH_CHECK_VIEW_KINDS` of
  `src/renderer/reads/cluster-namespace-read.ts`);
- for the page of the drain rules, through the stores of the host, in the
  namespaces of the filter, the MachineDrainRules as the store of its list, and,
  as its dependent stores, the Clusters and the Machines, whose labels say which
  Machines a rule applies to (SPEC-0013, P9, P10, P13;
  `machineDrainRulePageKinds` of `src/renderer/reads/page-stores.ts`). It names
  no kind of a provider, so it asks for no definition of one, and it lists no
  Node and no Pod, which a rule selects in the workload cluster, and reads no
  Secret. It holds the read of the providers as the page of the Clusters does
  (SPEC-0006, P20);
- for the details of a MachineDrainRule whose namespace the page does not read,
  or reads with a kind that is read once and not followed, and for its panel in
  the details of the host where no such page is mounted, the same three kinds in
  the namespace of the rule alone, through stores of the extension's own: the
  MachineDrainRules, of which it shows one and finds those tried before it, the
  Clusters and the Machines, and no other kind and no definition (SPEC-0013,
  P13; `MACHINE_DRAIN_RULE_VIEW_KINDS` of
  `src/renderer/reads/cluster-namespace-read.ts`). No view of a Cluster and no
  tree reads the kind;
- for the page of the ClusterResourceSets, through the stores of the host, in
  the namespaces of the filter, the ClusterResourceSets as the store of its
  list, and, as its dependent stores, the Clusters, whose labels and deletion
  say which of them a set reaches now, and the ClusterResourceSetBindings, which
  say what each set applied to each of them (SPEC-0014, "What the views read",
  P5; `clusterResourceSetPageKinds` of `src/renderer/reads/page-stores.ts`). The
  page reads no Secret and no ConfigMap, whose names a set holds, and no other
  kind of the context, since no rule of the model of a set reads one: neither
  the MachineHealthChecks nor the KubeadmConfigs. It holds the read of the
  providers as the page of the Clusters does (SPEC-0006, P20);
- for the details of a ClusterResourceSet whose namespace the page does not
  read, or reads with a kind that is read once and not followed, and for its
  panel in the details of the host where no such page is mounted, the same three
  kinds in the namespace of the set alone, through stores of the extension's
  own, and no other kind and no definition (SPEC-0014, P4;
  `CLUSTER_RESOURCE_SET_VIEW_KINDS` of
  `src/renderer/reads/cluster-namespace-read.ts`). What the details show is one
  pure function over the row of the set, `clusterResourceSetDetailsOf` of
  `src/common/views/cluster-resource-set-details.ts`, for the drawer, the panel
  and the node of the tree, whose row has the Cluster of the tree alone;
- for the page of the IP addresses, through the stores of the host, in the
  namespaces of the filter, the IPAddressClaims as the store of its list, and,
  as its dependent stores, the Clusters, for the pause of a claim, for the floor
  of the threshold of its wait and for the link to its Cluster; the IPAddresses,
  each joined in the row of its claim, or said in a notice over the list when it
  is the address of none; the Machines, one of which names the owner of a claim
  as its infrastructure machine, and which no model of a claim takes; and the
  pools that the claims and the addresses name, of the kinds whose objects have
  a namespace, each kind at the version of the next point, of which it reads the
  name, the
  deletion and the conditions, and no field of the spec (SPEC-0015, "What the
  views read", P4, P5, P8, P9; `ipAddressPageKinds` of
  `src/renderer/reads/page-stores.ts`). A pool of a kind with no namespace is a
  link by its definition alone and is not read, though a page can read such a
  kind (below): the page and the panel of the ExtensionConfigs alone do. A kind of Cluster
  API, which is no pool, is not read for a claim that names it as one. Of the object that
  controls a claim it reads the definition of the kind alone, for the link in
  the details, and no object (SPEC-0015, P7). The page lists no
  MachineHealthCheck, since no rule of the model of a claim reads one, and no
  KubeadmConfig, and it reads no Secret. It holds the read of the providers as
  the page of the Clusters does (SPEC-0006, P20);
- for the details of an IPAddressClaim or of an IPAddress whose namespace the
  page does not read, or reads with a kind that is read once and not followed,
  the same in that namespace alone, through stores of the extension's own, which
  the host never holds: the IPAddressClaims, the IPAddresses, the Clusters, the
  Machines and the pools that the claims and the addresses of that namespace
  name, with the same definitions, and no other kind (SPEC-0015, P7, "What the
  views read"; `src/renderer/reads/cluster-namespace-read.ts`);
- for the page of the runtime extensions, through the stores of the host, the
  ExtensionConfigs as the store of its list, a kind that has no namespace, over
  the whole cluster whatever the filter selects, and, as its dependent store, in
  the namespaces of the filter, the ClusterClasses, for the one field that names
  a handler for their upgrade plan (SPEC-0015, "What the views read", P11;
  `extensionConfigPageKinds` of `src/renderer/reads/page-stores.ts`). The
  namespaces that the selector of an extension matches come from the store of
  the namespaces of the host, with their labels, which the host loads itself and
  the extension never does (`src/renderer/reads/host-namespaces.ts`); where that
  store holds no label, the view says that it cannot tell which match. The page
  reads no Secret, whose name an annotation can hold, and no Service, and no
  definition of a kind of a provider. It holds the read of the providers as the
  page of the Clusters does (SPEC-0006, P20);
- for the panel of an ExtensionConfig in the details of the host, where that
  page is not mounted or does not follow one of the two kinds (SPEC-0004, P19,
  P34), the same two in the same places, through two stores of
  the extension's own, never registered, under a `PageReads`, as the page of
  the providers has them (SPEC-0015, "What the views read";
  `src/renderer/reads/extension-configs-read.ts`). A change of the filter reads
  the ClusterClasses again, and not the ExtensionConfigs. The endpoint and the
  settings of an extension come from one module,
  `src/common/parsers/extension-config.ts`, which answers no value that a view
  may not show (SPEC-0015, P14);
- for the page of the providers, whose rows are no objects of a kind but the
  providers themselves, from the definitions and from the read of the providers
  with its inventory, which it holds as the overview does (SPEC-0016, P1, P13):
  the Clusters and the Machines, in the namespaces of the filter, for the
  Clusters that each provider serves, through two stores of the extension's own,
  built with the API that the host registered for each kind and never
  registered, since no list layout loads them there (SPEC-0016, "The reads";
  `src/renderer/reads/served-clusters-read.ts`).
  The details of a provider read nothing more: their sections are pure functions
  over its row, `src/common/views/provider-details.ts`, drawn by
  `src/renderer/details/provider-details.tsx`. The settings of an object of the
  operator come from the closed list of one module,
  `src/common/views/operator-settings.ts`, the one that reads the spec of these
  objects but for its version (SPEC-0016, P9), and the page that lists a kind
  from one table, `src/common/views/kind-pages.ts` (SPEC-0016, P8). The
  Deployment of a controller is a link to the details of the host, and no object
  of the operator, no entry of the inventory, no Secret and no ConfigMap is a
  link (SPEC-0016, P10). The views reach these details, and the page of a kind
  with no parameter, through two members of `ViewHost`, `openProvider` and
  `openPage`, which `viewDoors` makes as it makes the others (SPEC-0016, P14);
- the objects of the providers that those kinds reference, at the version
  that the contract label of their definition gives, and, for an IPAM pool
  whose definition carries no such label, at its storage version when it is
  served, else at the served version of the highest priority (SPEC-0015, P4);
- the definitions of those kinds, from the store of definitions of the host,
  or each read by its name when the user may not list them, for those labels,
  and, for the pools and for the objects that control the claims, for their
  versions and their scope;
- for a Cluster whose control plane is a KamajiControlPlane, and only while
  the Kamaji extension of the organization, `@freelensapp/kamaji-extension`,
  is enabled in Freelens, the TenantControlPlanes of `kamaji.clastix.io` at
  `v1alpha1`, for their name, their namespace and their owner references
  alone, never their Secrets: the one kind of another project that the
  extension reads, for the row Tenant of the details of such a control plane
  (SPEC-0001, "Notes and deviations"; SPEC-0028, P14 to P17). The page of the
  Clusters and that of the control planes read them through the store of the
  host, as a dependent store of their list, and a view of one Cluster, the tree
  and the details of a KamajiControlPlane that have stores of their own through
  one more, on the namespace of the Cluster, built once their first loads have
  ended (SPEC-0011, P15). Without the Kamaji extension nothing of that group is
  requested;
- for the details of one object, in each drawer of the extension that shows one,
  while they are open, the events about it: one list of the Events of the core
  group, at `v1`, which the host asks for in pages of 500, and one watch, both
  in the namespace of the object alone, whatever the filter selects, `default`
  for an object with no namespace, and both by the field selector
  `involvedObject.uid=<uid>`, through a store and an API of the extension's own,
  which the host never holds; never through the store of the Events of the host,
  which the extension neither loads nor subscribes. A list that is refused or
  that fails starts no watch, a watch that the cluster refuses is ended and
  said, and nothing is polled. The panel in the details of the host reads no
  event, since the host draws a section of its own there (SPEC-0017, P2, P6, P7;
  `src/renderer/reads/events-read.ts`);
- for the page of the tree of a Cluster, once the first loads of the tree have
  ended, the Warning events of its namespace: one list and one watch of the
  Events of the core group, at `v1`, whatever the number of nodes, in the
  namespace of the Cluster alone and by the field selector `type=Warning`,
  through one more store of the same module, which the read of the tree holds,
  refreshes and ends with its others. The tree neither waits for it nor fails
  with it, the rules above for a list or a watch that is refused hold for it
  too, and an event about an object that is no node of the tree is neither drawn
  nor counted. The details of a node, open over the tree, read the events of
  their object by the requests of the point above (SPEC-0017, P8, P9, P12;
  `src/renderer/reads/cluster-namespace-read.ts`,
  `src/common/views/tree-events.ts`);
- for the confirmation of the deletion of a Cluster, and for nothing else, the
  Nodes of the management cluster, at `v1`: one list as it opens, over the whole
  cluster, with no watch and no store, through a client that
  `KubeJsonApi.forCluster` gives for the cluster of the frame. Of each Node it
  keeps the name, `spec.providerID` and the annotations
  `cluster.x-k8s.io/cluster-name` and `cluster.x-k8s.io/cluster-namespace`. The
  request ends with the confirmation. After 5 seconds with no answer, or after a
  refusal, the confirmation says that it was not checked, and lets the user go
  on; an answer that comes later still counts (SPEC-0026, P5, P10, P11;
  `src/renderer/reads/management-nodes-read.ts`).

It never lists or watches a workload cluster, and reads there one Node, on a
click, as the next section says. It never reads a Secret outside the two
kubeconfig actions, which hand it only to the user who asked: after their
confirmation the main process sends one GET, for the Secret
`<cluster>-kubeconfig`, and no store, list or watch holds it (SPEC-0022, P3).

## Another cluster, on a click

The way from a Machine or a MachinePool to its Node, and back, crosses two
clusters of the catalog (SPEC-0023):

- **The read.** `src/renderer/reads/other-cluster-read.ts` alone asks a cluster
  that is not that of the frame: one GET of one Node, Machine or MachinePool by
  its name, through `Renderer.K8s.getResource`, which goes by the main process
  of the host. `KubeJsonApi.forCluster` of another cluster does not work in a
  frame: its request is stopped by CORS. Only a connected cluster is asked, and
  an answer after 10 seconds counts as none.
- **The search and the proof** are pure functions, `node-search.ts` and
  `node-identity.ts` of `src/common/views/`, one for both ways: the entry that
  the labels of SPEC-0022 name, then the cluster of the frame, then every other
  connected one. Nothing opens without the proof that the two objects are a
  pair.
- **The visit.** A frame cannot move the window to another cluster, so it hands
  main a visit (`src/common/visits/messages.ts`,
  `src/renderer/visits/channel.ts`). Main keeps one, in memory alone, goes to
  the cluster and tells the frames that something arrived, with no argument
  (`src/main/visits.ts`); a component that draws nothing, in the frame of each
  cluster, takes the visit of its own cluster, once, and opens the details
  (`src/renderer/visits/arrival.tsx`). A visit older than two minutes opens
  nothing.
- **Connecting.** Only "Connect and open" makes the window go to a cluster that
  is not connected, which connects it. Main refuses it for an entry whose labels
  are not those of that Cluster, so that no message connects a cluster that the
  user added by hand; the frame of that cluster then reads the Node and proves
  it, on arrival.

## Processes

| Process  | What runs there                                                                                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Renderer | Every view, and every write to the management cluster                                                                                                                                                                                                                          |
| Main     | The kubeconfig of a workload cluster: the one GET of its Secret, the entries of the catalog with their files, and the file that the user saves (`src/main/kubeconfig/`; SPEC-0022); and the visits, which move the window to another cluster (`src/main/visits.ts`; SPEC-0023) |

For the kubeconfig a frame asks the main process by one channel, `kubeconfig`,
with `invoke` and never with a `broadcast`, which would reach every frame and
the log. The message names the management cluster and the Cluster, and the
answer is a state with what its words need: no part of the Secret comes back.
The types and the guards of both sides are in
`src/common/kubeconfig/messages.ts`. The visits have channels of their own,
whose one `broadcast` has no argument.

## Shared decisions

- **Versions.** Only `v1beta2` of a Cluster API kind is requested. Objects
  created at `v1beta1` reach the views converted by the project. Deprecated
  forms are shown with a label and never written.
- **Provider objects.** Their kinds are known only at run time. They are
  shown inside the views of the extension, through the references that name
  them; without access to the definitions, a reference is shown as text.
- **Status.** Health, activity and the weight of each condition come from
  pure functions that the lists, the details and the overview share
  (SPEC-0001, H1 to H3). An unknown value is Unknown, never Healthy.
- **The Machines of an object.** A Machine belongs to the object that controls
  it, by its owner references, never by a label or a name. How many an object
  has, by their health, is one function, `src/common/views/machine-counts.ts`,
  for the details of a MachinePool, of a control plane, of a MachineSet and of a
  MachineDeployment, whose Machines are those of its MachineSets, over the
  results that the model gives each Machine (SPEC-0009, P10). The members of a
  control plane are `control-plane-members.ts` beside it, with the cells of the
  list of the Machines, and in the tree with the results that the tree computed
  for its nodes, so that a member reads the same in every place; what their
  table gives up as it narrows is a pure function too, `member-columns.ts`
  (SPEC-0011, P10).
  The kinds whose Machines the page of the Machines lists by the parameter
  `owner` are a table, `OWNER_KINDS` of `owner-address.ts`, that a kind joins
  with a row; a row names in `through` the kind of the objects that hold the
  Machines of its owner, when the owner controls those and no Machine itself, as
  a MachineDeployment controls its MachineSets (SPEC-0009, P10). The control
  planes of the other providers join it at run time, from the references of the
  Clusters read (SPEC-0011, P11).
- **The Machines of an object that does not own them.** The targets of a
  MachineHealthCheck are the names of its `status.targets`, and never what its
  selector selects: `src/common/views/health-check-targets.ts` is the one
  reading of them, for the details of the check, for the checks that watch a
  Machine and for the parameter `health-check` of the page of the Machines. The
  selector tells only which Machines the check skips or has not counted yet
  (SPEC-0013, P4). The filters of that page by such an object are the table
  `OBJECT_FILTERS` of `object-filter.ts`, that a kind joins with a row
  (SPEC-0013, P8). The Machines that a MachineDrainRule applies to are those of
  its namespace whose labels, with those of their Cluster, one entry of its
  `spec.machines` selects: `src/common/views/drain-rule-machines.ts` is the one
  reading of that, for the list and the details of the rules, for the row Drain
  rules of a Machine and for the parameter `drain-rule` (SPEC-0013, P10).
- **The details of a MachineDeployment and of a MachineSet.** What the two share
  is written once, and takes the kind: the pure functions of
  `src/common/views/replica-details.ts`, the parts of the sections and the view
  of one object, with its states, its clock and its reads, of
  `src/renderer/details/replica-details.tsx`, and the drawer of
  `replica-details-drawer.tsx` beside it, as
  `src/renderer/pages/replica-list.tsx` holds what their two lists share. Each
  kind has its own sections in a module of its own, which the shared ones never
  import (SPEC-0009, P7). The view of one object and the drawer serve the
  MachineHealthChecks too, a kind with no replicas and no template, whose
  sections are in `machine-health-check-details.tsx` (SPEC-0013, P6), and the
  MachineDrainRules, a kind that names no Cluster and has no status, whose
  sections are in `machine-drain-rule-details.tsx` (SPEC-0013, P10).
- **The details of a control plane.** Those of a KubeadmControlPlane and those
  of a control plane of another provider are the sections of two modules,
  `control-plane-details` and `other-control-plane-details`, each a set of pure
  functions in `src/common/views/` with its component in
  `src/renderer/details/`. What the two say of the same fact, the Cluster and
  the topology of the Place, the counters, the versions, the count of the
  Machines and the conditions, is one function, which both call. The drawer of
  the page and the details of the node in the tree choose between the two by the
  kind (SPEC-0011, P5, P14).
- **The host.** The pages of the extension take out the row selection and
  the row menu of the host and open their own details; the kinds that have a
  page are listed in `customResources`. The page of the tree of a Cluster has no
  list layout of the host: it draws the `Table` of the host with virtual rows,
  inside an element of its own with the role `treegrid`, which takes the keys
  and the focus and owns the rows that the list draws (SPEC-0005, P9, P18).
- **The stores of the host.** A page reads its stores as the host reads those
  of its own lists: the list layout of the host subscribes the store of the
  page and, as its dependent stores, those of the kinds that its model reads,
  one load of the namespaces of the filter and its watch for each, again when
  the filter changes. Each store reaches the layout through one adapter of the
  page, which passes the reads of the store, tells the page each load and each
  failure, and selects nothing and removes nothing. The page loads nothing
  itself, takes its rows and the context of the model from the namespaces that
  each store has loaded, and says in words every read that the cluster refused
  or that failed (SPEC-0004, P19, P25). The page also builds one store of the
  class of its model, once in the frame of the cluster, and never loads,
  registers or subscribes it: its public `context` is the one way in which the
  extension API tells whether the host follows a list that it reads over the
  whole cluster, which the page says when it does not (SPEC-0004, P34).
- **The budget of the watches.** The host opens one watch for each store and
  each namespace of a load, and the browser holds 256 streams open at most for
  the frame of a cluster: a watch past them waits until another ends, with no
  error, and what the frame asks for next waits behind it. So a page has a
  budget of 200 watches, its stores times the namespaces of the load. Past it,
  where the host may read and follow the whole cluster, its stores are given
  every namespace that the frame knows, one list and one watch each, while the
  page goes on showing the namespaces of the filter; elsewhere its stores are
  followed in the order of the layout while the budget lasts, and a notice names
  the kinds read once. `PageReads` decides it for every page, with the pure
  functions of `src/common/views/read-state.ts`, and `listNotices` says it, or
  `listNoticesOfSources` for the page of the control planes, whose rows are of
  several kinds, or `servedClustersNotices` for that of the providers, to whose
  rows the kinds that it reads give a number alone (SPEC-0016, P11): a page
  takes its adapters from the one and its notices from the
  other, and decides nothing itself (SPEC-0004, P19, "Notes and deviations").
  The store of a kind that has no namespace is one load and one watch of the
  whole cluster, whatever the filter selects, which the host always follows: the
  state holds it under the namespace "", which a change of the filter neither
  unloads nor makes wait, so it is loading, read, refused or failed, and never
  read in part (`scope` of `KindDescriptor`; SPEC-0015, "What the views read").
  The page of the tree of a Cluster has no budget and needs none: each of its
  stores, that of its Warning events among them, reads one namespace, with one
  watch.
- **The stores of a view of one Cluster.** The details of a Cluster, and the
  panel in the details of the host, take their Cluster and its context from the
  stores of the page when the filter of the page selects the namespace of the
  Cluster and every kind of the page is followed (SPEC-0004, P19, P34).
  Otherwise they read that namespace through stores of their own: one of the
  class of the model of each kind, and one of a generic class for each kind of a
  provider that the Cluster names, each built with the API that the host
  registered for its kind, never registered, loaded once on that namespace and
  then watched, until the view closes (SPEC-0004, P31). The page of the tree of
  a Cluster reads through such stores always, with the kinds of the tree, the
  kinds of the providers that the references of what it read name and its
  ClusterClass, as one read whose kinds are a parameter; it shows the tree once
  the first load of each has ended, and its refresh loads every store again,
  keeping what they hold until each answers (SPEC-0005, P6, P13, P23). The
  stores that it builds only then, for the tenant of a KamajiControlPlane and
  for the Warning events of the namespace, are none of those first loads, and
  are refreshed and ended with the others (SPEC-0028, P16; SPEC-0017, P8). The
  details of a Machine follow the same rule for one Machine: the page of the
  Machines publishes its reads while it is mounted, with its Machines and the
  objects of the providers that they name, and a view of one Machine whose
  namespace those reads do not cover, or cover with a kind that is read once and
  not followed (SPEC-0004, P19, P34), reads through the same read with the kinds
  of SPEC-0008, P7, named after the Machine, which finds its Cluster from
  `spec.clusterName` once the Machines of the namespace are read, and only then
  reads what the Machine and its Cluster name. The details of a MachinePool
  follow it for one pool, from the reads that the page of the MachinePools
  publishes under the same two conditions, or through the same read with the
  kinds of SPEC-0010, "The reads", named after the pool, whose Cluster it finds
  the same way, and those of a MachineDeployment and of a MachineSet for one
  object of the kind, each with the reads of its own page and the kinds of
  SPEC-0009, P13. Those of a KubeadmControlPlane follow it for one control
  plane, with the reads of the page of the control planes or the kinds of
  SPEC-0011, P15; its Cluster is the one of the namespace whose reference names
  it, found among those read, and never one taken from a name (SPEC-0011, P2).
  The details of a ClusterClass follow it for one class, from the reads that the
  page of the ClusterClasses publishes, under the same two conditions, or
  through the same read with the kinds of SPEC-0012, P14, named after the class,
  which has no Cluster of its own and follows no reference of the contract. A
  view of one Cluster takes the reads of a mounted page only when they are those
  of a list of Clusters, since the contexts of the pages of the Machines, of the
  MachineDeployments, of the MachineSets and of the MachinePools hold no
  ClusterClass and no infrastructure cluster, that of the page of the control
  planes no MachineDeployment and no infrastructure cluster either, and that of
  the page of the ClusterClasses no Machine, and a view of one Machine, of one
  MachineDeployment, of one MachineSet, of one MachinePool, of one
  KubeadmControlPlane or of one ClusterClass only when they are those of a list
  of its own kind (SPEC-0008, P7, "Notes and deviations"; SPEC-0009, P13;
  SPEC-0010, "Notes and deviations"; SPEC-0011, P15; SPEC-0012, P14).
- **Another extension.** The extension knows that another extension is there
  from `Common.App.getEnabledExtensions()` of the extension API, the names of
  the packages of the enabled extensions, which is observable: a view reads it
  while it renders, in an observer, and follows an extension enabled, disabled
  or uninstalled with no reload. It links to what the other extension shows,
  its panel in the details of the host, and reads for it only what the link
  needs; a kind that it reads for that is served or not as the store of
  definitions of the host says, or, when that store cannot be read, as the
  APIs that the host registers from the discovery of the cluster say, looked
  up with no request, and no definition of that kind is read by its name
  (SPEC-0028, P15 to P17).
- **The controllers of the providers.** One read for the frame of a cluster,
  `ProvidersRead`, which the page of the Clusters and the read of one Cluster,
  for its details, the panel in the details of the host and the tree, hold
  while they are mounted, and which the last of them lets go by a microtask:
  the Deployments that carry the label of a provider and the kinds of the
  Cluster API Operator, over the whole cluster whatever the filter selects, or,
  after a refusal there, in the namespaces of the filter, which it then
  follows, the Deployments first, as far as 25 watches go, its share of what the
  browser holds open.
  `controllers` of every context comes from it, the Deployments of a
  provider first, else the `Ready` of its object of the operator, so that the
  mark Controller not available reads the same on every view. A source that is
  refused or that fails is held back alone, and the model notes the
  controllers that it does not know, with no notice over a list or a tree but on
  the page of the providers, whose rows come from this read (SPEC-0016, P11);
  the details say it in one line after their notes. A read that is not followed,
  by
  the host or past those watches, keeps its marks, with its time and the notice
  of SPEC-0004, P34; the
  tree waits for the first read before it computes its expansion (SPEC-0006,
  P3, P10, P20). A holder says what it needs: the overview and the page of the
  providers alone need the `Provider` objects of `clusterctl` too (SPEC-0016,
  P13), whose store starts as the first of them takes the read and stops alone,
  by the same microtask, as the last lets it go, and which no view takes
  `controllers` from, waits for or says in a line of the details.
- **Writes.** Each write has its own spec and a confirmation that names its
  target. A write on what a managed topology owns goes to the topology of the
  Cluster. The extension never writes a `status`, never removes a finalizer and
  never turns off a check of a webhook. One module sends every write, every dry
  run and every question about a permission,
  `src/renderer/writes/cluster-writes.ts`, to the cluster of the frame alone,
  through the client of the host that takes any path, and only what its closed
  list `ALLOWED_WRITES` holds, by verb, resource and field; a line marked
  `checkOnly` can be sent as a dry run and not as a write. A write has one of
  four verbs, which `src/common/views/write-requests.ts` describes as plain
  data: a PATCH of a value, which tests the uid of the object and the value that
  the user saw; a PATCH of one annotation, set or taken off, which tests the
  same; a DELETE, whose uid, policy and all the rest are in its body, since a
  query beside a body is ignored (SPEC-0021, K1); and a create, whose body holds
  `apiVersion`, `kind`, `metadata` and `spec` and nothing else, and which reads
  the whole answer for its warnings and its causes (SPEC-0024). A DELETE and a
  mark have no dry run: the module throws on one before anything leaves. After
  an answer to a write that does not say whether it was written, the module
  reads the object once and says what it found; so it does after a 422 of a
  PATCH or of a DELETE, and after a 409 of a DELETE, which is the answer for
  another uid and for a conflict of the storage. For a create it looks for the
  name, after no 4xx, and takes the object for its own only when it holds every
  value that was sent; the confirmation asks for that look again before a second
  send, and sends no create of another name when the look cannot read. A write
  with no uid throws before anything leaves, but a create, which has none. No
  read follows a dry run. Whether the project would check a new Cluster against
  its ClusterClass is an answer of the
  status model, `acceptsClusters` of `src/common/status/cluster-class.ts`
  (SPEC-0003, P8), which no view derives. An action is data, an `Action` of
  `src/renderer/writes/action-state.ts`, and one dialog shows it, mounted once
  for the frame in `clusterFrameComponents`, outside the pages, so that an
  outcome is told also when the page that asked is gone. The check of Safety,
  `src/renderer/read-only.test.ts`, holds that module to its list and to rules
  of its own, and finds no write in any other (SPEC-0018, G1, G2, G4, G7, G8).
- **The scaling**, of a MachineDeployment, of a MachineSet, of a MachinePool and
  of a control plane. Who may be scaled, what is written and what the confirmation
  says are pure functions, `scalingOf` for the workers, `controlPlaneScalingOf`
  for a control plane of any kind and `scalePlanOf` for the confirmation of both,
  of `src/common/views/scaling.ts`, over the answers that the row Desired has
  already, so that the row and the action never disagree. Where the topology sets
  the number, the target of the write is the Cluster, and its `place` is the field
  in the topology; when the place changes while the confirmation is open, the plan
  has a problem and no write. The same answers for the table Parts of a Cluster
  come from `partScalingsOf` of `src/common/views/part-scaling.ts`, one for each
  entry, from what the details of the Cluster have read. The button and its form
  are `ScaleButton` of `src/renderer/details/scale-button.tsx`, over the
  `ActionButton` that the restart has too, which `ReplicasSectionView` draws in the
  row Desired of the three places that share it, for the kinds that give it a
  `Scaling`; `PartScaleButton` of the same module is that of a part. The mounted
  button hands the object of each render to the open confirmation, which so follows
  the live value (SPEC-0018, P1 to P5). For a part the table does it, by
  `useFollowedPart`, which finds the entry again by its kind and its name, since the
  row of an entry goes with it.
- **A write through a list** of an object names its item by its index, as a JSON
  patch does, and tests its name in the same request, so that an entry that moved
  is never written in the place of another (SPEC-0018, G2). `placeOfItem` of
  `src/common/views/write-requests.ts` makes the guard and the path of such a
  write, and `itemOf` reads them back. The closed list has `<n>` in the place of
  the index, which `placeOfPath` puts there, and the module throws on a path
  through a list with no test of the name. When the answer does not say what
  happened, or is a 422, the read after the write looks for the item by its name,
  with `indexOfItem`, in its own list alone: it can say that the entry moved, that
  its number changed, or that it is gone. The first writes of this kind are the
  numbers of the workers in a topology.
- **The dry run before a control plane of a topology.** The API server takes any
  number in a topology, and a number that the control plane refuses then stops the
  whole topology. So the plan has a `check` beside its write: the same number as a
  dry run on the control plane that the Cluster names (SPEC-0018, G10, P6). The
  number of a control plane of another provider is written, or checked, on the
  line of the closed list for any group, which `isOnLine` keeps off the groups of
  Kubernetes; the kind and its plural come from the definition that the
  view read for the reference of the Cluster.
- **The pause of a Cluster.** What a view knows of it is one value, `PauseInput`
  of `src/common/views/pause.ts`: the Cluster, its objects, each with the result
  of the status model, and the kinds that are loading or could not be read.
  `src/common/views/pause-reads.ts` makes it, by `pauseInputOf` from the reads
  that the drawer of the list and the panel in the details of the host share,
  and by `treePauseInputOf` from the nodes of a tree with their statuses. No
  read is added for it. Over it `pause.ts`, pure, says which of Pause and Resume
  is offered (`pauseVerbsOf`), builds the request with every word of its
  confirmation (`pausePlanOf`), and gives the row "Paused objects"
  (`pausedObjectsOf`), so that the row and the confirmation speak of the same
  objects. What asks a pause of an object, whether the object says it, and
  whether its spec changed since its controllers observed it is a `PauseWord` of
  the status model, the member `pause` of its result, which no view derives.
  `src/renderer/details/pause-button.tsx` draws the icons of the toolbar, the
  text button and the row, over one `Action`: what it is given is a function
  that reads the stores again, a `PauseSource`, and not a value, since an open
  confirmation calls it at each render and follows what the cluster says.
  Such an action rests on several values and not on one, which its plan gives as
  text, the `basis`: when it changes, the confirmation reads "Changed". One
  request can change two fields of an object, the second in `also`, and every
  `test` of it comes before every change (SPEC-0019, P1 to P6, "The requests").
- **The pause of the rollouts** of a MachineDeployment (SPEC-0019, P7) is another
  field of another object, and shares with the pause of a Cluster no function, but
  the type of its plan, `PausePlan`, and the words of `PAUSE_ACTION_WORDS`. `src/common/views/rollout-pause.ts`, pure, gives the row
  Rollouts (`rolloutsRowOf`), which action it ends with and why it is off
  (`rolloutsPauseOf`), and the request with the words of its confirmation
  (`rolloutsPlanOf`), over the object, the results of the status model for it and
  for its Cluster, and the Cluster as the view read it: no read is added for it.
  `RolloutsItem` of `src/renderer/details/rollouts-item.tsx` draws the row in the
  three places, over `ActionButton`.
- **The restart of a rollout** (SPEC-0020) is an action on a MachineDeployment and
  on a KubeadmControlPlane. Who sets the date, whether the object may be restarted,
  what is written, what the confirmation says and what the row Rollout after
  counts are pure functions of `src/common/views/restarting.ts`, over what the
  view has read already: no read is added for them. Where the topology sets the
  date, the target of the write is the Cluster, and its `place` is the field in the
  topology, as for the scaling: `fieldOfEntry`, which finds an entry by its name at
  each render, and `fieldOfControlPlane` give the target, the place and the value to
  both. When the place changes while the confirmation is open, the plan has a problem
  and no write (P2, P4). What it has in common with
  any action on an object with Machines, those two functions, the target of the
  request, the deletion, an activity of the status model and the words of the drain, is in
  `src/common/views/action-facts.ts`. The row is `RolloutAfterItem` of
  `src/renderer/details/rollout-after.tsx`, the same for both kinds, and its button
  is `RestartButton` of `src/renderer/details/restart-button.tsx` over
  `ActionButton` of `src/renderer/details/action-button.tsx`, the button of any
  action beside a field: on, or off with its reason, and the confirmation that it
  opens, which follows the object as the mounted button has it at each render.
- **The clock of the API server.** A date written by a clock of the computer that
  is ahead would hold a restart, and one that is behind would spare Machines. So
  a plan writes `SERVER_NOW` of `src/common/views/write-requests.ts` and no date,
  and `sendWrite` turns it into one once, at the click, for the request and for
  the read after it.
  `src/renderer/writes/server-clock.ts` keeps by how much the `Date` header of the
  last answer to `cluster-writes.ts` differs from the clock of the computer, those
  of 500 and above left out, which the proxy of Freelens can give by itself; the
  question about the permission, sent as the confirmation opens, brings the first.
  The row and the button compare a date with now by the same difference
  (SPEC-0020, P3, "The clock").
- **The deletion of a Cluster.** It is one DELETE of the Cluster: its controller
  deletes the rest, in its order. Two pure modules decide what the view says.
  `src/common/views/cluster-deletion.ts` takes what the details of the Cluster
  read, `deletionReadsOf`, and gives whether the deletion is offered, off with
  why, or not there, `deletionOf`, and the whole confirmation, `deletionPlanOf`;
  its numbers and its states are those that the details show, from the same
  functions. `src/common/views/self-managed.ts` says whether the Cluster is the
  management cluster itself, by two proofs, `selfManagedOf`: a Node with the two
  annotations of this Cluster, and a Node whose provider ID is that of one of
  its Machines or of its MachinePools. Both refuse the deletion, and one alone
  warns, since an annotation can be old. The Nodes come from
  `src/renderer/reads/management-nodes-read.ts`, the second module, beside
  `cluster-writes.ts`, that may call `KubeJsonApi.forCluster`: the check of
  Safety holds it to one `get` of the one path `/api/v1/nodes`, and every other
  module to no read of the Nodes. The button, `DeleteClusterButton` of
  `src/renderer/details/delete-cluster-button.tsx`, is in the toolbar of the two
  drawers that show a Cluster. What it is given is a function that reads the
  stores again, a `DeletionSource`, so that an open confirmation follows the
  cluster; only the uid of the opening never changes, and it is the precondition
  of the request (SPEC-0026, P1 to P8, P11).
- **The deletion of a Machine.** What a control plane loses with one of its
  Machines is an answer of the status model, `memberRemovalOf` of
  `src/common/status/control-plane.ts`, and so is why it holds a deletion that
  has begun, `heldByControlPlane`: no view counts members or a quorum by itself.
  `src/common/views/member-removal.ts` takes their input, the Cluster, its
  control plane and its control plane Machines, from the reads that the views of
  a Machine have already. Over them `src/common/views/machine-actions.ts`, pure,
  says whether Delete is offered or why it is off (`machineActionsOf`), and
  gives the one DELETE with every word of its confirmation (`deletionPlanOf`);
  why the Node is left as it is comes from the function that tells the stages of
  a deletion, `nodeCauseOf` of `src/common/views/machine-details.ts`, so that
  the confirmation and the stages after it do not disagree. The icon is
  `MachineToolbar` of `src/renderer/details/machine-toolbar.tsx`, given to the
  `toolbar` of the drawer; like every icon of a toolbar it is drawn by
  `ToolbarIcon` of `src/renderer/details/toolbar-icon.tsx`. The drawer over the tree holds the `ClusterSource` of
  its page already, and gives the icon and the stages of a deletion an index
  with the Clusters added, which that of the tree does not hold; that of the
  page of the Machines is outside the view that makes the reads, which hands its
  source up through `onSource`, and takes it back as it goes. The panel in the
  details of the host gives no `onSource`, and so has no icon. The plan of the
  open confirmation is a function that reads the source again at each call,
  since other members can turn unhealthy meanwhile, while the uid in the DELETE
  is the one of the Machine at the click that opened it (SPEC-0021, P1, P3 to
  P7).
- **The marks of a Machine**, three annotations. Which are set, and whether a
  health check has acted on the forced one, is `marksOf` of
  `src/common/status/machines.ts`, by the presence of the key and never by its
  value. `src/common/views/machine-marks.ts`, pure, takes the offer of the
  deletion, `machineActionsOf`, and adds what a mark rests on: the owner of the
  Machine and the health checks that watch it, by `watchOf` of
  `src/common/views/health-check-targets.ts`, with what holds each back, by
  `heldBackOf` of `src/common/views/health-check-details.ts`. It says which items
  are offered or why they are off (`markActionsOf`), and gives the one
  `AnnotationPatch` with every word of its confirmation (`markPlanOf`), where what
  a remediation shares with a deletion is in the words of the deletion. The import
  goes one way, from the marks to the deletion. Who set a mark last is
  `writerOfMark` of `src/common/views/managed-fields.ts`, over the three keys in
  its closed list. `ALLOWED_WRITES` has one line for each key and none for another
  annotation. The menu is `MachineMarksMenu` of
  `src/renderer/details/machine-marks-menu.tsx`, which `MachineToolbar` draws
  beside its icon, over the same source of the reads; the row Marks of the three
  places that show a Machine takes its lines from `markLinesOf` of
  `src/common/views/machine-details.ts` (SPEC-0021, P1 to P4, P6, P7).
- **The kubeconfig of a workload cluster.** The section Access of the details of
  a Cluster, `src/renderer/details/access-section.tsx` over the pure functions
  of `src/common/views/cluster-access.ts`, takes its rows from the entries of
  the catalog, by the labels that the main process gives them, and sends no
  message to ask for them. Its actions open the confirmation of every other: at
  its button `sendWrite` hands a `KubeconfigRequest` to the main process, by the
  one `invoke` of the extension. Open, which asks nothing, and the menu of the
  catalog, where the dialog of the host asks, hand it by `tellMain`, which takes
  no write to a cluster. In main `ipc.ts` trusts no message: it checks each field
  and, but for a removal, which the catalog asks for too, that the frame which
  sends is that of the management cluster it names; it serves one at a time, an
  "open" apart. `secret-read.ts` sends the one GET; `usable-kubeconfig.ts` builds
  a kubeconfig of a closed list of fields, and refuses the rest with a reason of a
  closed list; `entries.ts` keeps one copy and one record for each cluster in
  the folder of the extension, and publishes them as a source of the catalog,
  which it takes away as the extension stops; `save-file.ts` writes the file
  that the user chose. `src/renderer/catalog-menu.ts` adds "Remove from
  Freelens" and "Settings" to the menu of an entry. The one library, `js-yaml`,
  is bundled, and parses the text in the main process alone. The check of Safety
  holds each of these modules to what it may import and name (SPEC-0022, "The
  modules", "Safety").
- **The upgrade of a Cluster** that has a topology writes `spec.topology.version`
  alone (SPEC-0025). Whether it is offered, its form, what it writes and says and
  the rows of its preview are pure functions of `src/common/views/upgrading.ts`,
  over the answers of the section Topology and the parts that the view read; no
  health and no activity is derived there. The steps come from
  `src/common/views/upgrade-plan.ts`, from the version of now and from what the
  ClusterClass lists. That plan is for the confirmation alone, before the write:
  every other view shows the plan that the project wrote in the status.
  `UpgradeButton` of `src/renderer/details/upgrade-button.tsx` draws the button,
  the form and the preview, in the row Version asked of the three places of that
  section. Two requests of it are new to the module of the writes. A line of
  `ALLOWED_WRITES` marked `checkOnly` lets a dry run ask the control plane for
  the first version of the plan, and is never written; for the control plane of
  another provider it admits any kind whose group has a dot and is not that of
  the Clusters, that of the bootstrap or one of Kubernetes. And
  `readClusterClass` reads one ClusterClass by its name, with one GET and no
  watch, when the view did not read it: a store of the host would tell its
  failure in a notification.
- **The form that creates a Cluster** (SPEC-0024). It is an `Action` as any
  other, which `createClusterAction` of
  `src/renderer/details/create-cluster-form.tsx` makes for the two buttons that
  open it, on the page of the Clusters and in the drawer of a ClusterClass, with
  the reads of `src/renderer/reads/creation-reads.ts`. Its input holds what the
  user typed and nothing else: what the form fills, what it refuses, the body,
  the path of each field in it and the place of each refusal are pure functions
  of that input and of what was read, in `src/common/views/cluster-creation.ts`,
  so that a class or a namespace that changes needs no copy of anything. What a
  variable is, how it is drawn, checked and sent, and whether the cluster looked
  at it, is `src/common/views/variable-schemas.ts`, the one module that reads the
  schemas of a class, from `unknown`: no model gains a field. The object that the
  form shows is the body of the request, written as text by
  `src/common/views/yaml-text.ts`, the one import of `js-yaml` in the frame, which
  takes the writer alone from it. A row of the form is
  `CreationField` of `src/renderer/details/creation-field.tsx`, for the fields of
  the form and for those of the variables, which
  `src/renderer/details/variable-fields.tsx` draws; the button of the drawer is
  `ActionButton` of `src/renderer/details/action-button.tsx`. The form judges
  only what it can judge as the project does: the rest is left to the dry run,
  whose refusals it places by their path and never by their words.
- **Secrets.** The content of a Secret, of bootstrap data, and the fields of
  KubeadmConfig and KubeadmControlPlane that hold a join token, a password
  or the content of a file are never shown and never logged. Of the kubeconfig
  of a workload cluster three facts are shown, none a credential: the address of
  its server, the kind of its credential and the end of its certificate
  (SPEC-0022, P9). What the tree says
  of the kubeadm configuration of a KubeadmConfig or of its template, numbers
  and words of a closed set, comes from one function, `kubeadmConfigSummaryOf`
  of `src/common/views/kubeadm-config-summary.ts` (SPEC-0014, P10), and a
  message that can quote it is cut by one other, `shownMessage` of
  `src/common/status/shown-message.ts` (P12).
- **Feature gates.** They are not read. The views follow the objects that
  exist.
- **Namespaces.** A view of one Cluster loads its objects in the namespace
  of the Cluster, whatever namespaces the filter selects: by the label
  `cluster.x-k8s.io/cluster-name`, by `spec.clusterName`, by the references
  of its objects and by the selectors that match it. Through stores of its
  own, it reads that namespace alone: a ClusterClass in another namespace is
  not read for it, and the status model notes it (SPEC-0004, P31); its
  `controllers` come from the read of the providers, which it holds
  (SPEC-0006, P20). The tree of a Cluster reads its ClusterClass in the
  namespace that the class reference names, which may be another (SPEC-0005,
  P6).
- **Freelens.** `engines.freelens` is `^2.2.0`, and the jobs of CI run
  Freelens 2.2.0 alone: the extension follows the latest release of Freelens
  (SPEC-0001, A8, amended in its "Notes and deviations"). From 2.2.0 the host
  guards every component that the extension registers with an error boundary of
  its own; a part of a view that must fail alone, such as the details over a
  list or a part of the overview, sits in the `Renderer.Component.ErrorBoundary`
  of the host (AGENTS.md, "Renderer Components").
