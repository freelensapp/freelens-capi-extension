# Architecture

How the extension reaches Cluster API, what runs in which process, and the
decisions that the specs share, as they are now. A spec records a decision
when it is taken; this document follows when a later spec changes one. The
facts behind each decision are in
[SPEC-0001](../specs/SPEC-0001-reconnaissance.md).

The last sections are the reference of the code, which AGENTS.md names but does
not repeat: the files, the models, what each page reads, the pages with their
entries in the sidebar, and the details.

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
- **An answer that is given once is used whatever became of its effect.** Main
  gives a visit to the first frame that asks for it, and in `React.StrictMode`
  the first mount asks, is cleaned up, and gets the answer: a `cancelled` flag
  there loses the visit, in Freelens dev alone. The cleanup of `VisitArrival`
  ends its subscription, and nothing else (SPEC-0023, "Notes and deviations").
- **`KubeJsonApi.forCluster` in a frame reaches the cluster of that frame.** For
  another it compiles, and CORS stops the request: `TypeError: Failed to fetch`.
  `Renderer.K8s.getResource` reaches another, and only `askOtherCluster` calls
  it (SPEC-0023, "Notes and deviations").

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
  another uid and for a conflict of the storage. A guard of a PATCH marked
  `toEnter`, as the test of the pause beside an upgrade, says only whether the
  write may enter: the read takes a value that is there for one that arrived,
  whatever that field is by then. A guard with no mark is a part of what was
  written, as the other form of a pause. For a create it looks for the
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
  row of an entry goes with it. A value that the read after a write found, and that
  the view does not have yet, comes from the dialog, as the second argument of
  `Action.plan` and as `now` of the form and of the preview: `scalingFrom` makes of
  it the `Scaling` that the view will have, so that the words, the name to type and
  the write start from one number. `upgradingFrom` and `restartFrom` do the same for
  an upgrade and for a restart.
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
  for its Cluster, the Cluster and the MachineSets as the view read them, and the
  time of the API server: no read is added for it. Whether the pause holds a new
  number back is `heldScalingOf`, and which MachineSet a new number goes to
  `pausedScalingOf`, the one place that says how the project picks it. The scaling
  asks both, over the MachineSets that its row has in `sets`, or the counters of the
  object where those were not read (SPEC-0018, F13).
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
  request, the deletion, an activity of the status model, what holds a new Machine
  back (`newMachineHoldOf`), each action with its own words, and those of the drain,
  is in `src/common/views/action-facts.ts`. The row is `RolloutAfterItem` of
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
  `src/common/status/control-plane.ts`, and so are why it holds a deletion that
  has begun, `heldByControlPlane`, and for which of the others it makes no new one
  yet, `notReadyForAnother`: no view counts members or a quorum by itself.
  `src/common/views/member-removal.ts` takes their input, the Cluster, its
  control plane and its control plane Machines, from the reads that the views of
  a Machine have already. Over them `src/common/views/machine-actions.ts`, pure,
  says whether Delete is offered or why it is off (`machineActionsOf`), and
  gives the one DELETE with every word of its confirmation (`deletionPlanOf`);
  why the Node is left as it is, and how long its Pods and its volumes are waited
  for, come from the functions that tell the stages of a deletion, `nodeCauseOf`
  and `nodeWaitOf` of `src/common/views/machine-details.ts`, so that the
  confirmation and the stages after it do not disagree. The icon is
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
  user typed and nothing else, what was typed for a variable with the form of its
  field: what the form fills, what it refuses, the body, the path of each field in
  it and the place of each refusal are pure functions of that input and of what
  was read, in `src/common/views/cluster-creation.ts`, so that a class or a
  namespace that changes needs no copy of anything. What a variable is, how it is
  drawn, checked and sent, also when it was typed for another class, and whether
  the cluster looked at it, is `src/common/views/variable-schemas.ts`, the one
  module that reads the schemas of a class, from `unknown`: no model gains a
  field. The object that the form shows is the body of the request, written as
  text by `src/common/views/yaml-text.ts`, the one import of `js-yaml` in the
  frame, which takes the writer alone from it. A row of the form is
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
  of the host ("The error boundaries", below).

## The files

What each folder and each module holds, with the spec that asked for it.
AGENTS.md, "Architecture", has one line for each folder.

### The files of the main process

```text
src/
  main/index.ts                  # Main entry (Main.LensExtension)
  main/kubeconfig/               # The kubeconfig of a workload cluster (SPEC-0022): the one GET of a Secret
                                 #   (secret-read.ts), what of it can be added (usable-kubeconfig.ts), the copies, the
                                 #   records and the source of the catalog (entries.ts), the file that the user saves
                                 #   (save-file.ts), and the messages of the frames (ipc.ts)
  main/visits.ts                 # The one visit that main keeps, in memory, from the frame of a cluster to that of
                                 #   another: it moves the window, tells the frames and gives the visit once; the one
                                 #   module that broadcasts (SPEC-0023, "Going there")
  common/kubeconfig/             # What a frame and main say to each other about it, and the labels of an entry
                                 #   (messages.ts)
```

### The files of the pages

```text
src/
  renderer/catalog-menu.ts       # "Remove from Freelens" and "Settings" in the menu of an entry (SPEC-0022, P12, P13)
  renderer/index.tsx             # Renderer entry (Renderer.LensExtension): every registration
  renderer/api/                  # The models: Cluster at v1beta2 (cluster/), Machine at v1beta2 (machine/),
                                 #   MachineDeployment at v1beta2 (machine-deployment/), MachineSet at v1beta2
                                 #   (machine-set/), MachinePool at v1beta2 (machine-pool/), KubeadmControlPlane at
                                 #   v1beta2 (kubeadm-control-plane/), with its KubeadmControlPlaneTemplate beside it,
                                 #   ClusterClass at v1beta2 (cluster-class/), MachineHealthCheck at v1beta2
                                 #   (machine-health-check/), MachineDrainRule at v1beta2 (machine-drain-rule/),
                                 #   ClusterResourceSet at v1beta2 (cluster-resource-set/),
                                 #   IPAddressClaim and IPAddress at v1beta2
                                 #   (ip-address-claim/, ip-address/), ExtensionConfig at v1beta2 (extension-config/),
                                 #   the kinds that the view of Clusters reads as the context of the status model and those
                                 #   that the tree of a Cluster adds, and the Deployments of the providers and the
                                 #   `Provider` of `clusterctl` that the read of the providers reads (context/), and
                                 #   their shared types, the spec of a Machine and the template of the Machines of a
                                 #   kind with replicas among them
  renderer/pages/                # The page of the Clusters and its list (SPEC-0004), the page of the tree of a
                                 #   Cluster (SPEC-0005), the overview of a management cluster, its parts and the
                                 #   list of its Clusters (SPEC-0006), the page of the Machines and its list
                                 #   (SPEC-0008), the pages of the MachineDeployments and of the MachineSets and their
                                 #   lists (SPEC-0009), on one body (replica-list.tsx), the page of the MachinePools and
                                 #   its list (SPEC-0010), the page of the control planes of every provider and its list
                                 #   (SPEC-0011), the page of the ClusterClasses and its list (SPEC-0012), the page of the
                                 #   health checks and the page of the drain rules and their lists (SPEC-0013), the page
                                 #   of the ClusterResourceSets and its
                                 #   list (SPEC-0014), the page of the
                                 #   IP addresses, its list and the notice of the addresses with no claim
                                 #   (unclaimed-addresses.tsx; SPEC-0015, P1, P9), the page of the runtime extensions and
                                 #   its list (SPEC-0015, P10), and the page of the providers installed
                                 #   (SPEC-0016), with the parts that it shares with the overview (provider-parts.tsx),
                                 #   and with what the lists of the kinds of a Cluster share, in one module
                                 #   (kind-list.tsx), and every way from a view to another, in one module too
                                 #   (view-doors.ts)
```

### The files of the details

```text
src/
  renderer/details/              # The details of a Cluster (SPEC-0004): the drawer that the page opens over its list,
                                 #   the view of one Cluster and the panel in the details of the host; the details of
                                 #   a node of the tree, in the drawer that its page opens over the tree (SPEC-0005);
                                 #   and the details of a Machine (SPEC-0008): its sections, one content
                                 #   (machine-details.tsx) for the drawer that its page opens over its list, for the
                                 #   panel in the details of the host and for the details of its node in the tree (P1),
                                 #   with the Status section that a node of the tree, a Machine, a MachineDeployment, a
                                 #   MachineSet, a MachinePool, a control plane, a ClusterClass, a MachineHealthCheck, a
                                 #   ClusterResourceSet, an IPAddressClaim, an IPAddress, an ExtensionConfig and an
                                 #   object of the Cluster API Operator, in the details of its provider, share
                                 #   (node-status.tsx); the details of a MachinePool (SPEC-0010), its sections one
                                 #   content too (machine-pool-details.tsx) for the same three places (P1), and those of
                                 #   a MachineDeployment and of a MachineSet (machine-deployment-details.tsx,
                                 #   machine-set-details.tsx; SPEC-0009, P7), with what the two share, the view of one
                                 #   object among it (replica-details.tsx), the button Scale of their row Desired and of
                                 #   those of a MachinePool and of a control plane, and of each part of a topology, with
                                 #   its form (scale-button.tsx; SPEC-0018, P2, P4, P5), the
                                 #   button Upgrade of the row Version asked of a Cluster, with its form and its preview
                                 #   (upgrade-button.tsx; SPEC-0025, P1, P3, P6), and
                                 #   one drawer (replica-details-drawer.tsx); that view and that drawer serve those of a
                                 #   MachineHealthCheck too
                                 #   (machine-health-check-details.tsx; SPEC-0013, P6), those of a ClusterResourceSet
                                 #   (cluster-resource-set-details.tsx; SPEC-0014, P4 to P8) and of a MachineDrainRule,
                                 #   which no node of the tree shows (machine-drain-rule-details.tsx; SPEC-0013, P10),
                                 #   those of an IPAddressClaim and of an IPAddress (ip-address-details.tsx; SPEC-0015,
                                 #   P7), on that view of one object too, with one drawer (ip-address-details-drawer.tsx),
                                 #   whose sections Pool and Address alone the tree shares,
                                 #   those of an ExtensionConfig (extension-config-details.tsx,
                                 #   extension-config-details-drawer.tsx; SPEC-0015, P11), which the tree does not have,
                                 #   the two sections that the nodes of a KubeadmConfig and of its template add in the
                                 #   tree, the one view of the two kinds (bootstrap-details.tsx; SPEC-0014, P10, P11),
                                 #   and of a ClusterClass (cluster-class-details.tsx; SPEC-0012, P7) the same way, over
                                 #   what they share with those of a Machine, the metadata of the host, the Cluster of
                                 #   an object, a reference, a copy control and a disclosure (reference-sections.tsx),
                                 #   and over the rows that every kind with a template of Machines has, its Machines
                                 #   counted by their health among them (replica-sections.tsx; SPEC-0010, P2; SPEC-0009,
                                 #   P10); the sections of a KubeadmControlPlane (control-plane-details.tsx; SPEC-0011,
                                 #   P5), one content for the same three places (P15), over the same rows, with its
                                 #   Members in control-plane-members.tsx (P10), its Rollout, its Remediation and its
                                 #   Certificates in control-plane-rollout.tsx (P12); those of a control plane of
                                 #   another provider, for its page and for the tree (other-control-plane-details.tsx;
                                 #   P14), with the Place that the two share (control-plane-place.tsx); the expiry of the
                                 #   certificates
                                 #   of a Machine, which its own details and those of its control plane share
                                 #   (certificates.tsx; SPEC-0008, P5); the actions on a Machine, in the toolbar of its
                                 #   drawer and of that of its node (machine-toolbar.tsx; SPEC-0021, P1), with the menu
                                 #   of its three marks (machine-marks-menu.tsx; P2);
                                 #   the frame of the drawers of the kinds
                                 #   (details-drawer.tsx), and on it the shell for a kind whose whole details are not
                                 #   there yet, which no page takes now (SPEC-0014),
                                 #   from the row of their list (kind-details-drawer.tsx), the drawer of a control plane
                                 #   of any provider (SPEC-0011), from the row of its list too, with those sections,
                                 #   with the view that has stores of its own and the panel of a KubeadmControlPlane
                                 #   (control-plane-details-drawer.tsx), and in the same drawer the details of a
                                 #   KubeadmControlPlaneTemplate, from their own read
                                 #   (control-plane-template-details-drawer.tsx, control-plane-template-details.tsx),
                                 #   with the button that opens them from a control plane and from a class
                                 #   (template-door.tsx; SPEC-0011, P13), and the drawer of a provider, which is no
                                 #   object, with its sections (provider-details-drawer.tsx, provider-details.tsx;
                                 #   SPEC-0016); how the drawers close and give the focus back, in one module
                                 #   (drawer-focus.ts); and the events of the object of a drawer, its last section and
                                 #   the line of its newest Warning (events-section.tsx; SPEC-0017, P1, P4)
                                 #   The icon of an action in the toolbar of a drawer (toolbar-icon.tsx) and the bin of a
                                 #   Cluster, with the action that it opens (delete-cluster-button.tsx; SPEC-0026, P1, P2)
                                 #   The form that creates a Cluster, as an `Action` with its two panes
                                 #   (create-cluster-form.tsx), one row of it (creation-field.tsx) and the fields of the
                                 #   variables (variable-fields.tsx; SPEC-0024, P1 to P9)
```

### The files of the reads and of the writes

```text
src/
  renderer/reads/                # How a view reads the stores of the host: the adapter of each store, the reads of a
                                 #   mount, the stores of the page, the definitions, the context of the frame, and the
                                 #   stores of its own that a view of one Cluster, of one Machine (SPEC-0008, P7), of
                                 #   one MachineDeployment or of one MachineSet (SPEC-0009, P13), of one MachinePool
                                 #   (SPEC-0010, "The reads"), of one control plane (SPEC-0011, P15), of one
                                 #   ClusterClass (SPEC-0012, P14), of one MachineHealthCheck or of one
                                 #   MachineDrainRule (SPEC-0013, P13) or of one ClusterResourceSet (SPEC-0014, P4)
                                 #   reads outside the page, with the kinds of that view,
                                 #   the details or the tree, the reads that a mounted page publishes for such a view,
                                 #   what a view reads of the host before it reads a TenantControlPlane of Kamaji
                                 #   (SPEC-0028, P15, P16), the budget of the watches that a page holds open
                                 #   (page-reads.ts; SPEC-0004, P19), and the read of the providers, one for the frame,
                                 #   which every view holds, with the inventory of `clusterctl` while the overview or
                                 #   the page of the providers holds it (SPEC-0006, P3, P20; SPEC-0016, P13); the
                                 #   Clusters and the Machines that this page counts (served-clusters-read.ts;
                                 #   SPEC-0016, P13); the kinds of both lists of the Clusters, the page of the Clusters
                                 #   and the overview, and of the lists of the Machines, of the MachineDeployments, of
                                 #   the MachineSets, of the MachinePools, of the control planes, of the ClusterClasses,
                                 #   of the health checks, of the drain rules, of the ClusterResourceSets, of the IP
                                 #   addresses and of the runtime extensions, in page-stores.ts; the two kinds of the
                                 #   panel of an ExtensionConfig (extension-configs-read.ts) and the namespaces that the
                                 #   host holds (host-namespaces.ts; SPEC-0015, "What the views read"); the read of one
                                 #   KubeadmControlPlaneTemplate by its name, one `get` with no store
                                 #   (control-plane-template-read.ts; SPEC-0011, P15); the read of the events of one
                                 #   object, with the store of the Warning events of a tree
                                 #   (events-read.ts; SPEC-0017, P2, P8)
                                 #   The one list of the Nodes of the management cluster, for the confirmation of a
                                 #   deletion alone (management-nodes-read.ts; SPEC-0026, P5, P11)
                                 #   The reads of the form that creates a Cluster, from its opening to its close
                                 #   (creation-reads.ts; SPEC-0024, P14)
  renderer/writes/               # The one module that sends to the cluster, with the closed list of what it may write
                                 #   (cluster-writes.ts; SPEC-0018, G8), the one open action of the frame, with the
                                 #   states of its confirmation in their order (action-state.ts), that confirmation,
                                 #   registered in `clusterFrameComponents` (action-dialog.tsx; G4), and the clock of the
                                 #   API server, by its last answer (server-clock.ts; SPEC-0020, P3)
  renderer/reads/other-cluster-read.ts # The one read of a cluster that is not that of the frame, one GET on a click
                                 #   (SPEC-0023, "The requests")
  renderer/visits/               # The way of the window to another cluster (SPEC-0023): the messages to main
                                 #   (channel.ts), the component that receives a visit and draws nothing, registered in
                                 #   `clusterFrameComponents` (arrival.tsx), and how a frame opens its object
                                 #   (open-target.ts)
  renderer/components/           # What the views share: the marks of state, the notices, and a name that breaks between
                                 #   its words (breakable.tsx)
  renderer/icons/                # The icon of the root entry of the sidebar
```

### The files of the status model

```text
src/
  common/parsers/                # The parsers of the status model (SPEC-0003), and what a view may show of the endpoint
                                 #   and the settings of an ExtensionConfig (SPEC-0015, P14), and the order of two IP
                                 #   addresses (ip-address.ts; SPEC-0015, P2), each with its unit test
  common/status/                 # The status model (SPEC-0003): statusOf, conditionsOf and healthCheckOf in index.ts, the
                                 #   rules of each family of kinds, the reason of a deprecated condition
                                 #   (deprecated-reason.ts; SPEC-0014, P6), freshness, activity and tone, each with its
                                 #   unit test; whether a new Cluster would be checked against a ClusterClass
                                 #   (`acceptsClusters` of cluster-class.ts; SPEC-0003, P8); what a control plane loses
                                 #   with one of its Machines, and why it holds the deletion of one
                                 #   (control-plane.ts; SPEC-0021, P5, P7); and the one function that keeps back, or
                                 #   cuts, a message that a view never shows whole (shown-message.ts; SPEC-0014, P12)
  common/visits/messages.ts      # The messages of a visit, their channels and their guard (SPEC-0023, P9, P10)
  common/views/node-*.ts         # The way to a Node and back as pure functions: the proof that two objects are a pair
                                 #   (node-identity.ts), the search over the clusters of the catalog (node-search.ts)
                                 #   and every word of the button and of its line (node-words.ts; SPEC-0023)
```

### The files of the views

```text
src/
  common/views/                  # The pure functions of the views: the context of the model, the state of the reads,
                                 #   the references, the availability of a kind, the objects of the Cluster of a filter
                                 #   and the Clusters of the ClusterClass of one (cluster-filter.ts; SPEC-0009, P5;
                                 #   SPEC-0012, P4), which Clusters a ClusterResourceSet reaches (add-on-reach.ts;
                                 #   SPEC-0014, P5) and which sets are of the Cluster of a filter (add-on-filter.ts;
                                 #   SPEC-0014, P3), how many are of one Cluster, for its section Add-ons
                                 #   (cluster-add-ons.ts; SPEC-0014, P3), when a view evaluates the model again
                                 #   (next-change.ts), the cells of a list, what the kinds with replicas share of who sets
                                 #   them, of their counters, of their versions and of their state (replica-cells.ts;
                                 #   SPEC-0009, P3, P6, P8; SPEC-0010, P4, P5, P7), the cells of a MachineDeployment
                                 #   (machine-deployment-cells.ts; SPEC-0009, P2, P6), those of a MachineSet
                                 #   (machine-set-cells.ts; SPEC-0009, P4, P6), those of a MachinePool with
                                 #   what the one field that the view reads of its infrastructure pool answers
                                 #   (machine-pool-cells.ts; SPEC-0010, P4, P6), those of a control plane of any
                                 #   provider (control-plane-cells.ts; SPEC-0011, P2, P8) and those of a ClusterClass
                                 #   (cluster-class-cells.ts; SPEC-0012, P4 to P6), what they share with its details of
                                 #   the Clusters that use it (class-clusters.ts), those of a MachineHealthCheck
                                 #   (health-check-cells.ts; SPEC-0013, P2), its details (health-check-details.ts; P6)
                                 #   with its targets (health-check-targets.ts; P4), the forms of what a user wrote
                                 #   (health-check-forms.ts; P7) and what the topology of its Cluster says of it
                                 #   (health-check-topology.ts), which Machines a MachineDrainRule applies to
                                 #   (drain-rule-machines.ts; P10), its cells (drain-rule-cells.ts; P9) and its details
                                 #   (drain-rule-details.ts; P10), the cells of a ClusterResourceSet
                                 #   (cluster-resource-set-cells.ts; SPEC-0014, P2) and the data of its details
                                 #   (cluster-resource-set-details.ts; SPEC-0014, P5 to P8), the summary of a kubeadm
                                 #   configuration, which this module alone reads (kubeadm-config-summary.ts; P10), and
                                 #   the two sections of the nodes of the bootstrap kinds (bootstrap-details.ts; P10,
                                 #   P11), what a cell says of a kind
                                 #   that its row joins and that was not read (joined-kinds.ts), how a claim, its
                                 #   IPAddress, its owner and its Machine find each other (ip-addresses.ts; SPEC-0015,
                                 #   P5, P8, P9) with the cells of a claim (ip-address-cells.ts; SPEC-0015, P2) and the
                                 #   data of the details of a claim and of an address (ip-address-details.ts; SPEC-0015,
                                 #   P7), the cells of an ExtensionConfig (extension-config-cells.ts; SPEC-0015, P10)
                                 #   and its details (extension-config-details.ts; SPEC-0015, P11), the revisions of the
                                 #   MachineSets of a
                                 #   MachineDeployment (revisions.ts; SPEC-0009, P4), the address, with the kind of its
                                 #   object for a page of several kinds (SPEC-0011, P7), the owner by which the list of
                                 #   the Machines is filtered (owner-address.ts; SPEC-0010, P3), the other objects by
                                 #   which it is (object-filter.ts; SPEC-0013, P8), the state and the
                                 #   sections of the details, those of a Machine in machine-details.ts (SPEC-0008, P1,
                                 #   P5, P6), whether a Machine may be deleted, what that writes and what its confirmation
                                 #   says in machine-actions.ts, over what the view read of its control plane in
                                 #   member-removal.ts (SPEC-0021, P3 to P6), the same for its three marks in
                                 #   machine-marks.ts (P2 to P4, P6),
                                 #   those of a MachinePool in machine-pool-details.ts (SPEC-0010, P1), those
                                 #   of a MachineDeployment in machine-deployment-details.ts and of a MachineSet in
                                 #   machine-set-details.ts, with what the two share in replica-details.ts (SPEC-0009,
                                 #   P7), those of a control plane of another provider in other-control-plane-details.ts
                                 #   (SPEC-0011, P14), those of a KubeadmControlPlane in control-plane-details.ts (P5),
                                 #   with its Members, which are also the lookup of its Machines for its other sections,
                                 #   in control-plane-members.ts and what their table gives up as it narrows in
                                 #   member-columns.ts (P10), its rollout and its remediation in
                                 #   control-plane-rollout.ts (P12), those of a KubeadmControlPlaneTemplate in
                                 #   control-plane-template-details.ts (P13), those of a ClusterClass, with the reading
                                 #   of a template that it names or holds, in cluster-class-details.ts (SPEC-0012, P7,
                                 #   P8, P16), the certificates of a control plane Machine in certificates.ts
                                 #   (SPEC-0008, P5), who wrote an object that holds a kubeadm configuration in
                                 #   managed-fields.ts (SPEC-0011, P4), with who wrote a field that an action writes
                                 #   (SPEC-0018, G3), whether an object may be scaled, what that writes and what its
                                 #   confirmation says in scaling.ts (SPEC-0018, P1 to P8), with the same for each part
                                 #   of a topology in part-scaling.ts (P2, P4), the pause of a Cluster, what
                                 #   offers it, its requests and its words in pause.ts, over what each view reads of it in
                                 #   pause-reads.ts (SPEC-0019), the pause of the rollouts of a MachineDeployment, its
                                 #   row, its requests and its words in rollout-pause.ts (SPEC-0019, P7), whether a
                                 #   rollout may be restarted, what that writes and
                                 #   says, and the row Rollout after in restarting.ts (SPEC-0020, P1 to P8), the same of
                                 #   the upgrade of a Cluster in upgrading.ts, with the steps of its plan in
                                 #   upgrade-plan.ts (SPEC-0025, P1 to P9), what the actions share in action-facts.ts, the
                                 #   field of a part in the topology of its Cluster and what holds a new Machine back
                                 #   among it (SPEC-0018, G2, F11, F12), the section Topology of a Cluster with the
                                 #   stages of its upgrade in
                                 #   cluster-topology.ts (SPEC-0012, P11, P12), what a Machine, a MachinePool, a
                                 #   MachineDeployment, a MachineSet, a KubeadmControlPlane and a ClusterClass share in
                                 #   reference-sections.ts, the rows of every kind with replicas in replica-sections.ts
                                 #   (SPEC-0010, P2), the Machines of an object counted by their health in
                                 #   machine-counts.ts (SPEC-0009, P10), and the tree of a Cluster, its rows, its
                                 #   address, its cells, its keys, the details of its nodes, the annotations that they
                                 #   show, the label selector of any kind that has one (label-selector.ts; SPEC-0005, P7;
                                 #   SPEC-0013, P7), the names of the variables and of the
                                 #   patches with the few members that a view shows beside them (variable-names.ts;
                                 #   SPEC-0012, P1), and the tenant of a KamajiControlPlane with its row (SPEC-0028,
                                 #   P14, P17), what the read of the providers holds, with the lines that the details
                                 #   say of it (SPEC-0006, P20), and the functions of the overview: its address, its
                                 #   numbers and what needs a look, the evaluation in slices, the filter of its list,
                                 #   and the rows of "Why", of "What is changing" and of its providers (SPEC-0006, P2 to
                                 #   P5, P7 to P10, P12), the objects of each Cluster with the cell Where of its list
                                 #   (P6), the rows of the providers, which the overview and their page share
                                 #   (provider-rows.ts), with the cells, the search and the details of that page
                                 #   (provider-cells.ts, provider-details.ts), the settings of an object of the operator
                                 #   (operator-settings.ts) and the page that lists a kind (kind-pages.ts; SPEC-0016,
                                 #   P8, P9), the form that creates a Cluster, what fills it, what it refuses, its body
                                 #   and the place of each refusal (cluster-creation.ts), the schemas of the variables
                                 #   of a class, for that form alone (variable-schemas.ts), and its object as text, the
                                 #   one import of js-yaml in the frame (yaml-text.ts; SPEC-0024, P2 to P10, P13), the
                                 #   rows, the states and the words of the events of an object
                                 #   (events.ts; SPEC-0017, P3, P4, P6), and what the column Events of the tree says of
                                 #   each node and of the objects under it (tree-events.ts; SPEC-0017, P9, P10), and a
                                 #   write as plain data, a value, a mark, a deletion or a create, with what it sends,
                                 #   its line in the confirmation and the words of its outcomes
                                 #   (write-requests.ts; SPEC-0018, G2, G4, G7; SPEC-0021, SPEC-0024), each tested.
                                 #   The deletion of a Cluster, whether it is offered and what its confirmation says
                                 #   (cluster-deletion.ts; SPEC-0026, P2, P4, P6, P8), whether the Cluster is the
                                 #   management cluster itself (self-managed.ts; P5), and the section Access of a Cluster
                                 #   with its confirmations (cluster-access.ts; SPEC-0022), each tested
```

### The files of the tests

```text
test/freelens-extensions.ts      # Runtime stub of @freelensapp/extensions for Vitest
test/element-nesting.ts          # Setup of every file of unit tests: fails the case that draws an element where HTML
                                 #   does not allow it, by what React writes in the console
test/status-objects.ts           # The objects of the fixtures of SPEC-0002 that the unit tests of the model start from
test/fixture-sets.ts             # The fixtures of SPEC-0002, read from their files for the unit tests of the views
test/fixture-coherence.ts        # What the objects of one set say of each other, their counters, the words and the times
                                 #   that they repeat, the steps of an upgrade, held against the lines of the
                                 #   controllers (SPEC-0012, P15), and the claims and the addresses of an IPAM provider
                                 #   (SPEC-0015, P15)
test/fixture-coherence.test.ts   # Unit tests of it: on captured sets, on the six of a managed topology, the one of the
                                 #   IP addresses and bootstrap-content, with the words of their messages, and on a set
                                 #   with one thing wrong for each rule
test/host-stores.ts              # Stores and APIs of the host on the stub, for the unit tests of the pages
test/status-views.ts             # The model read with the context that a view builds from a set of objects
test/provider-sources.ts         # What the read of the providers holds, as plain data, for the unit tests (SPEC-0006)
test/tree-sources.ts             # The reads of the tree of a Cluster over a set of objects, for the tests of the tree
test/type-shapes.ts              # The shape of an interface of a model, against which the tests of the models of a
                                 #   MachineDeployment and of a MachineSet read the fixtures
test/environment.test.ts         # Unit tests of the scripts of the test environment
test/workflows.test.ts           # The rules of the workflows: how long a job may take, what starts it, and the scripts
                                 #   that it runs (SPEC-0002); and the report of the tests
test/long-suite.test.ts          # Unit tests of the long suite: its steps, their limits and the table of the guide
test/readme.test.ts              # The README and docs/permissions.md against the code and the files that they name: the
                                 #   kinds, the writes, the two roles, the links and the pictures (SPEC-0027, T2)
test/try-it.test.ts              # TRY-IT.md against the closed list of the writes, each named by a mark of a step, and
                                 #   its tour, six scenes each with a link to a heading of the page (SPEC-0027, T4)
test/kamaji-describe.test.ts     # The row of `clusterctl describe cluster` of each Kamaji set against the details
                                 #   (SPEC-0028, P6)
test/restricted-access.test.ts   # Unit tests of the second identity of the restricted session (SPEC-0004, P23)
test/expected-refusals.test.ts   # Unit tests of the refusals, of the 404 of one object that is not there (SPEC-0011),
                                 #   and of the watches that a change of the network aborts, that a session expects and
                                 #   leaves out of its errors
test/extension-cards.test.ts     # Unit tests of what the sessions read on the card of an extension, on the Extensions
                                 #   page: its version and the mark of its provenance
test/frame-recovery.test.ts      # Unit tests of the wait of a second load of a cluster frame for its host, of the limit
                                 #   of a step that a load does without, and of the watch of the shared memory
                                 #   (SPEC-0007)
test/list-search.test.ts         # Unit tests of how the sessions write the search of a list of the host, filled again
                                 #   until the input holds the text alone, and of their wait for the row that it was
                                 #   written for (SPEC-0004 and SPEC-0012, "Notes and deviations")
test/reported-errors.test.ts     # Unit tests of the errors of a session, and of those that each check of a session
                                 #   whose cases share one application gives, each error to one check (SPEC-0008)
test/real-project-checks.test.ts # Unit tests of what the sessions of the real tier compare
test/machines-checks.test.ts     # Unit tests of what the session of the Machines decides of what it reads (SPEC-0008)
test/machine-deployments-checks.test.ts # Unit tests of what the session of the MachineDeployments and of the MachineSets
                                 #   decides of what it reads (SPEC-0009)
test/machine-pools-checks.test.ts # Unit tests of what the session of the MachinePools decides of what it reads
                                 #   (SPEC-0010)
test/control-planes-checks.test.ts # Unit tests of what the session of the control planes decides of what it reads
                                 #   (SPEC-0011)
test/cluster-classes-checks.test.ts # Unit tests of what the session of the ClusterClasses decides of what it reads
                                 #   (SPEC-0012)
test/events-objects.test.ts      # Unit tests of the Events that the session of the events writes and of the rows that it
                                 #   expects, against the rows of `events.ts` (SPEC-0017, "Tests")
test/events-checks.test.ts       # Unit tests of what the session of the events decides of what it reads (SPEC-0017)
test/cluster-resource-sets-checks.test.ts # Unit tests of what the session of the ClusterResourceSets expects of its
                                 #   objects and decides of what it reads (SPEC-0014)
test/bootstrap-nodes.test.ts     # Unit tests of what that session expects of the nodes of the bootstrap kinds, and
                                 #   decides of what it reads there (SPEC-0014, "In Freelens", 4)
test/provider-objects.test.ts    # Unit tests of the objects that the session of the providers applies (SPEC-0016)
test/provider-expectations.test.ts # Unit tests of what that session expects of each provider, against the rows and the
                                 #   sections that the views make of the same objects (SPEC-0016, P2, P7)
test/providers-checks.test.ts    # Unit tests of what that session decides of what it reads (SPEC-0016, "Tests")
test/ip-address-expectations.test.ts # Unit tests of what the session of the IP addresses and of the runtime extensions
                                 #   expects of the claims and of the addresses of the fixtures, against their files and
                                 #   the cells of the views (SPEC-0015)
test/extension-config-expectations.test.ts # Unit tests of what that session expects of the ExtensionConfigs of the
                                 #   fixtures, against their file and the cells of the views (SPEC-0015)
test/ip-addresses-checks.test.ts # Unit tests of what that session decides of what it reads (SPEC-0015, "Tests")
test/ip-addresses-page.test.ts   # Unit tests of what the readers of the two pages give (SPEC-0015)
test/cluster-resource-sets-page.test.ts # Unit tests of what its readers give of the details that the extension draws
                                 #   (SPEC-0014)
test/health-checks-checks.test.ts # Unit tests of what the session of the health checks and of the drain rules decides of
                                 #   what it reads (SPEC-0013, "Tests")
test/health-check-expectations.test.ts # Unit tests of what that session expects of the checks and of the rules of the
                                 #   fixtures, against the model, the cells and the sections of the details (SPEC-0013, P14)
test/health-checks-page.test.ts  # Unit tests of the addresses, the columns and the sections of its readers (SPEC-0013)
test/session-order.test.ts       # Unit tests of the order that the configurations give the sessions: the overview
                                 #   first, in the real tier the sessions of the IP addresses, of the health checks, of
                                 #   the MachineDeployments, of the MachinePools and of the Machines last, in this order
test/machine-expectations.test.ts # Unit tests of what the sessions expect of the Machines of the fixtures, against the
                                 #   model, the cells and the sections of the details on the files of the sets (P9)
test/machine-deployment-expectations.test.ts # Unit tests of what the sessions expect of the MachineDeployments and of the
                                 #   MachineSets of the fixtures, against the files of the sets and the details (SPEC-0009)
test/machine-pool-expectations.test.ts # Unit tests of what the sessions expect of the MachinePools of the fixtures,
                                 #   against the files of the sets and the cells (SPEC-0010, P12)
test/control-plane-expectations.test.ts # Unit tests of what the sessions expect of the control planes of the fixtures,
                                 #   against the files of the sets, the cells and the sections of the details (SPEC-0011)
test/cluster-class-expectations.test.ts # Unit tests of what the sessions expect of the ClusterClasses and of the
                                 #   topologies of the fixtures, against the files of the sets, the cells and the sections
                                 #   of the details (SPEC-0012, P15)
test/upgrade.test.ts             # Unit tests of the steps of `pnpm e2e:upgrade` (SPEC-0012, "Manual verification")
test/fleet.test.ts               # Unit tests of the fleet of the demo: its classes, its Clusters and how each is brought to
                                 #   its state (SPEC-0027)
test/screenshots.test.ts         # Unit tests of what `pnpm screenshots` decides: what no picture may show, its arguments
                                 #   and the profile of the official Freelens (SPEC-0027, T3)
test/upgrade-objects.test.ts     # Unit tests of the objects and of the requests of the steps of the upgrade of a Cluster
                                 #   in the sessions of the actions (SPEC-0025, "Tests")
test/large-cluster.test.ts       # Unit tests of the large Cluster of the session of the tree (SPEC-0005, P22)
test/large-management-cluster.test.ts # Unit tests of the large management cluster of the session of the overview
                                 #   (SPEC-0006, P17)
test/overview-expectations.test.ts # Unit tests of what the session of the overview expects of several states at once
test/controllers-deployments.test.ts # Unit tests of the Deployments of the session of the controllers (SPEC-0006, P21)
test/add-on-objects.test.ts      # Unit tests of the ClusterResourceSets, their Clusters and their bindings, each in a
                                 #   state of its own, that the session of the ClusterResourceSets applies (SPEC-0014,
                                 #   "The fixtures")
test/request-checks.test.ts      # Unit tests of what the sessions decide of the requests of the renderer: those of
                                 #   `kamaji.clastix.io` and those that read a Secret (SPEC-0028, "Safety"), those at
                                 #   `v1beta1`, those for the KubeadmConfigs (SPEC-0008, "Safety") and those for the
                                 #   `scale` subresource (SPEC-0010, "Safety"), and the watches that wait, those that
                                 #   are open, and the namespaces that they cover, for the budget of a page (SPEC-0004,
                                 #   P19, "Notes and deviations")
test/node-visits.test.ts         # Unit tests of what the steps of the way to a Node make and decide, the count of the
                                 #   GETs in the main log among them (SPEC-0023, "Tests")
test/definition-fields.test.ts   # Unit tests of what the sessions read of a definition, with a jsonpath and no schema
test/pre-review-*.test.ts        # Unit tests of the walk of the pass before a milestone review (SPEC-0007): its
                                 #   catalog, the functions that judge what it reads, and that its modules write nothing
test/tree-read-rows.ts           # The rows of the page of the tree as the sessions read them, made from its cells
test/tree-*.test.ts              # Unit tests of what the sessions of the tree read and decide, and of their
                                 #   expectations, against the model and the tree of the fixtures
test/real-project/               # Tests of the real tier, `*.tests.ts`: S7 on the real project, and its expectations
```

### The other folders

```text
environment-tests/               # Probes for the per-environment programs
build/                           # Vite plugins: host modules, standard decorators, CSS module declarations
integration/__tests__/           # Integration tests, run against Freelens dev over CDP, the sessions of the real tier
                                 #   among them, and the modules they share or import
integration/screenshots.tests.ts # The pictures of the README, which `pnpm screenshots` takes: no test, and in no suite
integration/fixtures/            # The fixtures of the test environment: objects of Cluster API, one folder per state,
                                 #   and the ExtensionConfigs, which have no namespace, in a file beside them
                                 #   (extension-configs.yaml; SPEC-0015, P15)
e2e/environment/pins.json        # Versions and digests of what the scripts of the test environment download
e2e/scripts/                     # The scripts of the test environment, run by Node as they are
```

## The models

The models of this extension follow the pattern of
freelensapp/freelens-example-extension: the model of Cluster at `v1beta2`, the
model of Machine at `v1beta2`, which SPEC-0008 gives the kind in the place of
the model of the context that SPEC-0004 gave it (SPEC-0004, P1), the models of
MachineDeployment, of MachineSet, of MachinePool, of KubeadmControlPlane and of
ClusterClass at `v1beta2`, which SPEC-0009, SPEC-0010, SPEC-0011 and SPEC-0012
give their kinds the same way, that of MachineHealthCheck and that of
ClusterResourceSet at `v1beta2`, which SPEC-0013 and SPEC-0014 give the two
kinds in the place of the models that the tree had, that of MachineDrainRule at
`v1beta2`, which SPEC-0013 gives a kind that had none, those of IPAddressClaim
and of IPAddress at `v1beta2`, which SPEC-0015 gives the two kinds in the place
of the models that the tree had, that of ExtensionConfig at `v1beta2`, which the
same spec brings, and the models that SPEC-0004 gives the other kinds that the
view of Clusters reads only as the context of the status model, with those that
SPEC-0005 adds for the tree of a Cluster (SPEC-0005, P6).

A model is a subclass of `Renderer.K8sApi.LensExtensionKubeObject`, one file per
API version:

- `src/renderer/api/cluster/cluster-v1beta2.ts`, exporting a class named
  `Cluster`, with the types of a Cluster written from the schema of the release,
  and `src/renderer/api/machine/machine-v1beta2.ts`, exporting a class named
  `Machine`, with the types of the status of a Machine; its `MachineSpec` is in
  `src/renderer/api/types.ts`, since the templates of a MachineSet, a
  MachineDeployment and a MachinePool carry the same struct (AGENTS.md, "Adding
  an API", step 1);
- `src/renderer/api/machine-pool/machine-pool-v1beta2.ts`, exporting a class
  named `MachinePool`, with the whole types of its spec and of its status, whose
  template, `MachineTemplateSpec`, is in `src/renderer/api/types.ts` too, with
  the metadata of the template, its labels and its annotations, since a
  MachineSet and a MachineDeployment carry the same template (SPEC-0010, "The
  model of a MachinePool");
- `src/renderer/api/machine-deployment/machine-deployment-v1beta2.ts` and
  `src/renderer/api/machine-set/machine-set-v1beta2.ts`, exporting a class named
  `MachineDeployment` and one named `MachineSet`, each with the whole types of
  its spec and of its status, whose naming of the Machines, `MachineNamingSpec`,
  is in `src/renderer/api/types.ts` too, since the two kinds carry it
  (SPEC-0009, "The models of the two kinds");
- `src/renderer/api/kubeadm-control-plane/kubeadm-control-plane-v1beta2.ts`,
  exporting a class named `KubeadmControlPlane`, with the whole types of its
  status and of its spec but one field, `kubeadmConfigSpec`, the kubeadm
  configuration, which no model types and no view reads (SPEC-0011, P3, P4);
- `src/renderer/api/kubeadm-control-plane/kubeadm-control-plane-template-v1beta2.ts`,
  exporting a class named `KubeadmControlPlaneTemplate`, with the types of its
  spec but for that same field, and with no `KubeApi` and no `KubeObjectStore`
  beside it, since nothing may build a store of the kind (SPEC-0011, P13, P15);
- `src/renderer/api/cluster-class/cluster-class-v1beta2.ts`, exporting a class
  named `ClusterClass`, with the types of its spec and of its status but for
  what the variables and the patches alone reach ("What no model types", below),
  whose `ClusterAvailabilityGate` is in `src/renderer/api/types.ts` too, since
  the topology of a Cluster carries it as well (SPEC-0012, "The model of a
  ClusterClass");
- `src/renderer/api/machine-health-check/machine-health-check-v1beta2.ts`,
  exporting a class named `MachineHealthCheck`, with the whole types of the
  kind, of which those that a ClusterClass and the topology of a Cluster carry
  too are in `src/renderer/api/types.ts` (SPEC-0013, P13);
- `src/renderer/api/machine-drain-rule/machine-drain-rule-v1beta2.ts`, exporting
  a class named `MachineDrainRule`, with the whole types of its spec, the kind
  having no status (SPEC-0013, P13);
- `src/renderer/api/cluster-resource-set/cluster-resource-set-v1beta2.ts`,
  exporting a class named `ClusterResourceSet`, with the whole types of its spec
  and of its status (SPEC-0014, P1); and
- `src/renderer/api/ip-address-claim/ip-address-claim-v1beta2.ts` and
  `src/renderer/api/ip-address/ip-address-v1beta2.ts`, exporting a class named
  `IPAddressClaim` and one named `IPAddress`, with the whole types of both,
  whose reference to a pool, `IPPoolReference`, is in
  `src/renderer/api/types.ts`, since the two carry it (SPEC-0015, "Scope").

`src/renderer/api/extension-config/extension-config-v1beta2.ts` exports a class
named `ExtensionConfig`, the one model of a kind with no namespace, with the
whole types of the kind but for `clientConfig` and `settings`, which no model
types (SPEC-0015, P14). The name stays inside its module and those that import
it: `Renderer.K8sApi` exports a model named `Cluster` for another group
(SPEC-0001, R7.20).

The models of the context are in `src/renderer/api/context/context-models.ts`,
one class for each kind, which imports the models of Machine, of
MachineDeployment, of MachineSet, of MachinePool, of KubeadmControlPlane, of
ClusterClass and of MachineHealthCheck from their own modules, since the status
model still reads the objects of the seven kinds as the context of a Cluster
(SPEC-0003). The tree takes the models of ClusterResourceSet, of IPAddressClaim
and of IPAddress from their own modules too, and that module declares none of
the three, nor MachineDrainRule, which no view of a Cluster reads and which is
no context of a status (SPEC-0013, P13); it keeps the ClusterResourceSetBinding,
which has no page (SPEC-0014, P2).

### What no model types

The interfaces of a model have the same fields as the Go structs of its kind
(AGENTS.md, "Adding an API", step 1). The one exception is a kind that a view
reads only as the context of the status model, or as a node of the tree of a
Cluster: its model types, as its spec and its status, the plain-data types of
the status model for the fields that its rules read, and the fields that the
tree follows, its references and its version (SPEC-0005, P6), and nothing else,
until the spec of its own view gives it its whole types (SPEC-0004, P1), as
SPEC-0008 gave the Machine its whole `MachineSpec`, in
`src/renderer/api/types.ts` since the templates of three kinds carry it, and its
whole `MachineStatus`, in its model, as SPEC-0010 gave the MachinePool its whole
`MachinePoolSpec` and `MachinePoolStatus`, in its model, and gave
`MachineTemplateSpec`, in `src/renderer/api/types.ts`, the metadata of the
template, and as SPEC-0009 gave the MachineDeployment its whole
`MachineDeploymentSpec` and `MachineDeploymentStatus` and the MachineSet its
whole `MachineSetSpec` and `MachineSetStatus`, each in its model, with
`MachineNamingSpec`, which the two carry, in `src/renderer/api/types.ts`, and as
SPEC-0011 gave the KubeadmControlPlane its whole `KubeadmControlPlaneStatus`
and, but for one field, its whole `KubeadmControlPlaneSpec`, in its model.
SPEC-0012 gave the ClusterClass its whole types but for one more exception: the
fields of its variables and of its patches, of its spec and of its status, are
not declared, nor are the structs that they alone reach, from
`ClusterClassVariable` and `JSONSchemaProps` to `ClusterClassPatch` and
`ClusterClassStatusVariable` (SPEC-0012, P1, "The model of a ClusterClass").

The specs of a KubeadmControlPlane and of a KubeadmConfig hold fields that
SPEC-0001, A3 never reads: of a KubeadmConfig and of its template no field of
the spec is typed, and of a KubeadmControlPlane every field is but
`kubeadmConfigSpec`, the kubeadm configuration, left out whole, whatever the
fields inside it; the model of the KubeadmControlPlaneTemplate leaves out the
same field (SPEC-0011, P3, P4; SPEC-0004, "Safety").

For the tree, one module of `src/common/views/`, `kubeadm-config-summary.ts`,
reads the spec of a KubeadmConfig and of its template as an unknown value, and
returns numbers, booleans and words of a closed set, never a text that it read,
as the maintainer decided on 2026-12-25 (SPEC-0014, P10). `read-only.test.ts`
fails on any other module of a view that names `files`, `users`, `ignition`,
`clusterConfiguration`, `initConfiguration`, `joinConfiguration`,
`bootCommands`, `preKubeadmCommands` or `postKubeadmCommands` as a member, read
or declared, a key of `words.ts` included, and on `kubeadmConfigSpec`
everywhere; and it holds a denylist over the code of that one module, of the
members that hold a text, as `content`, `path`, `name` and `secret`.

No model types a field that holds what a variable is set to, the model of a
Cluster included: the variables of a topology and the overrides of its parts,
and the variables and the patches of a ClusterClass. One module of
`src/common/views/`, `variable-names.ts`, reads their names, for the section
Topology of a Cluster those that a part of its topology overrides, and, for the
details of a ClusterClass, the members beside a name that are a boolean, a word
of a closed set or a name alone, as the maintainer decided on 2026-12-08:
whether a variable is required, its type, its definitions and their conflict;
the form of a patch, whether it has a condition, and what its selectors match.
It reads no other member: `read-only.test.ts` holds the closed list of what the
code of that module may name, so a default, a description, a value or a member
that a later release adds fails the check with no line for it.

A second module and the last, `variable-schemas.ts`, reads the schemas of the
variables of a ClusterClass, from `unknown` and with a closed list of its own,
for the form that creates a Cluster alone: never for the details, never of a
Cluster of a store, and never into a log, a notification or an address
(SPEC-0024, P13). Any other module of the form takes the variables of the body
from it, ready to spread.

The check finds the variables, the overrides and the patches nowhere else, read
or declared, a comment and a text included: "overrides:" in either fails it
(SPEC-0012, P1; SPEC-0005, "Notes and deviations", the names of the variables
and of the patches), but the member `patches` in `operator-settings.ts`, of
which that module takes the number. It alone reads the spec of an object of the
Cluster API Operator, but for its version, and the same test holds its closed
list: a setting gets a line there only once a spec lists it, a name or a number
and never the value of an argument, of an environment variable or of a patch
(SPEC-0016, P9).

Nor does a model type `clientConfig` and `settings` of an ExtensionConfig, which
`src/common/parsers/extension-config.ts` alone names: of a URL it answers the
host and the port, of the settings the keys, never a value (SPEC-0015, P14).

## What each page reads

Through which stores each page reads its kinds, what a view of one object reads
when no page gives it its reads, and what the tests hold of it. Which kinds the
extension reads, and why, is in "What it reads", above.

### Whose reads a view takes

A view knows whose reads a mounted page publishes from the members of what it
publishes, which no type checks: those of the page of the MachinePools have
`machinePools`, those of the page of the MachineDeployments
`machineDeployments`, those of the page of the MachineSets `machineSets`, those
of the page of the Machines `machines`, those of the page of the control planes
`controlPlanes`, those of the page of the ClusterClasses `clusterClasses`, and
those of a list of Clusters none of them. A view of one Cluster leaves alone the
reads that have one of the six (`isSourceOfClusters` of
`src/renderer/details/cluster-details-v1beta2.tsx`): the member of a new page is
added there.

### The page of the Clusters

Nothing builds the `KubeObjectStore` subclass of a model (AGENTS.md, "CRD
KubeObject Pattern") but this page and the view of one object with stores of its
own, which begins with that of one Cluster, below. The page of the Clusters
builds one `ClusterStore`, once in the frame of a cluster, with the API of
Clusters that the host registered, and never loads, registers or subscribes it;
of it, the page reads the public getter `context` alone, the one way in which
the extension API tells whether the host follows a list that it reads over the
whole cluster (SPEC-0004, P34).

The page of the Clusters reads last the ClusterResourceSets and the
ClusterResourceSetBindings (`clustersPageKinds` of
`src/renderer/reads/page-stores.ts`), for the section Add-ons of the details of
a Cluster alone: no cell of the list waits for them, past the budget of the
watches they are the first read once, and the overview, which shares the other
kinds of that page, does not read them, so the details that take its reads have
the button of that section with no number, while a view of one Cluster with
stores of its own reads the two wherever it opens (SPEC-0014, P3, "Notes and
deviations").

### The view of one Cluster

The view of one Cluster whose namespace the page does not read, or reads with a
kind not followed (P19, P34), in the details of the page or in the panel in the
details of the host, builds one store of the model's class for each kind that it
reads, the Cluster included, and one `ProviderObjectStore` for each kind of a
provider that the Cluster names, each with the API that the host registered for
its kind; it loads each on the namespace of the Cluster alone, under an
`AbortController` of its own, subscribes it once that load has ended, stops the
stores built on the APIs that the host registers again, ends every subscription
when it closes, and never registers them with the API manager of the host, whose
own views would then read them (SPEC-0004, P31;
`src/renderer/reads/cluster-namespace-read.ts`).

For a Cluster whose control plane reference names a KamajiControlPlane, and only
while the Kamaji extension is enabled and the cluster serves the kind, that read
builds one more `ProviderObjectStore`, for the TenantControlPlanes of
`kamaji.clastix.io` at `v1alpha1`, with the API that the host registered for
them, never registered either, once its first loads have ended, so that the
tree, which waits for them, never waits for it; it stops that store, and forgets
it, when the Kamaji extension is disabled or uninstalled (SPEC-0028, P15, P16;
`src/renderer/reads/tenant-reads.ts`). The page of the Clusters, and that of the
control planes, read the same kind through the store of the host, as a dependent
store of their list.

The kinds of the view are a parameter of that read: the details and the panel
pass those of SPEC-0004, and the tree of a Cluster its own, with the kinds of a
provider that the references of what it read name and its ClusterClass in the
namespace that the class reference of its Cluster names (SPEC-0005, P6). For the
tree alone, that read holds one more store, of the Warning events of the
namespace of the Cluster, which `src/renderer/reads/events-read.ts` makes with
an API of its own: it builds it once its first loads have ended, as that of the
TenantControlPlanes, so that the tree never waits for it, and refreshes it and
ends it with the others (SPEC-0017, P8).

### The page of the Machines

The details of a Machine whose namespace the page of the Machines does not read
pass a third set, `MACHINE_VIEW_KINDS` (SPEC-0008, P7): the read is then named
after the Machine, finds its Cluster from `spec.clusterName` once the store of
the Machines holds the Machine, and builds stores for the Machines, the
Clusters, the MachineSets, the MachineDeployments, the MachinePools, the
KubeadmControlPlanes, the MachineHealthChecks and the MachineDrainRules of the
namespace, for the control plane of another provider that the Cluster names, and
for the bootstrap object and the infrastructure machine that this Machine alone
names, each a `ProviderObjectStore` at the version of its contract; it reads no
KubeadmConfig, which the details open at its node in the tree (SPEC-0008, "Notes
and deviations", decided by the maintainer on 2026-12-08), no ClusterClass, no
infrastructure cluster and no TenantControlPlane, holds the read of the
providers, and, when its Machine is deleted, stops and forgets the stores of the
kinds that the Machine named, so a view keeps what it last showed instead of
computing it again from the read.

The page of the Machines reads the same kinds through the stores of the host, as
dependent stores of its list (`machinePageKinds` of
`src/renderer/reads/page-stores.ts`), no KubeadmConfig among them, which the
cases of its reads prove and `src/renderer/read-only.test.ts` checks in the
parts of its code that it names (SPEC-0008, "Safety"), the MachineDrainRules
among them whatever the filters of the page, since a store that came with a chip
would mount the list again (SPEC-0013, P13), and publishes its reads while it is
mounted, as the page of the Clusters does; a view of one Cluster takes the reads
of a mounted page only when they are those of a list of Clusters, and a view of
one Machine only when they are those of a list of Machines that reads the
namespace of the Machine and follows every kind that it reads
(`src/renderer/details/machine-details.tsx`).

### The page of the MachineDeployments

The page of the MachineDeployments reads through the stores of the host too, as
dependent stores of its list (`machineDeploymentPageKinds` of
`src/renderer/reads/page-stores.ts`): the Clusters, the MachineSets, the
Machines and the MachineHealthChecks that the status model reads of a
MachineDeployment, and the kinds of the infrastructure machine template and of
the bootstrap template that its MachineDeployments name, each at the version of
its contract through its definition (SPEC-0009, P12), for the links of the
details, since no cell shows a template. The page lists no KubeadmConfigTemplate
and no KubeadmConfig, since it takes its references from
`providerTemplateReferencesOf` of `src/common/views/references.ts`, which leaves
out every kind of Cluster API; the cases of its reads prove it, and
`src/renderer/read-only.test.ts` checks it in the module of the page, in
`replica-list.tsx`, in `kind-list.tsx`, in the module of its drawer, in those of
its details, those that they share with a MachineSet among them, in that of its
model, in those of the drawer that the two kinds share and of the frame of the
drawers (`replica-details-drawer.tsx`, `details-drawer.tsx`), in
`machineDeploymentPageKinds` and `providerKinds` of `page-stores.ts`, and in the
kinds of a view of one MachineDeployment of `cluster-namespace-read.ts`. It
holds no store of a MachinePool, a control plane or a ClusterClass, which no
rule of the model of a MachineDeployment reads, and it holds the read of the
providers.

`machineDeploymentRowOf` of `src/common/views/context.ts` finds the MachineSets
that a MachineDeployment controls and their Machines by their owner references,
with the function that gives a Cluster its parts, so that a MachineDeployment
reads the same on its page as in its Cluster, once the page read that Cluster;
while the MachineSets or the Machines still load or could not be read, the model
is not given its Machines, never given none, so that its activity never reads
Idle (SPEC-0003, P1).

The page publishes its reads while it is mounted, and a view of one
MachineDeployment takes them when they read its namespace and every kind of the
page is followed, by the page and by the host
(`src/renderer/details/machine-deployment-details.tsx`; SPEC-0004, P19, P34).
Otherwise that view passes a set of kinds of its own,
`MACHINE_DEPLOYMENT_VIEW_KINDS` (SPEC-0009, P13), to the read of one Cluster:
the read is then named after the MachineDeployment, finds its Cluster from
`spec.clusterName` once the store of the MachineDeployments holds it, and builds
stores for the MachineDeployments, the MachineSets, the Machines, the Clusters
and the MachineHealthChecks of the namespace, and for the templates of a
provider that this MachineDeployment alone names, no KubeadmConfigTemplate, no
MachinePool, no control plane, no ClusterClass, no infrastructure cluster and no
TenantControlPlane.

### The page of the MachineSets

The page of the MachineSets reads the same way (`machineSetPageKinds` of
`src/renderer/reads/page-stores.ts`): the Clusters, the Machines and the
MachineHealthChecks that the status model reads of a MachineSet; the
MachineDeployments, which the model of a MachineSet does not take, for the name,
the link and the revision of the one that controls it (SPEC-0009, P4); and the
kinds of the templates of a provider that its MachineSets name, by the rule of
the page of the MachineDeployments, so that it lists no KubeadmConfigTemplate
and no KubeadmConfig, which the cases of its reads prove and
`src/renderer/read-only.test.ts` checks in its module, in that of its drawer, in
those of its details, in that of its model, in `machineSetPageKinds`, in the
kinds of a view of one MachineSet of `cluster-namespace-read.ts` and in what the
two pages share. It holds the read of the providers.

`machineSetRowOf` of `src/common/views/context.ts` gives a MachineSet the
Machines that it controls, as its Cluster gives them, and
`machineDeploymentRowOf` reads the current MachineSet of a MachineDeployment
through it, so that one function evaluates a MachineSet for the two pages. The
MachineDeployment is no input of the row: while the MachineDeployments load, or
when they were not read, the name is text with why and the revision carries no
word, and the marks of state do not wait for them.

The page publishes its reads, and a view of one MachineSet
(`src/renderer/details/machine-set-details.tsx`) takes them by the rule of a
view of one MachineDeployment, or passes `MACHINE_SET_VIEW_KINDS` (SPEC-0009,
P13) to the read of one Cluster: the read is then named after the MachineSet,
and builds stores for the MachineSets, the MachineDeployments, the Machines, the
Clusters and the MachineHealthChecks of the namespace, and for the templates of
a provider that this MachineSet alone names, and for nothing that a view of one
MachineDeployment leaves out. The two pages publish through one base class,
`ReplicaPageSource` of `src/renderer/pages/replica-list.tsx`.

### The page of the MachinePools

The page of the MachinePools reads through the stores of the host too, as
dependent stores of its list (`machinePoolPageKinds` of
`src/renderer/reads/page-stores.ts`): the Clusters, the Machines and the
MachineHealthChecks that the status model reads of a pool, and the kinds of a
provider that its pools name, the infrastructure pool and the bootstrap config
of each, at the version of its contract through its definition, for the links of
the details to them, with their marks and their issues (SPEC-0010, P11, P15),
and never a KubeadmConfig, which the details open at its node in the tree and
the tree alone lists, whatever a Cluster names: `resolveReference` of
`src/common/views/references.ts` resolves no reference to a KubeadmConfig, to
its template or to a KubeadmControlPlaneTemplate (SPEC-0004, "Safety";
SPEC-0010, P11, "The reads"), which the cases of its reads prove and
`src/renderer/read-only.test.ts` checks in the parts of the code that it names
(SPEC-0010, "Safety"). It holds no store of a MachineSet, a MachineDeployment, a
control plane or a ClusterClass, which no rule of the model of a pool reads, and
it holds the read of the providers.

Of an infrastructure pool the view reads one field more than the status model
reads of any object of a provider, `status.infrastructureMachineKind`, and that
field alone, as the maintainer decided on 2026-12-08 (SPEC-0010, P6): one pure
function of `src/common/views/machine-pool-cells.ts` reads it from the plain
data of the object and answers a kind, no kind, pending or not known, no model
types the status of an object of a provider, and the field gives the word of the
counters of a pool, Machines or replicas, never a health, which stays the status
model's (SPEC-0010, P4).

The page publishes its reads while it is mounted, and a view of one MachinePool
takes them when they read the namespace of the pool and follow every kind that
they read, as a view of one Machine does
(`src/renderer/details/machine-pool-details.tsx`). Otherwise that view passes a
set of kinds of its own to the read of one Cluster, `MACHINE_POOL_VIEW_KINDS`
(SPEC-0010, "The reads"): the read is then named after the pool, finds its
Cluster from `spec.clusterName` once the store of the MachinePools holds the
pool, and builds stores for the MachinePools, the Clusters, the Machines and the
MachineHealthChecks of the namespace, and for the infrastructure pool and the
bootstrap config of a provider that this pool alone names, no KubeadmConfig, no
MachineSet, no MachineDeployment, no control plane, no ClusterClass, no
infrastructure cluster and no TenantControlPlane; it holds the read of the
providers, and, when its pool is deleted, stops and forgets the stores of the
kinds that the pool named.

### The page of the control planes

The page of the control planes reads through the stores of the host too
(`controlPlanePageKinds` of `src/renderer/reads/page-stores.ts`), and the store
of its list is not that of its rows: it is the store of the Clusters, the one
that the page always has, since only the reference of a Cluster tells that an
object of another provider is a control plane, and the rows are objects of the
dependent stores (SPEC-0011, P1). Those stores are the KubeadmControlPlanes,
when the cluster serves them at `v1beta2`, through their model and with no `get`
of their definition; the control planes of the other providers that the Clusters
read name, each kind at the version of its contract through its definition; the
Machines and the MachineHealthChecks that the status model reads of a control
plane, and from which the details of a KubeadmControlPlane take its members and
their state (SPEC-0011, P12); the templates of the infrastructure machines that
the control planes read name, each kind through its definition too, those of
another provider by `spec.machineTemplate` at its contract, when a Cluster names
the control plane; and last, for a KamajiControlPlane, the TenantControlPlanes,
as on the page of the Clusters (SPEC-0011, P14).

It holds no store of a KubeadmConfig, which the tree alone lists, or of a
KubeadmControlPlaneTemplate, which no page lists (SPEC-0011, P13), also when a
Cluster names one of them as its control plane: of the kinds of Cluster API it
follows the reference to a KubeadmControlPlane alone. The cases of its reads
prove it, and `src/renderer/read-only.test.ts` checks the KubeadmConfigs in the
module of the page, in that of its drawer, in those of the sections of a
KubeadmControlPlane, of its template and of a control plane of another provider,
in `controlPlanePageKinds` and in the kinds and the references of the read of
one control plane.

The page of the control planes holds the read of the providers. A load of the
Clusters that fails in one namespace holds them back for the status and for the
Cluster of a row in every namespace of that load, as on every page, while the
rows, the kinds of the other providers and the details take the Clusters of the
namespaces that were read, which the store of the host still holds (SPEC-0011,
"Notes and deviations"). The notices of a list whose rows come from several
kinds, and whether such a list is ready, are `listNoticesOfSources` and
`isListOfSourcesReady` of `src/common/views/read-state.ts`: a kind that was
refused or that failed is said over the list while another gives a row, and the
first of them in the place of the rows when none does; past the budget of the
watches of the page, each kind that it read once is named over the list, those
that give the rows among them (SPEC-0004, P19; SPEC-0011, "Notes and
deviations"). The list of the KubeadmControlPlanes returns their kubeadm
configuration in clear, as it has since the page of the Clusters read the kind,
and no module of the extension reads or declares the field that holds it, which
the check of Safety asserts (SPEC-0011, P4, "Safety").

The details of a control plane of any provider are a drawer with the metadata of
the host, its sections, from the row of the page and its dependent stores, and
its events (SPEC-0017, P1). The page publishes its reads while it is mounted,
and the panel of a KubeadmControlPlane takes them when they read its namespace
and every kind of the page is followed (SPEC-0004, P19, P34). Otherwise the
panel, and the drawer too, pass `KUBEADM_CONTROL_PLANE_VIEW_KINDS` to the read
of one Cluster (SPEC-0011, P15): the read is then named after the control plane,
has no Cluster of its own, since a Cluster of the namespace may have that name
and name another, and builds stores for the KubeadmControlPlanes, the Clusters,
the Machines and the MachineHealthChecks of the namespace, and for the template
of the infrastructure machines that this control plane alone names; the index
finds its Cluster by the reference that names it (P2).

The drawer of a control plane of another provider passes
`otherControlPlaneViewKinds` in the same cases (P14, P15): that read builds the
store of the Clusters alone, and asks for no definition, until one of them names
the control plane by its group, its kind and its name, since nothing else tells
that the kind is one of a control plane; then it builds those of its kind, of
the Machines, of the MachineHealthChecks and of the template that this control
plane alone names, and last, for a KamajiControlPlane, that of the
TenantControlPlanes. Its first loads have not ended while no Cluster names the
control plane, nor while one of the stores that follow the Clusters is not
built. `controlPlaneViewKindsOf` of `cluster-namespace-read.ts` gives the kinds
for each address.

### The read of one KubeadmControlPlaneTemplate

The page of the control planes opens the details of a
KubeadmControlPlaneTemplate too. The details of a KubeadmControlPlaneTemplate,
which open on this page by its address, are the one view that reads the kind,
and they read the one template: `ControlPlaneTemplateRead` of
`src/renderer/reads/control-plane-template-read.ts` sends one `get` of its name,
through the API that the host registered for the kind, each time they open, and
keeps the answer while they are open. The answer holds the kubeadm configuration
in clear, so the maintainer decided the read in that shape and no wider: never
list or watch the kind, never build or ask for a store of it, and never print,
log or serialize the object that was read, nor a message of the host that quotes
it, which the read cuts. `src/renderer/read-only.test.ts` holds it: the module
of the read alone imports the class of the model and calls the API, once and by
`get`, and no module names a store, an API class or the plural of the kind, but
the model and the words of the permission (SPEC-0011, P13, P15, "Safety"). A
view that names a template, a control plane or a ClusterClass, takes
`CONTROL_PLANE_TEMPLATE` of `src/common/views/references.ts` for its group and
its kind, and draws a button that reads nothing.

### The page of the ClusterClasses

The page of the ClusterClasses reads through the stores of the host too, with
the Clusters as a dependent store of its list (`clusterClassPageKinds` of
`src/renderer/reads/page-stores.ts`), for the count of the Clusters of each
class (SPEC-0012, P4), and the templates of the providers that its classes name,
for the links of the details alone (P13). `clusterClassRowOf` of
`src/common/views/context.ts` takes the Clusters of a class from the index of
the Clusters by their class, which one function, `classReferenceOf` of
`src/common/views/references.ts`, makes, as it makes the filter by class of the
page of the Clusters, so that the two share the rule by which a Cluster is of a
class. Their numbers can differ while a namespace is held back: the count leaves
its Clusters out and says so, "at least <n>" or "Not counted", and the page of
the Clusters keeps the rows that the store has of it, under the notice of the
read. It never evaluates them with the context that a page of the Clusters
builds: this page reads no MachinePool, no Machine and no control plane, and a
kind that the page does not read stands empty in that context, so that a Cluster
would read as one with no MachinePool, with no note. It gives the model the
Cluster, its class and the controllers alone, and the model leaves the
MachinePools out and says so in the note `input-not-given`, which the tooltip of
the count repeats: a Cluster with a failing pool can read Healthy there and
Degraded on the page of the Clusters.

The Clusters of a namespace that the page did not read, or holds back after a
load that failed, are left out, and the count says it, never 0. Past the budget
of the watches of the page, where its stores read the whole cluster in the place
of the namespaces of the filter, it counts the Clusters of those namespaces
alone, and never says that it counted in every namespace (SPEC-0004, P19).

The page holds the read of the providers, and its cells show a template from the
class itself. A reference of a class carries its version, so the store of a
template is made from the API that the host registered for its kind at that
version, with no definition, one store for each version named
(`classTemplateKindsOf`, which the read of the details of one class shares); a
kind with no such API has no store, and its reference is text with why. The
templates come last in the order of the page, so that they are the first that it
stops following past the budget: its rows and its counts take none of them. The
page names no KubeadmConfigTemplate and no KubeadmControlPlaneTemplate, which
`src/renderer/read-only.test.ts` checks, and never lists them: what a reference
shows by its kind is `classTemplateRuleOf` of `src/common/views/references.ts`
(P8).

The page publishes its reads while it is mounted, and a view of one ClusterClass
takes them when they read the namespace of the class and every kind of the page
is followed, by the page and by the host
(`src/renderer/details/cluster-class-details.tsx`; SPEC-0004, P19, P34).
Otherwise that view passes `CLUSTER_CLASS_VIEW_KINDS` to the read of one Cluster
(P14): the read is then named after the class, has no Cluster of its own and
follows no reference of the contract, and builds stores for the ClusterClasses
and the Clusters of the namespace, and for the templates of the providers that
this class alone names.

### The page of the health checks

The page of the health checks reads through the stores of the host too
(`machineHealthCheckPageKinds` of `src/renderer/reads/page-stores.ts`): the
MachineHealthChecks, its rows, then the Clusters and the Machines, of which the
model of a check takes those of its Cluster that its targets name (SPEC-0013,
P2, P13). It names no kind of a provider, so it asks for no definition of one,
and it holds no store of a KubeadmConfig, a Secret, a Node, a Pod, or a template
or a request of a remediation. It holds the read of the providers. Whether
remediation is allowed comes from `statusOf`, with the health; how many targets
are healthy, which are unhealthy, the trigger and what holds a remediation back
come from `healthCheckOf`, through the memo of the page too, with a time of its
own at which it changes (SPEC-0013, P5). Of the status itself its cells read
`expectedMachines`, `remediationsAllowed` and the names of `targets`, and derive
no state from them.

The page publishes its reads, and a view of one MachineHealthCheck
(`src/renderer/details/machine-health-check-details.tsx`) takes them by the rule
of a view of one MachineSet, or passes `MACHINE_HEALTH_CHECK_VIEW_KINDS` to the
read of one Cluster, which builds stores for the MachineHealthChecks, the
Clusters and the Machines of the namespace, and for nothing else (SPEC-0013,
P13). `src/renderer/read-only.test.ts` checks it in the modules that read, and
holds those of `src/common/views` that give the details their data, whose words
name the template and the Nodes, to importing nothing that reads.

### The page of the drain rules

The page of the drain rules reads through the stores of the host too
(`machineDrainRulePageKinds` of `src/renderer/reads/page-stores.ts`): the
MachineDrainRules, its rows, then the Clusters and the Machines, whose labels
say which Machines a rule applies to (SPEC-0013, P9, P10, P13). It names no kind
of a provider, so it asks for no definition of one, and it holds no store of a
KubeadmConfig, a Secret, a Node or a Pod. It holds the read of the providers.
Which Machines a rule applies to, which rules apply to a Machine and which are
tried before one are functions of `src/common/views/drain-rule-machines.ts`,
over the one reading of a selector, `src/common/views/label-selector.ts`: a view
never matches a label of its own. The kind has no status, so no view gives it a
health (SPEC-0003, P16); its mark Deleting is the activity that the model gives.

The page publishes its reads, and a view of one MachineDrainRule
(`src/renderer/details/machine-drain-rule-details.tsx`) takes them by the rule
of a view of one MachineSet, or passes `MACHINE_DRAIN_RULE_VIEW_KINDS` to the
read of one Cluster, which builds stores for the MachineDrainRules, the Clusters
and the Machines of the namespace, and for nothing else.
`src/renderer/read-only.test.ts` checks it in the modules that read.

### The page of the ClusterResourceSets

The page of the ClusterResourceSets reads through the stores of the host too
(`clusterResourceSetPageKinds` of `src/renderer/reads/page-stores.ts`): the
ClusterResourceSets, its rows, then the Clusters, whose labels and deletion say
which of them a set reaches now, and the ClusterResourceSetBindings, which say
what each set applied (SPEC-0014, "What the views read", P5). It holds no store
of a Secret or of a ConfigMap, whose names a set holds, nor of any other kind of
the context, since no rule of the model of a set reads one, and it holds the
read of the providers. Which Clusters a set reaches one function says for every
view, `reachOf` of `src/common/views/add-on-reach.ts`. A set names no Cluster in
a field, so the filter by Cluster of this page is `listedSetsOf` of
`src/common/views/add-on-filter.ts`, which takes the sets of a Cluster from
`setsOfCluster` of `add-on-reach.ts`, as the number of the section Add-ons does,
over the index of the context, and its rows follow the Clusters and the bindings
too: when one of the two was not read the page says what the list goes without,
when neither was it lists none, and with no row the header then reads "not
counted" (SPEC-0014, P3, "Notes and deviations").

The page publishes its reads, and a view of one ClusterResourceSet
(`src/renderer/details/cluster-resource-set-details.tsx`) takes them by the rule
of a view of one MachineSet, or passes `CLUSTER_RESOURCE_SET_VIEW_KINDS` to the
read of one Cluster, which builds stores for the ClusterResourceSets, the
Clusters and the ClusterResourceSetBindings of the namespace, and for nothing
else (SPEC-0014, P4). `src/renderer/read-only.test.ts` checks the modules of the
page for a read of a KubeadmConfig, of a Secret or of a ConfigMap and for the
hash of a binding.

### The page of the IP addresses

The page of the IP addresses reads through the stores of the host too
(`ipAddressPageKinds` of `src/renderer/reads/page-stores.ts`): the
IPAddressClaims, its rows, then the Clusters, the IPAddresses, the Machines, one
of which names the owner of a claim, and the pools that the claims and the
addresses name (SPEC-0015, "What the views read", P4, P5, P8). A pool is
resolved by `resolvePool` of `src/common/views/references.ts` and by no other
function: its definition may carry no contract label, and its version is then
the storage version when it is served, else the served one of the highest
priority, a rule that reaches no other kind. A definition gives its versions and
its scope for it (`DefinitionData`). A pool of a kind with no namespace is a
link by its definition alone and has no store: the page does not take the reads
of a kind with no namespace, below (SPEC-0015, "Notes and deviations"). A kind
of Cluster API that a claim names as its pool has no store either: it is no
pool, and its name is text. Of the object that controls a claim the page reads
the definition of the kind alone, for the link in the details
(`claimOwnerKindsOf`).

The details of a claim or of an address outside the namespaces of the page read
the same kinds through stores of their own (`IP_ADDRESS_VIEW_KINDS` of
`src/renderer/reads/cluster-namespace-read.ts`), and the tree reads the
definitions of the kinds of pool and never a pool: it builds no store for one,
and no row and no first load waits for these definitions. The page holds no
store of a MachineHealthCheck, which no rule of the model of a claim reads, of a
KubeadmConfig or of a Secret, and it holds the read of the providers. The
provider of a claim, for the mark Controller not available, is the label
`cluster.x-k8s.io/provider` of the definition of its pool. Which IPAddress is
that of a claim, and which is that of none, one module says for every view,
`src/common/views/ip-addresses.ts`. The notice of the addresses with no claim
follows the search of the list, which the page reads from the parameter `search`
of the host with `Renderer.Navigation.createPageParam` (SPEC-0015, P9).

### The page of the runtime extensions

The page of the runtime extensions reads through the stores of the host too
(`extensionConfigPageKinds` of `src/renderer/reads/page-stores.ts`): the
ExtensionConfigs, its rows, and the ClusterClasses, for "Used by" alone. An
ExtensionConfig has no namespace. The descriptor of such a kind has
`scope: "cluster"`, and the state of the reads holds it under the namespace "",
`WHOLE_CLUSTER` of `src/common/views/read-state.ts`: one load and one watch of
the whole cluster, whatever the filter selects, Refused or Failed and never
Partial, in words that name no namespace. Never compare the namespace of such an
object with a text before a `?? ""`: the host gives `undefined` for it.

The panel in the details of the host takes the reads of the page while it is
mounted and follows both kinds, and else `ExtensionConfigsRead` of
`src/renderer/reads/extension-configs-read.ts`, built as `ServedClustersRead`,
below, is. `hostNamespaces` of `src/renderer/reads/host-namespaces.ts` gives the
namespaces that the host holds with their labels, for a selector: never load
that store. The message of `Discovered` is cut as that of a kind of the
operator, below (SPEC-0015, P10, P11, P14).

### The page of the providers

The page of the providers (SPEC-0016) lists no objects of a store: its rows are
the providers, from the definitions and from the read of the providers with its
inventory, by `providerRows` of `src/common/views/provider-rows.ts`, which the
overview calls too, and its list is the `Table` of the host. For the Clusters
that each provider serves it reads the Clusters and the Machines of the
namespaces of the filter through `ServedClustersRead` of
`src/renderer/reads/served-clusters-read.ts`: two `ProviderObjectStore`s of its
own, with the APIs that the host registered, never registered themselves, under
a `PageReads`, which the page starts and stops from an effect. No list layout
loads them there, and they add no row; `servedClustersNotices` of
`src/common/views/read-state.ts` says what they could not read. A message of a
condition of a kind of the operator can repeat an address with a password in it:
the status model cuts it through `shownMessage` of
`src/common/status/shown-message.ts` where it reads the condition
(`src/common/status/conditions.ts`), before the parser, so every view takes the
message from the outcome of the model, and none from the object (SPEC-0014, P12;
SPEC-0016, P7).

### The read of the providers

The read of the providers (SPEC-0006, P3, P20) is one object for the frame of a
cluster, `ProvidersRead` of `src/renderer/reads/providers-read.ts`, which the
page of the Clusters and `start` of the read of one Cluster hold while they are
mounted, and which the last of them lets go by a microtask. It builds, once the
host has registered the API of the Clusters at `v1beta2`, one
`ProviderObjectStore` for each kind of the Cluster API Operator that the cluster
serves, with the API that the host registered for it, and one store of the
Deployments that carry the label `cluster.x-k8s.io/provider`, of a class of its
own whose getter `query` gives that selector to the list, on an API built with
the `KubeApi` of the extension API and `autoRegister` false, given an own
property `getWatchUrl` that adds the selector to the watch: the `KubeApi` of the
extension API returns an object of the class of the host, so a method of a
subclass would never be called.

A holder says what it needs: the overview and the page of the providers alone
need the `Provider` objects of `clusterctl` too, the inventory, whose store, a
`ProviderObjectStore` with the API that the host registered for the kind at
`v1alpha3` and no selector, starts as the first such holder takes the read and
stops alone, by the same microtask, as the last lets it go; it stands apart from
the sources of `controllers`, as `inventory` of what the read holds, so that no
view takes `controllers` from it, waits for it or says it in a line of the
details. Read namespace by namespace, its stores are followed in the order of
the sources, the Deployments first, whichever is refused first over the whole
cluster, as far as 25 watches go, the share of that read in what the browser
holds open, and the others are read once (SPEC-0006, "Notes and deviations").

The model of that inventory, `ClusterctlProvider` of
`src/renderer/api/context/context-models.ts`, types `providerName`, `type`,
`version` and the deprecated `watchedNamespace`, which stand beside the metadata
of the object, and has no status. The model of those Deployments,
`ProviderDeployment` of `src/renderer/api/context/context-models.ts`, keeps of
each its name, its namespace, its `uid`, its `resourceVersion`, its `selfLink`,
its labels, its `Available` condition and the counts of its replicas, and
nothing else: its constructor hands its parent those alone. It has no `crd`, is
not in `customResources`, and nothing registers its stores. Those two modules
alone name the kind, the group or the APIs of the host of the Deployments, which
`src/renderer/read-only.test.ts` checks.

## The pages and the sidebar

The extension registers the page of the Clusters of SPEC-0004, with its sidebar
entry, the panel of the Clusters in the details of the host, the page of the
tree of a Cluster of SPEC-0005, with no entry of its own, the overview of
SPEC-0006, the page of the Machines of SPEC-0008, with the panel of the Machines
in the details of the host, the pages of the MachineDeployments and of the
MachineSets of SPEC-0009, with the panel of each in the details of the host, the
page of the MachinePools of SPEC-0010, with the panel of the MachinePools in the
details of the host, the page of the control planes of SPEC-0011, with the panel
of the KubeadmControlPlanes in the details of the host, the page of the
ClusterClasses of SPEC-0012, with the panel of the ClusterClasses in the details
of the host, the page of the health checks of SPEC-0013, with the panel of the
MachineHealthChecks in the details of the host, the page of the drain rules of
SPEC-0013, with the panel of the MachineDrainRules in the details of the host,
the page of the ClusterResourceSets of SPEC-0014, with the panel of the
ClusterResourceSets in the details of the host, the page of the IP addresses of
SPEC-0015, with the panels of the IPAddressClaims and of the IPAddresses in the
details of the host, the page of the runtime extensions of SPEC-0015, with the
panel of the ExtensionConfigs in the details of the host, and the page of the
providers of SPEC-0016, with no panel; each feature adds its files with its
spec. Where the entry of each page stands in the sidebar is `SIDEBAR_ENTRIES` of
`src/renderer/pages/page-ids.ts` alone, below.

SPEC-0023 registers no page. It adds the panel of the Nodes in the details of
the host, `NodePanel` of `src/renderer/details/node-panel.tsx`, the one panel on
a kind that is not of the project, which draws nothing on a Node without the
annotations of a Cluster, and a component of `clusterFrameComponents`,
`VisitArrival`.

### The parameters of the pages

`src/renderer/index.tsx` registers the page of the Clusters (`clusterPages`) and
its sidebar entries (`clusterPageMenus`), the page of the tree of a Cluster,
with its parameters `cluster` and `details` and no sidebar entry, which the
details of a Cluster open from their row Tree (SPEC-0005, P1, P3), the overview,
with its parameters `details` and `show` (SPEC-0006, P1, P2), and the page of
the Machines, `machines`, with its parameters `cluster`, the Cluster whose
Machines alone it lists, `owner`, the object whose Machines alone it lists, a
MachineDeployment, a MachineSet or a MachinePool of `cluster.x-k8s.io`, a
KubeadmControlPlane, or a control plane of another provider that a Cluster read
names (SPEC-0009, P10; SPEC-0010, P3; SPEC-0011, P11), where a kind joins with a
row of `OWNER_KINDS` of `src/common/views/owner-address.ts` and never with a
branch, `health-check`, the MachineHealthCheck whose targets alone it lists, a
row of `OBJECT_FILTERS` of `src/common/views/object-filter.ts` (SPEC-0013, P8),
`drain-rule`, the MachineDrainRule whose Machines alone it lists, another row of
that table, and `details` (SPEC-0008, P2).

- The pages of the MachineDeployments, `machine-deployments`, and of the
  MachineSets, `machine-sets`, take the same two parameters (SPEC-0009, "The
  pages and their sidebar entries").
- The page of the MachinePools, `machine-pools`, takes the same two parameters
  (SPEC-0010, P10).
- The page of the control planes, `control-planes`, takes `cluster`, the Cluster
  whose control plane alone it lists, found by the reference of the Cluster and
  never by a label (`listedControlPlanesOfCluster` of
  `src/common/views/cluster-filter.ts`), and which no view opens it with, and
  `details`, whose value names the kind too,
  `<group>/<Kind>/<namespace>/<name>`, since its rows are of several kinds
  (SPEC-0011, P2, P7).
- The page of the ClusterClasses, `cluster-classes`, takes `details` alone
  (SPEC-0012, P2).
- The page of the Clusters takes, beside `details`, `class`,
  `<namespace>/<name>` of the ClusterClass whose Clusters alone it lists
  (SPEC-0012, P4).
- The page of the health checks, `machine-health-checks`, takes `cluster` and
  `details`, the second `<namespace>/<name>` of a MachineHealthCheck (SPEC-0013,
  P1, P3).
- The page of the drain rules, `machine-drain-rules`, takes `cluster` and
  `details`, the second `<namespace>/<name>` of a MachineDrainRule (SPEC-0013,
  P1, P3).
- The page of the ClusterResourceSets, `cluster-resource-sets`, takes `cluster`
  and `details`, the second `<namespace>/<name>` of a ClusterResourceSet
  (SPEC-0014, P1, P3).
- The page of the IP addresses, `ip-addresses`, takes `cluster` and `details`,
  the second `<namespace>/<name>` of an IPAddressClaim or
  `address/<namespace>/<name>` of an IPAddress, which `parseIPAddressesAddress`
  tells apart by the number of the parts (SPEC-0015, "Two pages").
- The page of the runtime extensions, `runtime-extensions`, takes the parameter
  `details` alone, the `<name>` of an ExtensionConfig, which
  `parseExtensionConfigAddress` reads (SPEC-0015, "Two pages").
- The page of the providers, `providers`, takes the parameter `details` alone,
  the manifest label of a provider (SPEC-0016, P12).

### The entries of the sidebar

The entries of the sidebar come from one table, `SIDEBAR_ENTRIES` of
`src/renderer/pages/page-ids.ts`, from which `clusterPageMenus` makes the
registrations (SPEC-0008, P10, as amended). Under the root entry stand the four
pages of every day, "Management Cluster" (10), "Workload Clusters" (20),
"Machines" (30) and "Control Planes" (40), then three groups: "Workers" (50),
with "Machine Deployments", "Machine Sets" and "Machine Pools"; "Machine Rules"
(60), with "Machine Health Checks" and "Machine Drain Rules"; and "Platform"
(70), with "Cluster Classes", "Cluster Resource Sets", "IP Addresses", "Runtime
Extensions" and "Providers"; the pages of each group by tens from 10. An entry
has the id of its page, a group that of no page, and every one but the root
entry is text only. The host opens nothing when a group is clicked in the
sidebar, but goes to its target from its tab over a page, so the target of a
group is the page of its first child.

A new page adds its line to that table, in its group:
`src/renderer/index.test.tsx` fails on a page with no entry, the tree of a
Cluster alone excepted. The root entry is registered after the others, since the
host draws its strip of tabs over a page only when the first entry with that
page as its target stands under another, and the page of the Clusters is the
target of the root entry too.

### The panels, and the details over a list

The details panel and the menu items of a kind are registered
(`kubeObjectDetailItems`, `kubeObjectMenuItems`) with
`Renderer.K8sApi.detailsFor` and `Renderer.K8sApi.menuItemFor`, which take
`kind` and `crd.apiVersions` from the model class: the panel of the Clusters,
`ClusterPanel`, at priority 250, so that it comes after the metadata of the host
and before its custom resource section and its events (SPEC-0004, P16), and the
panels of the Machines, of the MachineDeployments, of the MachineSets, of the
MachinePools, of the KubeadmControlPlanes, of the ClusterClasses, of the
MachineHealthChecks, of the MachineDrainRules, of the ClusterResourceSets, of
the IPAddressClaims, of the IPAddresses and of the ExtensionConfigs at the same
priority (SPEC-0008, "The details"; SPEC-0009, P7; SPEC-0010, P1; SPEC-0011,
P15; SPEC-0012, P7; SPEC-0013, P6, P10; SPEC-0014, P4; SPEC-0015, P7, P11).

The details of the extension are not a registration: the page renders them over
its list while its parameter `details`, which its registration declares in
`params`, names a Cluster (P6, P15), as the page of the tree renders the details
of a node over the tree (SPEC-0005, P17), the page of the Machines those of a
Machine over its list (SPEC-0008), the page of the MachineDeployments those of a
MachineDeployment and the page of the MachineSets those of a MachineSet, each
over its list (SPEC-0009), the page of the MachinePools those of a MachinePool
over its list (SPEC-0010), the page of the control planes those of a control
plane over its list (SPEC-0011), the page of the ClusterClasses those of a
ClusterClass over its list (SPEC-0012), the page of the health checks those of a
MachineHealthCheck and the page of the drain rules those of a MachineDrainRule,
each over its list (SPEC-0013), the page of the ClusterResourceSets those of a
ClusterResourceSet over its list (SPEC-0014), the page of the IP addresses those
of an IPAddressClaim and of an IPAddress over its list (SPEC-0015), the page of
the runtime extensions those of an ExtensionConfig over its list (SPEC-0015),
and the page of the providers those of a provider over its list (SPEC-0016).

A registration that draws nothing on any cluster of the walk of SPEC-0007 is a
line of `SILENT_VIEWS` of `e2e/scripts/pre-review-catalog.mts`, with its reason
and the session that shows it, as the panel of the Nodes is:
`src/renderer/index.test.tsx` fails on a registration with neither an entry nor
such a line.

### The version that a page reads

The page of a kind of the template lists the newest version that the host has a
store for (AGENTS.md, "CRD KubeObject Pattern"). The page of the Clusters
departs from it (SPEC-0004, P20): it reads one version alone, `v1beta2`, and
tells from the APIs that the host registers and from its store of definitions
whether the host is still checking, Cluster API is not installed, or the cluster
serves Clusters at an older version alone, which that page does not tell apart.
The page of the control planes tells the same from the Clusters, and says in a
notice over its list that the cluster serves the KubeadmControlPlanes at
`v1beta1` alone, when it does (SPEC-0011, "The page and its sidebar entry"). A
page that reads one version alone tells itself whether the cluster serves it, as
the pages of the Clusters, of the Machines, of the MachineDeployments, of the
MachineSets, of the MachinePools, of the control planes, of the ClusterClasses,
of the health checks, of the drain rules, of the ClusterResourceSets and of the
IP addresses do (SPEC-0004, P20).

### The kinds of the Custom Resources tree

What `customResources` does, and which model stays out of it, is in AGENTS.md,
"CRD KubeObject Pattern". `customResources` lists the models of Cluster, of
Machine, of MachineDeployment, of MachineSet, of MachinePool, of
KubeadmControlPlane, of ClusterClass, of MachineHealthCheck, of
MachineDrainRule, of ClusterResourceSet, of IPAddressClaim and of
ExtensionConfig at `v1beta2`, the kinds that have a page (SPEC-0001, A7). The
host reads the group and plural from the class's `crd`, and while the extension
is enabled it leaves each resource out of the Custom Resources tree of the
cluster sidebar, where it would otherwise be listed a second time next to the
"Workload Clusters", "Machines", "Machine Deployments", "Machine Sets", "Machine
Pools", "Control Planes", "Cluster Classes", "Machine Health Checks", "Machine
Drain Rules", "Cluster Resource Sets", "IP Addresses" and "Runtime Extensions"
pages.

The kinds of the control planes of the other providers, which are known only at
run time, stay in the tree too, and so does the KubeadmControlPlaneTemplate,
which has a model and details but no page and no list (SPEC-0011, P6, P13), the
ClusterResourceSetBinding, whose entries show in the list of the
ClusterResourceSets (SPEC-0014, P2), and the IPAddress, whose objects show in
the list of the claims and in its notice, and have details and a panel but no
page (SPEC-0015, "Scope"). So do the `Provider` of `clusterctl` and the seven
kinds of the operator: the page of the providers lists providers, not the
objects of a kind, and registers none of them (SPEC-0016, P12).

### What the pages share

The page of the Clusters of SPEC-0004 was the first, and its classes are the
examples of AGENTS.md, "Renderer Components". The page of the Machines of
SPEC-0008 is made the same way: its component created once, given the extension
from its registration, its list the layout of the host, and its details the
`Drawer` of the host over its list. So are the pages of the MachineDeployments
and of the MachineSets of SPEC-0009, the page of the MachinePools of SPEC-0010,
the page of the control planes of SPEC-0011, the page of the ClusterClasses of
SPEC-0012, the page of the health checks and the page of the drain rules of
SPEC-0013, the page of the ClusterResourceSets of SPEC-0014 and the page of the
IP addresses of SPEC-0015.

They all share one module, `src/renderer/pages/kind-list.tsx`, so that a change
of what it holds is made once: the cases before the list, the head of a column,
the header of the list with the chip of a filter, that by Cluster among them, on
the pages that have that filter, whose one component and one stylesheet
(`filter-chip.module.scss`) are those of the chip by class of the page of the
Clusters too, and the words of an empty filter; the model that a page keeps of
its reads for its mount, and what the page does with them from its effects; and
the cells that the lists draw alike, the Cluster, but for a ClusterClass, a
MachineDrainRule and a ClusterResourceSet, which name none, the activities and
the health, for all but the drain rules, which have no column of state, the
MachinePools, whose Status is a cell of its own, and the health checks, which
have no Status, the headline of the status, and a text with the lines of its
tooltip, as the Revision of a MachineSet, the Kind of a control plane, the
Workers of a ClusterClass and the Clusters of a ClusterResourceSet. The page of
the providers of SPEC-0016, whose rows are no objects of a kind, takes from it
the cases before the list, the head of a column and the cells of the activities,
of the health and of the headline.

The two pages of SPEC-0009 share the whole page too, `ReplicaPage` of
`src/renderer/pages/replica-list.tsx`, with the body of its list, `ReplicaList`:
each gives it one object with what is its own, its kind and its words, its
columns, its reads, its rows with their cells, and its drawer. That object is a
constant of the module of the page, never one made inside a render: a drawer
made there is another component at each render, and would mount again. A drawer
shows its object from the reads of the page, which it takes whole and which the
page publishes, or from stores of its own: the list looks for no object of the
address.

## The details

What the drawers of the pages, the panels in the details of the host and the
details of a node of the tree are made of: what the kinds share, and what each
has of its own.

### The drawers

The details of the extension are the host's `Drawer`, which the page renders
over its list (`src/renderer/details/cluster-details-drawer.tsx`), with its
content inside a `Renderer.Component.ErrorBoundary` keyed by the address of the
Cluster, and each section of the details inside one of its own keyed by the
version of the Cluster. The panel in the details of the host, `ClusterPanel`, is
the same view without the metadata, which the host renders there (SPEC-0004,
P16, P32).

A reference to an object of a provider is a `Renderer.Component.MaybeLink` to
`Renderer.Navigation.getDetailsUrl(selfLink)`, which opens the details of the
host over the page; a Cluster named in a message opens the details of the
extension through the parameter of the page, which the page sets itself and the
panel sets with `navigate` of the extension (P6, P18).

The page of the tree of a Cluster renders the details of a node the same way,
over the tree (`src/renderer/details/tree-details-drawer.tsx`), and an object of
Cluster API that they name, an owner, a template or a name in a message, selects
its node and opens its details in the same drawer (SPEC-0005, P5, P17). The page
of the Machines renders the details of a Machine the same way, over its list,
and gives the focus back to the name that opened them as the drawer of the
Clusters does (SPEC-0008; SPEC-0004, P15).

The pages of the MachineDeployments, of the MachineSets, of the MachinePools and
of the ClusterClasses render the details of their kind the same way, each over
its list (`src/renderer/details/machine-deployment-details-drawer.tsx`,
`src/renderer/details/machine-set-details-drawer.tsx`,
`src/renderer/details/machine-pool-details-drawer.tsx`,
`src/renderer/details/cluster-class-details-drawer.tsx`), in one frame,
`DetailsDrawer` of `src/renderer/details/details-drawer.tsx`: the title, the
kind and the name, such as "MachineSet: <name>", the error boundary keyed by the
address, the words of a value that names no object, the focus given back, and
the property `toolbar`, for the actions on the whole object (SPEC-0018, G11),
which only the drawers of a Cluster and of a Machine fill, each part inside an
error boundary of its own: the first with the bin (below), then `PauseToolbar`
of `src/renderer/details/pause-button.tsx` (SPEC-0019, P2), the second with
`MachineToolbar` (below).

The drawers of the MachineDeployments, of the MachineSets, of the
MachineHealthChecks, of the MachineDrainRules and of the ClusterResourceSets are
one, `ReplicaDetailsDrawer` of
`src/renderer/details/replica-details-drawer.tsx`, which takes the kind, and
hold the view of one object of theirs (SPEC-0009, P7; SPEC-0013, P6, P10;
SPEC-0014, P4), that of the MachinePools holds the view of one MachinePool
(SPEC-0010), and that of the ClusterClasses the view of one ClusterClass
(SPEC-0012, P7), whose sections, `ClusterClassSections` of
`src/renderer/details/cluster-class-details.tsx`, are one component for the
drawer, for the panel in the details of the host, `ClusterClassPanel`, and for
the node of the class in the tree, where they count the Cluster of the tree
alone.

A kind whose whole details are not there yet has a shell over the frame,
`KindDetailsDrawer` of `src/renderer/details/kind-details-drawer.tsx`, which
shows from the row of its page alone the metadata of the host, the owners as
text, the Status section, the events, and what it says when it has no object to
show. No kind takes it now: it stays for the next kind whose page comes before
its whole details (SPEC-0014, "Notes and deviations").

The drawers share how they close and when they give the focus back,
`useDrawerClose` and `focusBackLater` of `src/renderer/details/drawer-focus.ts`,
so that a change of that rule is made once.

### The error boundaries

A part of a view that must fail alone sits in a
`Renderer.Component.ErrorBoundary` that the view draws itself, inside what the
host guards: the content of the details that a page opens over its list or its
tree, the tree under the header of its page, each part of the overview, and each
section of the details of a Cluster, of a Machine, of a MachineDeployment, of a
MachineSet, of a MachinePool, of a KubeadmControlPlane, of a ClusterClass and of
a node of the tree. The inner boundary catches first, so the list, the header
and the other parts stay drawn.

- It takes `children` and a `resetKey`, and draws the children again when the
  key changes. The key is a string, such as the address of the page or of what
  the part shows, with the count of the refreshes in the tree, so that a refresh
  draws it again, or the version of an object, `versionOf` of
  `src/common/views/objects.ts`, with which a section that failed is drawn again
  when its object changes. A node of the tree that was not read has no version:
  the key of its sections is its identity with what the tree says of its read.
  An object as the key, which the host takes for the components that it guards,
  fails the type check here.
- It draws the error view of the host, whose button Back clears the error and
  goes back in the history of the frame; it has no other fallback.
- It logs nothing itself: React writes the error that it caught to the console
  of the frame, with no name of an extension, where the sessions of the
  integration tests read it as any other error.

The four sections of a KubeadmControlPlane that draw its Machines, the Members,
the Rollout, the Remediation and the Certificates, take the versions of these
into the key of their error boundary, beside that of the control plane: a
Machine changes, or goes, while its control plane does not, and an error would
stay in its place (SPEC-0011, P5). So do the Rollout of a MachineDeployment with
the versions of its MachineSets (SPEC-0009, P9), and every section of a
MachineSet but its metadata with that of the MachineDeployment that controls it,
the Remediation with what it says too, since its label may name another.

### The metadata and the managed fields

The metadata of the host come from one module,
`src/renderer/details/cluster-details-v1beta2.tsx`, the only one that names the
component of the host for them, `KubeObjectMeta`: a view takes `MetadataView` of
`src/renderer/details/reference-sections.tsx`, or `HostMeta` and
`ManagedFieldsRow` of that module.

The managed fields of a KubeadmConfig, of a KubeadmControlPlane and of the
template of each can hold values of the kubeadm configuration in the names of
their fields, so `ManagedFieldsRow` says who wrote such an object and never the
fields, as `managersOf` of `src/common/views/managed-fields.ts` gives them, and
`src/renderer/read-only.test.ts` holds every view to that one row (SPEC-0011,
P4).

The confirmation of an action names who wrote its field, the number, the date,
the version, the two forms of a pause or a mark of a Machine, by `lastManagerOf`
and `managersOfField` of the same module: they follow the keys of its closed
list `MANAGED_FIELDS` alone, or, by `lastManagerOfEntry`, those of the number or
of the date of one entry of a topology, and only names of managers leave it
(SPEC-0018, G3; SPEC-0019, P5; SPEC-0020, "The code"; SPEC-0021, "The marks";
SPEC-0025).

### The events of an object

Every drawer of the extension that shows one object keeps its sections inside
`ObjectEvents` of `src/renderer/details/events-section.tsx`, the conditions
last, within the element that holds them and the `ErrorBoundary` around it. It
is the one line that a new drawer takes for the events of its object (SPEC-0017,
P1):

```tsx
<ObjectEvents object={object as unknown as KubeObjectData}>{/* the sections of the drawer */}</ObjectEvents>;
```

It holds the read of the events of that object and draws, in this order, the
line of the newest Warning, when there is one, the sections, and the section
Events. With `undefined`, which a node of the tree that is no object, or whose
object was not read, gives it, or with an object that has no uid, it draws the
sections alone.

The view of one object that a drawer and a panel share takes the line where it
shows the metadata of the host, in the drawer alone; the shell for a kind whose
whole details are not there yet, `KindDetailsDrawer` of
`src/renderer/details/kind-details-drawer.tsx`, takes it for that kind, and the
drawer of a control plane, which is outside that shell, takes its own
(`src/renderer/details/control-plane-details-drawer.tsx`), as do the details of
a KubeadmControlPlaneTemplate in that drawer, once they read it
(`src/renderer/details/control-plane-template-details-drawer.tsx`). The panels
in the details of the host do not use it, since the host draws the events of the
object there itself (SPEC-0017, P7).

The rows, the states and every word of the section are computed in
`src/common/views/events.ts`, over plain data, but the permission, which the
notices of a tree say too (`EVENTS_PERMISSION` of
`src/common/views/read-state.ts`), and the component decides nothing. The
message of an event reaches a view through `shownMessage` of
`src/common/status/shown-message.ts` alone, which keeps back those that can
repeat the configuration of a control plane (SPEC-0017, P4). The status model
calls it too, for the message of every condition, before the parser: it cuts the
error of a file of a kubeadm configuration and the value that a refusal of one
repeats, and keeps back the error of a file in a deprecated condition that holds
it alone (SPEC-0014, P12). So a view takes the message of a condition from the
outcome of the model, and those of `status.deprecated.v1beta1` from
`deprecatedConditionsOf` of `src/common/status/index.ts`, never from the object.

The read is `ObjectEventsRead` of `src/renderer/reads/events-read.ts`: a store
and an API of its own, built with the `KubeApi` of the extension API and
`autoRegister` false, as those of the Deployments of the providers, with own
properties `getWatchUrl`, which gives the field selector to the watch, and
`watch`, which sees the refusal that the store of the host tells no view. That
module alone names the API, the store or the model of the Events of the host,
which `src/renderer/read-only.test.ts` checks, and nothing loads or subscribes
the event store of the host (SPEC-0017, P2, "Safety").

### The ways between the views

The ways of a view to the others are the members of `ViewHost`
(`src/renderer/details/cluster-details-v1beta2.tsx`), all required, which one
function, `viewDoors` of `src/renderer/pages/view-doors.ts`, makes for every
page and for every panel in the details of the host. One of them, `openList`,
opens the page of any kind with the filter by a Cluster, by the id of the page,
so that a new list adds its id to `ListPage` of
`src/common/views/cluster-details.ts`, and its door to the table beside it, and
no way of its own. The details of an object have one way for each kind that a
view opens, as `openMachineDeployment`, which the list and the details of the
MachineSets take: a link to a kind with no way yet adds its member there, and
never navigates by itself.

Each way opens its page with the one parameter that it names, so that it clears
a filter and the details that were open there; a page puts its own way in the
place of the one that it opens in itself, as the page of the MachinePools opens
the details of a pool with its own parameter and keeps its filter (SPEC-0008,
P2; SPEC-0009, P5; SPEC-0010, P3, P9, P14; SPEC-0012, P4). `openPage` opens the
page of a kind with no parameter.

A view that shows the causes of the freshness of a health gives `openProvider`
of its `ViewHost` in the `MessageLinks` that it builds, a node of the tree
included: the cause Controller not available then has the link "Open the
provider" beside it, by `ProviderDoor` of
`src/renderer/details/cluster-details-v1beta2.tsx`, and a view that forgets it
shows no link and no error. `src/renderer/details/provider-door.test.tsx` reads
the modules that build those links and fails on one that does not name it
(SPEC-0016, P14).

### The button of a Node

The name of a Node in the details of a Machine and of a MachinePool, and that of
the Machine or of the MachinePool in the section on a Node, is `NodeDoor` of
`src/renderer/details/node-door.tsx` (SPEC-0023): the button, its tooltip and
the live line under it, over `searchFor` of `src/common/views/node-search.ts`.
It is the one door that is no member of `ViewHost`, since what it opens can be
in another cluster, and it has no `data-capi-opens`: the walk of SPEC-0007
presses what has one and expects a page. A view gives it the identity of what it
names and derives nothing; it draws text by itself where a name is no DNS name.
A row of a list and a row of the tree keep the name as text.

### What an action rests on

An action that rests on more than one value gives its plan a `basis`, those
values as text, and `changed`, what the confirmation says when they are no
longer those shown; what the view knows is a function that reads the stores
again, as `PauseSource`, never the value of an old render. No view says that an
object is paused because it was asked: the `PauseWord` of the model says both
apart (SPEC-0019, P4, P6).

### The toolbar of a Cluster

The toolbar of the two drawers that show a Cluster, `ClusterDetailsDrawer` with
its property `deletes`, which the page of the Clusters gives and the overview
does not, and `TreeDetailsDrawer` for the root alone, holds
`DeleteClusterButton` of `src/renderer/details/delete-cluster-button.tsx`,
inside an error boundary of its own. The view of the Cluster hands them its
`DeletionSource` by `onDeletion`, and takes it back as it goes. `useDeletion` of
the same module keeps it for the two, in an object with the address of the
drawer: a bare source would be called by `setState`, being a function, and one
without its address would draw the Cluster before. The confirmation names the
managers that wrote the `spec`, by `managersOfSpec` of
`src/common/views/managed-fields.ts`, which looks at no key under `f:spec`
(SPEC-0026, P1, P6).

### The plan of an upgrade

The plan of an upgrade has two sources, and each has its place: the section
Topology shows the steps that the project wrote in the status
(`src/common/views/cluster-topology.ts`; SPEC-0012, P12), and `upgradePlanOf` of
`src/common/views/upgrade-plan.ts` computes them for the confirmation of an
upgrade alone, which says that it computed them (SPEC-0025, P5). Call it from no
other view. After the write, whether an upgrade is on is told by the versions
that the parts ask, and not by a condition: for 14 seconds the conditions still
said that all was well.

### The sections of a Machine

The sections of a Machine are one component, `MachineSections` of
`src/renderer/details/machine-details.tsx`, over the pure functions of
`src/common/views/machine-details.ts`, which return data with the identities of
what a section names and never the target of a link: the caller gives the
targets, the views of the extension from the drawer of the page and from the
panel in the details of the host, `MachinePanel`, and nodes of the tree from the
details of a node that is a Machine, where the metadata and the section Place
stay those of the node (SPEC-0008, P1). Its Status section is the one of a node
of the tree, `src/renderer/details/node-status.tsx`, from the row of the
Machine. The view of one Machine keeps the sections that it last computed, and
shows them for a Machine that is deleted while its details are open.

### The actions on a Machine

The actions on a Machine as a whole are icons in the `toolbar` of its two
drawers, `MachineToolbar` of `src/renderer/details/machine-toolbar.tsx`, over
the pure functions of `src/common/views/machine-actions.ts`: the drawer over the
tree has the source of its reads already, to whose index it adds the Clusters,
and that of the page takes it from the view through `onSource`, which the panel
in the details of the host does not give. The plan of an open confirmation reads
that source again at each call, never the actions of an old render, and the
DELETE carries the uid of the click that opened it.

What a control plane loses with a Machine is `memberRemovalOf` of the status
model: count no members, no quorum and no Pod condition in a view. It refuses
what the conditions prove, and a view warns of what rests on one that is
Unknown. Never offer the deletion of the last control plane Machine but where
that function answers `free`: the workload cluster is lost with it, and nothing
in the project refuses it (SPEC-0021, P1, P3 to P5).

### The marks of a Machine

The three marks of a Machine are items of the menu beside that icon,
`MachineMarksMenu` of `src/renderer/details/machine-marks-menu.tsx`, over
`src/common/views/machine-marks.ts`, which imports from `machine-actions.ts` and
never the reverse (SPEC-0021, P2). Four things there fail silently:

- a mark is read by its presence, never by its value: the project takes `""` and
  `"false"` for set. The row Marks has it from `marksOf` of the status model,
  the menu from the value of `annotationOf`, where only null is not set;
- what was not read of a control plane is not "no": `removing` of its owner is
  undefined then, and Mark to go first asks for the name as while it is true;
- the lines of Delete on a member not known, on a paused control plane, on a
  paused MachineSet and on what holds the new Machine back are false for a forced
  remediation, where the owner is asked before the Pods are moved: it has its own
  in `MACHINE_MARK_WORDS`;
- a `MenuItem` is a direct child of `MenuActions`, or the arrows of the host
  skip it, and one that is off has `aria-disabled` and a handler that prevents
  the default of the click, never `disabled`, which hides its reason from the
  keyboard.

### The sections of the kinds with replicas

The shape is that of the sections of a Machine, above: one component over pure
functions, for the drawer, for the panel and for the node of the tree. The
sections of a MachinePool follow the same shape (SPEC-0010, P1):
`MachinePoolSections` of `src/renderer/details/machine-pool-details.tsx`, over
the pure functions of `src/common/views/machine-pool-details.ts`, for the drawer
of its page and for the panel in the details of the host, `MachinePoolPanel`,
and `NodeMachinePoolSections` for the details of its node in the tree, with the
same data and links of the tree.

So do those of a MachineDeployment (SPEC-0009, P7): `MachineDeploymentSections`,
`MachineDeploymentPanel` and `NodeMachineDeploymentSections` of
`src/renderer/details/machine-deployment-details.tsx`, over
`src/common/views/machine-deployment-details.ts`; and those of a MachineSet:
`MachineSetSections`, `MachineSetPanel` and `NodeMachineSetSections` of
`src/renderer/details/machine-set-details.tsx`, over
`src/common/views/machine-set-details.ts`; and those of a MachineHealthCheck
(SPEC-0013, P6): `MachineHealthCheckSections`, `MachineHealthCheckPanel` and
`NodeMachineHealthCheckSections` of
`src/renderer/details/machine-health-check-details.tsx`, over
`src/common/views/health-check-details.ts`; and those of a MachineDrainRule
(SPEC-0013, P10): `MachineDrainRuleSections` and `MachineDrainRulePanel` of
`src/renderer/details/machine-drain-rule-details.tsx`, over
`src/common/views/drain-rule-details.ts`, with nothing for the tree, where a
rule is no node.

What the MachineDeployments and the MachineSets share, the selector, the
Machines counted, the template with its two references and the view of one
object, `replicaViewsOf`, which the MachineHealthChecks and the
MachineDrainRules take too, is in `replica-details.tsx`, over
`src/common/views/replica-details.ts`, neither of which imports the module of a
kind.

What the sections of these kinds share stands in modules that none of them owns:
the Cluster of the object and its name among the owners, a reference with its
link, its flag and why it opens nothing, a refusal, a copy control, a
disclosure, the box in which a nested table scrolls sideways alone and the clock
of a view, in `reference-sections.tsx`, over
`src/common/views/reference-sections.ts`; and what every kind with replicas and
a template of Machines shows, its counters, who sets its replicas, its versions,
whether a topology owns it, its Machines counted by their health
(`src/common/views/machine-counts.ts`) and its template, in
`replica-sections.tsx`, over `src/common/views/replica-sections.ts`, which takes
data and no object of a kind, and holds the words of the template that differ by
kind, so that the kinds of SPEC-0009 call it and copy nothing (SPEC-0010, P2).

A kind that can be scaled gives its section Replicas the answer of `scalingOf`,
or of `controlPlaneScalingOf` for a control plane
(`src/common/views/scaling.ts`), and the row Desired ends with the button
(SPEC-0018, P2). The table Parts of a Cluster takes its own from
`partScalingsOf` (`src/common/views/part-scaling.ts`), which asks those two. Its
`rolloutAfterOf` says whether `spec.rollout.after` of a
KubeadmControlPlaneTemplate has passed (SPEC-0011, P13).

The same row of a KubeadmControlPlane and of a MachineDeployment, with its count
and its button, is `RolloutAfterItem` of
`src/renderer/details/rollout-after.tsx`, over `rolloutAfterRowOf` and
`restartOf` of `src/common/views/restarting.ts` (SPEC-0020, P1, P7), also where
the topology sets the date, and the button then writes it there (P2). The row
Rollouts of a MachineDeployment, always there, with "Pause rollouts" or "Resume
rollouts", is `RolloutsItem` of `src/renderer/details/rollouts-item.tsx`, over
`src/common/views/rollout-pause.ts` (SPEC-0019, P7): never write "Pause" alone
for it, which is the pause of a whole Cluster.

### The sections of a KubeadmControlPlane

The shape is that of the sections of a Machine, above. The sections of a
KubeadmControlPlane follow it too (SPEC-0011, P5): `KubeadmControlPlaneSections`
of `src/renderer/details/control-plane-details.tsx`, over
`src/common/views/control-plane-details.ts`, for the drawer of its page, and
`NodeControlPlaneSections` for the details of its node in the tree, in the place
of the facts of the node, over the shared modules above. The row of its kubeadm
configuration says "not shown" and reads nothing: no module names the field that
holds it, which the check of Safety asserts (P4).

The template that the row Made from names is text in the tree, as it is no node
of it, and in the drawer and in the panel a button to its details, on the page
of the control planes, `TemplateButton` of
`src/renderer/details/template-door.tsx`, which the reference of a ClusterClass
to its template draws too, when it is a KubeadmControlPlaneTemplate and the view
knows its namespace, that of the class of the Cluster (P13).

Its sections Rollout, Remediation and Certificates (P12) are in
`src/renderer/details/control-plane-rollout.tsx`, over
`src/common/views/control-plane-rollout.ts`, which reads `spec.rollout`,
`spec.remediation` and `status.lastRemediation` of the control plane. They take
the Machines that it controls from the lookup of the Members, `memberResultsOf`
of `src/common/views/control-plane-members.ts`, called once for the details with
one result of the model for each: a section takes the members as pending, not
read with why, or read, and never shows an empty list for Machines that were not
read.

They name a member through `SubjectName` of
`src/renderer/details/cluster-details-v1beta2.tsx`, as a message names a
Machine, so that the caller decides what the name opens, and draw the name with
`Breakable` of `src/renderer/components/breakable.tsx`, as the label of a
condition, so that a long one wraps at its words.

The expiry of the certificates of a Machine, its tone and its reasons come from
`certificatesOf` of `src/common/views/certificates.ts` and are drawn by
`CertificatesExpiry` of `src/renderer/details/certificates.tsx`, for the details
of a Machine and for those of its control plane: write no second one, or a
Machine reads differently in the two (SPEC-0008, P5).

### The members of a control plane

The Members of a KubeadmControlPlane (SPEC-0011, P10) are `MembersView` of
`src/renderer/details/control-plane-members.tsx`, over
`src/common/views/control-plane-members.ts`: the Machines that the control plane
controls, by their owner references, each with the result of the status model
and the cells of the list of the Machines, and in the tree with the result that
the tree computed for its node. No health of a member is derived there: a
condition brings its weight from `conditionsOf`. The count, and how Machines
that were not read are said, come from `src/common/views/machine-counts.ts`, for
a MachinePool, a MachineDeployment and a MachineSet too.

What the table gives up as it narrows, and the floor under which it scrolls
inside its own box, are `memberLayoutOf` of
`src/common/views/member-columns.ts`, a pure function, since a stylesheet alone
would give a unit case no order to read. Its numbers are those of the font of
the table, the small font of the host: a table in another font, or a mark with
another padding, needs others, and a unit case fails for a control plane of the
fixtures that asks for more than the drawer as it opens.

A cell of its marks is a badge with a tooltip, after whose parts the host puts
an empty element: the text of a cell stands apart from its mark by a margin of
its own and never by a gap of the cell, which that element would take from the
text.

### The sections of another control plane

The sections of a control plane of another provider (SPEC-0011, P14) are
`OtherControlPlaneSections` of
`src/renderer/details/other-control-plane-details.tsx`, over
`src/common/views/other-control-plane-details.ts`, for the drawer of the page
and, through `NodeControlPlaneSections` too, for the details of its node in the
tree. They read the fields of the contract, at `v1beta2` or `v1beta1`, and no
field of the spec of a provider, whatever the kind; the one row for a kind by
its name is Tenant, of a KamajiControlPlane. What a KubeadmControlPlane says of
the same fact is one function, or one component, for both: the Cluster and the
topology of the Place are `clusterPlaceSection` and `ControlPlanePlaceView`
(`control-plane-place.tsx`).

### The drawer of the control planes

The page of the control planes has its drawer in the same frame
(`src/renderer/details/control-plane-details-drawer.tsx`), titled with the kind
of the object, as "KubeadmControlPlane: <name>", with words of its own for an
object that it does not show, since a control plane of another provider is found
through its Cluster. For the address of a KubeadmControlPlaneTemplate it mounts
`ControlPlaneTemplateDrawerBody` of
`src/renderer/details/control-plane-template-details-drawer.tsx`, which holds
the read of that one template and says its states, with the sections of
`src/renderer/details/control-plane-template-details.tsx` over
`src/common/views/control-plane-template-details.ts`: a field that the template
does not set reads "not set", never what a control plane does, which its tooltip
says (SPEC-0011, P13).

The drawer shows the sections of a control plane after its metadata, those of a
KubeadmControlPlane or those of a control plane of another provider, over the
reads of the page or over stores of their own (SPEC-0011, P14, P15). The view of
a KubeadmControlPlane over stores of its own and the panel, `ControlPlanePanel`,
draw the body of that drawer, the panel without the metadata and the events, and
the drawer mounts that view: they are in its module, since two would import each
other.

### The drawers of the other kinds

The sections of a ClusterResourceSet, in
`src/renderer/details/cluster-resource-set-details.tsx`, are one content for its
drawer, for the panel in the details of the host and for its node in the tree,
whose table has the Cluster of the tree alone (SPEC-0014, P4, P5).

The IPAddressClaims and the IPAddresses have one drawer,
`src/renderer/details/ip-address-details-drawer.tsx`, titled with the kind of
the object, over the view of one object that the kinds with replicas share,
`replicaViewsOf` of `src/renderer/details/replica-details.tsx` (SPEC-0015, P7);
the tree draws their sections Pool and Address alone, `NodeIpamSections` of
`src/renderer/details/ip-address-details.tsx`.

The ExtensionConfigs have theirs in
`src/renderer/details/extension-config-details-drawer.tsx`, titled
"ExtensionConfig: <name>", over the sections of
`src/renderer/details/extension-config-details.tsx`, which the panel shows too,
without the metadata and the events (SPEC-0015, P11).

### The details of a provider

The drawer of a provider, `src/renderer/details/provider-details-drawer.tsx`, in
the same frame too, is titled with the label of the provider and has neither
metadata nor events, since a provider is no one object (SPEC-0016, "The
details"). A Status section drawn from the row of a page is one component,
`RowStatusView` of the module of the shell, for a kind of the shell and for each
object of the operator in the drawer of its provider.

The sections of the details of a provider are pure functions of
`src/common/views/provider-details.ts` over its row, which
`src/renderer/details/provider-details.tsx` draws, each inside an error boundary
whose key changes with what the section shows. A kind in them is a link to the
page that lists it by `KIND_PAGES` of `src/common/views/kind-pages.ts`: a new
page of a kind adds its line there, by the group and the kind, and its id to
`KindPage`, and `src/renderer/index.test.tsx` holds the table against
`customResources` and the pages registered (SPEC-0016, P8, P14).
