# Design

The design decisions of the Freelens extension for Cluster API, on top of the
directives of the Freelens extension kit, its `docs/design.md` at the version
that AGENTS.md names. They are what the views share. Each spec of a view
declares its own design and any departure, and updates this document in the
same pull request (kit, `docs/design.md`, "How it is enforced"). The first
view, the list and the details of Clusters, set the rules below
([SPEC-0004](../specs/SPEC-0004-clusters.md)); the tree of a Cluster added the
rules of a tree, of the details of every object of a Cluster, of the links
between them and of the reads of a view by its own kinds
([SPEC-0005](../specs/SPEC-0005-cluster-tree.md)); a Cluster with the control
plane of another provider added the word of counters that are not Machines,
the version that a control plane reports, the cause of an activity that cannot
be read, and the way to the tenant of a KamajiControlPlane, which the Kamaji
extension of the organization shows
([SPEC-0028](../specs/SPEC-0028-other-control-plane.md)); the overview of a
management cluster added the rules of an overview, its numbers as cards or as
charts, what needs a look, its doors and the filter of the list inside it, the
second child of the root entry, and the one read from which every view takes
the controllers of the providers
([SPEC-0006](../specs/SPEC-0006-overview.md)); the ground rules of the actions
added the confirmation of a write
([SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md)); the later views add
theirs.
The facts behind them are in
[SPEC-0001](../specs/SPEC-0001-reconnaissance.md), and the rules of status in
[SPEC-0003](../specs/SPEC-0003-status-model.md).

A path prefixed with `freelens:` is in Freelens at `v2.2.0`. The documents of
this repository are cited by their name, the specs by their number and rule,
as "SPEC-0003, P31", and the kit as `kit` with its file.

## The status model in lists and details

- Every view takes the status of an object from the three entry points of
  SPEC-0003, `statusOf`, `conditionsOf` and, for a MachineHealthCheck,
  `healthCheckOf`, and adds no rule of status of its own. A count over several
  objects counts the results of the model, and a mark over several objects is
  one that the model computes (SPEC-0003, "How a view uses it").
- The context of the model is built from the stores that the view reads
  (SPEC-0001, A2), once for each change of the stores, through indexes by
  Cluster and by owner, and never row by row while a list renders (kit,
  `docs/design.md`, "Interaction and performance"). The key of a result holds
  the `uid` and the `resourceVersion` of the object and of every object of its
  context, the version of `controllers`, and the time that the result names
  (SPEC-0003, "How a view uses it").
- A page reads its stores as the host reads those of its own lists: the list
  layout of the host subscribes the store of the page and, as its dependent
  stores, those of the context, one load of the namespaces of the filter and its
  subscribe for each store, again when the filter changes (SPEC-0004, P19). Past
  a budget of 200 watches, its stores times those namespaces, each store reads
  and watches the whole cluster once where the host may follow it, and the page
  shows the namespaces of the filter alone; elsewhere the stores are followed in
  their order while the budget lasts, and the page says which kinds were read
  once (SPEC-0004, P19, P34, "Notes and deviations"). Each
  store reaches the layout through one adapter, which passes the reads of the
  store, tells the page its loads and their failures, and selects nothing and
  removes nothing, so that no selection that the host keeps on its store reaches
  the page; the store of definitions is only read, never subscribed (SPEC-0004,
  P19). The page loads nothing itself, and its list has the limits of the lists
  of the host, which SPEC-0004 lists. A namespace is loaded once a load that
  includes it has ended in the mount of the page, whatever new mounts of the
  layout a new set of stores causes; after a load over the whole cluster that
  the host follows, a namespace that the filter adds while every namespace stays
  selected counts as loaded, since the host loads nothing for it and its watch
  brings its objects. Until a namespace is loaded, its rows are not listed and
  its objects are not given to the model; the list shows the spinner of the host
  until the first load of the page has ended, and then while a load runs with no
  row, never its empty list (SPEC-0004, P19). The rows and the context of the
  model take from each store its items in the namespaces loaded alone, since a
  store keeps those of a namespace that the filter no longer selects, unwatched,
  and past that budget holds those of namespaces that it never selected
  (SPEC-0004, P19). An object of the context in a namespace that is not read, as
  a class in another namespace than its Cluster in the list and the details of
  a Cluster, is left out, and the model notes it (SPEC-0004, "What the view
  reads"). The controllers of the providers come from a read of their own,
  which no filter narrows ("The controllers of the providers"; SPEC-0006, P20,
  which amends SPEC-0004, P2). A view of one Cluster whose namespace the page
  does not read, or reads with a kind that is read once and not followed
  (SPEC-0004, P19, P34), reads its Cluster and that namespace through stores of
  its own, of the model's class or of a generic class for the kinds of
  providers, never registered (SPEC-0004, P31), with the kinds of that view,
  which the read takes as a parameter: the details and the panel those of
  SPEC-0004, the tree its own,
  with its ClusterClass in the namespace that its reference names, which the
  tree reads too when it is another (SPEC-0005, P6). The read of the tree is
  never the source of the mounted page, which the panel would take (SPEC-0005,
  P6). Two views of one Cluster can then differ: the root of the tree rests on
  the gates of a class in another namespace, which its row in the list leaves
  out and notes unless the filter selects that namespace; so do its details
  and the panel, which take the reads of the page when those cover the
  namespace of the Cluster, and otherwise read with their own, which read that
  namespace alone; each takes the one model, with the inputs that its read
  gives, and the note of the model says which input is missing (SPEC-0004,
  P16, P31; SPEC-0005, P6). Whether the host follows the list, a page reads from
  the public `context` of one store of the model's class, built once in the
  frame and never loaded, registered or subscribed (SPEC-0004, P34).
- An activity in progress changes the tone of an Unhealthy or Degraded health,
  never its word, and only within its threshold, counted from a start that the
  project wrote: past it, or with no start written, the tone is that of a
  warning (SPEC-0003, D2, P2, P34). The kit allows that softening for a bounded
  time counted from a time that the project wrote (kit, `docs/design.md`,
  "Status").
- An input that is still loading is not given yet: its mark shows the
  spinner of the host in its place, never Unknown. An input that cannot be
  read is not given either, and the model notes it (SPEC-0003, "What it takes
  and returns").
- A view evaluates the model with the time of the evaluation, and again at
  the earliest time that the result names, not at every tick (SPEC-0003,
  "What it takes and returns").
- A list of a kind with a status shows state in three columns, after the
  columns of the domain: Activity, Condition and Status (SPEC-0004, P7). In a
  narrow window the columns of the domain give their room first, the namespace
  and then the class before the others, the name last and the version never,
  since `v1.36.4` and `v1.37.0` read the same once they are cut, through the
  classes of their cells, whose stylesheet gives the columns of state a minimum
  width, as small as cells of one line allow, and no shrink (SPEC-0004, P7,
  "Notes and deviations"). In a window 1280 px wide the Activity of every list
  whose kind can read Provisioning holds it whole before the ellipsis of its
  duration, its room from the namespace first, then from the text that is cut
  already, and "Scaling down", the widest activity but "Rollout paused", without
  its last letter; at 1024 px the start of the word is enough (SPEC-0004, "Notes
  and deviations"). In the window that Freelens opens, 1440 px wide, the titles
  are whole but one, and so are the activities of each kind with their minutes
  and "Healthy" with "stale": the room beyond the bases goes to them first, the
  health up to a maximum, and then to the names and to the Status, whose text is
  cut anyway (the same notes).
  The list of the Machines, which
  has ten columns, departs from the minimum widths and from that order, by what
  was measured in the app: every column but the Age shrinks, the columns of
  state less than those of the domain and down to a minimum that keeps the first
  word of their first mark, so that nothing scrolls sideways down to a window
  about 1010 px wide, and the domain gives its room in an order of its own, the
  namespace first, then the Node, then the name, the Cluster and the role
  together, and the version last, since a version says nothing once cut
  (SPEC-0008, "Notes and deviations"). The list of the
  MachinePools, of ten columns too, departs from both the same way, by a
  measure of its own in the app, and nothing scrolls sideways from a window
  1016 px wide up; its Replicas and its Nodes have the bases of their titles,
  wider than their values need, and give their room first after the
  namespace, their room coming from the Status, whose sentences are cut and
  whole in their tooltip, from the name and from the Cluster (SPEC-0010,
  "Notes and deviations", the widths of the list). The list of the
  MachineDeployments, of ten columns too, departs from both the same way, by a
  measure of its own in the app, and nothing scrolls sideways in a window
  1024 px wide: its Replicas and its Up to date have the bases of their titles
  and give their room first after the namespace, as the counters of the
  MachinePools do (SPEC-0009, "Notes and deviations", the widths of the list).
  The list of the MachineSets, of eleven columns, departs from both the same
  way, by a measure of its own in the app, and nothing scrolls sideways in a
  window 1024 px wide: its MachineDeployment has the widest base of the domain, and its title,
  the longest of any list, is cut all the same; its Revision and its Replicas,
  whose values are short, give their room first after the namespace (SPEC-0009,
  "Notes and deviations", the widths of the list of the MachineSets).
  The list of the control planes, of eleven columns, departs from both the same
  way, by what was measured of its first widths in Freelens 2.1.0 on the
  fixtures, in windows 1280 px and 1024 px wide: nothing scrolled sideways, but
  at 1280 px the health "Unhealthy", the headline "Available" and the title
  "Initialized" were cut. The widths that it has now hold the three whole there
  by that measure, and the health "Degraded" at 1024 px too, their room coming
  from the name, from the Cluster and from the Kind (SPEC-0011, "Notes and
  deviations", the widths of the list).
  The list of the ClusterClasses, of ten columns too, takes its widths from
  that of the MachineDeployments by the same method, and a measure of its own
  in the app changed none (SPEC-0012, "Notes and deviations").
  The list of the health checks, of nine columns, has widths worked out by the
  same method, and a measure of its own in the app gave the Remediation the
  room of its number, and at 1024 px the Targets and the Condition that of
  their words, most of it from the Unhealthy (SPEC-0013, "Notes and
  deviations", the widths of the list).
  The list of the drain rules, of seven columns, has widths worked out by the
  same method, and a measure of its own in the app gave the title of the
  Namespace its room at 1280 px and "1 selector" its own at 1024 px (SPEC-0013,
  "Notes and deviations", the widths of the list of the drain rules).
  The list of the IP addresses, of ten columns too, has widths worked out by
  the same method, and two measures of its own in the app gave the Activity the
  room of "Provisioning" before the ellipsis of its duration, from the Cluster
  and from the Machine, then from the Condition and from the Pool (SPEC-0015,
  "Notes and deviations", the widths of the list and of the two lists).
  The list of the ClusterResourceSets, of nine columns, has widths worked out by
  the same method from those of the control planes, and a measure of its own in
  the app at 1280 and at 1024 px changed none (SPEC-0014, "Notes and
  deviations", the widths of the list).
  The list of the runtime extensions, of eight columns, has widths worked out by
  the same method, and a measure of its own in the app gave the Activity the
  room of "Unknown" and of "Paused", from the Condition (SPEC-0015, "Notes and
  deviations", the widths of the list of the runtime extensions and of the two
  lists).
  The list of the providers, of ten columns too, takes its widths from that of
  the control planes by the same method, the columns of state shrinking last,
  its rows having no cell of a menu, and a measure of its own in the app gave
  the Name and Recorded by the room of "control-plane-kubeadm" and of "Not
  recorded" at 1280 px, from the Controller, from the Condition and from the
  Status (SPEC-0016, "Notes and deviations", the widths of the list).
  Each cell is one line: the marks of a cell sit side by side,
  with its notes after them, each part a quarter of an em after the one before
  it, a spinner of a part that waits for its inputs among the notes, all at the
  middle of the line, what does not fit is cut with an ellipsis, and the
  tooltip of the cell carries its whole content; no mark in a cell has a
  tooltip of its own, and no cell expands on a click (kit, `docs/design.md`,
  "Lists"; SPEC-0004, P12, "Notes and deviations"). A
  title of the head that its column does not hold is cut the same way, by a
  badge whose tooltip carries it whole, and that of the column that is sorted
  is cut before the arrow of the sort, never under it (SPEC-0010, "Notes and
  deviations"). A list of a kind with no status shows
  no column of health or activity, and Deleting as the state of a row that is
  deleting (SPEC-0003, P16).
  - Activity: each activity, in a mark of its tone, with its state when it is
    not Progressing and its duration, in the order of the closed set of
    SPEC-0003, Replacing included (SPEC-0003, "The closed sets"). A control
    plane that has none of `RollingOut`, `ScalingUp` and `ScalingDown`, and its
    Cluster, stay Unknown, but while they are deleting, and are never read as
    Idle, and the model gives each, with that Unknown, the note
    `activities-not-written`: for that note alone, the tooltip of the cell says
    why, next to the activity Unknown, and the details say it among the notes of
    the model (SPEC-0003, P1; SPEC-0028, P9).
  - Condition: the word of the health in its tone, then the word "stale" when
    the health has a mark of freshness, and, for a Cluster, how many of its
    MachinePools are of unknown health, when one is (SPEC-0003, the rule of
    Cluster); the tooltip of the cell names each cause of stale and when it
    began (SPEC-0004, P12), and, in the list of the control planes, the types
    of the issues of the health, as written (SPEC-0011, P9), and, for a
    ClusterClass whose generation is not observed, Older generation or Paused,
    "The topology of its Clusters is not reconciled until the class is.", as
    the row Freshness of its details and the row Class of the Topology section
    of a Cluster do (SPEC-0003, P8). N/A for an object with no health.
  - Status: the headline of the message of the condition that sums the object
    up, its reason when the message is empty, and N/A when the object has no
    such condition (SPEC-0004, P11). The headline is the first line of the
    message without its bullet, and, when that line is a subject with no words
    of its own, such as `* WorkersAvailable:`, the subject and the first line
    under it with words, both without their bullets: no headline starts with
    the bullet of the parser, which the tooltip keeps (SPEC-0004, "Notes and
    deviations", decided under the delegation for M1). For a kind whose summary
    is not a condition, such as a MachineSet, a MachinePool or a
    MachineHealthCheck (SPEC-0003, P9 to P11), the cell shows what the health
    of the object rests on as the model returns it: for a MachineSet, in its
    list as in the tree, `<available> of <replicas> Machines available`, with
    the message of `MachinesReady` in the tooltip (SPEC-0009, "The lists"); for
    a MachinePool with
    Machines or with none at 0 replicas, in the list of the MachinePools, in
    the tree and in the details of both,
    `<available> of <replicas> <word> available`, in the word of its counters,
    Machines where its infrastructure pool names a kind and replicas where it
    names none or the view does not know it, so that a pool with Machines
    whose field the view does not know reads replicas, and, while that read is
    pending, the spinner of the host in the place of the word, between the two
    numbers and "available" ("Words"; SPEC-0010, P4); for a
    MachinePool without Machines and with replicas, the note of the model, in
    the list of the MachinePools and in the details of a pool in the sentence
    that the same field selects ("Words"), and in the cell of the tree in its
    first sentence whatever that field says, and, for one whose
    Machines the view did not read, the reason,
    "Not read, so not given to the status model: its Machines."; for a
    MachineHealthCheck, `<healthy> of <expected> targets healthy`, in the tree
    and in the Status section of its details, while its list, where the column
    Targets says it, has no Status column (SPEC-0013, P2, P6); for an
    IPAddressClaim that writes no `Ready`, in the tree, the name of the
    IPAddress of `status.addressRef`, and, in the list of the IP addresses,
    whose column Address shows it, why the claim waits, or N/A ("Words"); for an
    object of a provider that writes no condition that sums it up and is ready by
    the field of its contract, in the tree, in the list of the control planes and
    in the row "Rests on" of their details, "Ready by its contract", with the
    field in the tooltip, as `status.initialization.provisioned: true`
    (SPEC-0003, P15); for a ClusterResourceSet, in the tree, the headline of
    `ResourcesApplied`, and, in the list of its kind, the first that holds of
    what "Words" says; and N/A, with the tooltip that the kind has no status,
    for a template, a binding and an IPAddress (SPEC-0005, P10).
  - Counts: a row that holds other objects, as a node of the tree, counts them
    after its own marks, in its cell Condition, worst first, in the order in
    which the columns of state sort: Unhealthy, Degraded and Unknown, then
    those not read and those not found, then Healthy, and last those with no
    health, as `12 objects: 1 Unhealthy, 1 not read, 10 Healthy`; the number of
    the stale ones of a health follows its count in parentheses, as
    `13 Healthy (2 stale)`, and the spinner of the host stands in their place
    while one of them still loads. It counts objects, never a row that is no
    object, which shows the counts alone, nor an entry of a binding. The counts
    are words of the cell, not a control: the row is the door (SPEC-0005,
    P11).
- A nested table of the details whose cells hold marks gives way as the drawer
  gets narrower, in steps, each taken in every row at once, or by taking more
  lines. In the table of the Members of a control plane the first step takes out
  the reasons of the conditions, in all their columns; then the text of the
  version goes, its mark kept; then the name of the Machine goes, but for its
  end; and last the health goes from each State cell that shows an activity. The
  mark of a condition and an activity are never cut, and what gave way is whole
  in the tooltip of its cell. The columns take their widths from the marks that
  their rows show, and the width at which the last step is taken and every
  column still holds what is never cut is the floor of the table: down to it
  nothing scrolls sideways, and under it the table keeps its widths and scrolls
  inside a box of its own, which is a stop of Tab only then, while the drawer
  and the other sections do not scroll sideways (SPEC-0011, P10). A table must
  not scroll in the drawer as it first opens, 725 px wide: that of the Members
  is in the small font of the host for it, and its widths come from the letters
  of that font and from what a mark was measured to add to them in the app
  (SPEC-0011, "Notes and deviations").
- The table of the MachineSets in the section Rollout of a MachineDeployment is
  in the small font of the host too, for the same reason. Its Activity and its
  Condition hold the widest of their marks, and the revision, the name, the
  version and the counts of the Machines take the lines that they need, so that
  no width cuts a word. Under its floor, 618 px, it keeps its widths and scrolls
  sideways inside its own box, alone, which Tab reaches, as each table of a
  ClusterClass does (SPEC-0009, P9, "Notes and deviations"). The other nested
  tables of the details stand in the same box, but for that of the Members,
  which has its own, and those of the events, which wrap down to any width:
  among them the parts of a Cluster, with a floor of 448 px, and the parts of
  its topology, 343 px, or 553 px while an upgrade is on (SPEC-0004 and
  SPEC-0012, "Notes and deviations").
- A value of the details wraps, a text with a tooltip too, where a cell of a
  list cuts it with an ellipsis; a mark keeps its line (SPEC-0004, "Notes and
  deviations").
- The columns of state sort worst first: the health Unhealthy, Degraded,
  Unknown, Healthy, then no health; the activities in the order of the closed
  set of SPEC-0003 by the first of a row, then Unknown alone, then Idle; a
  version by the order of the parser of SPEC-0003, one that it does not know
  last (SPEC-0004, P28).
- The details show, in this order: the health, the condition it rests on and
  the source of its tone, and, for a Cluster, how many of its MachinePools
  are of unknown health; the activities, each with its state, its start, its
  duration, its tone and what the project writes of it, such as the stage of
  a deletion or the form of a pause, whose line ends with the button "Resume";
  for a Cluster, how many of its objects say that they are paused, in the row
  "Paused objects" ("Pausing and resuming a Cluster"); each cause of freshness
  and when it
  began; the summary, with its message nested and the objects it names, as
  "Between the objects of a Cluster" shows them; the issues; the notes of the
  model; the phase; the parts of the object, each with its own status; and
  the conditions, each with its weight (SPEC-0004, "The details"). The details
  of every other object of a Cluster show, in this order: the metadata of the
  host; its place, the node above it and the field by which it was found, or
  why no rule placed it; its status, as those of a Cluster show theirs; its
  facts, those of its kind and, for an object of a provider, the field of its
  contract that says it is ready, which for an infrastructure machine pool is
  the one of its two fields that answered, or, at `v1beta2`, both when
  neither is set (SPEC-0003, "Notes and deviations"), and the link to the
  details of the host; and its conditions, each with its weight (SPEC-0005,
  P17). A Machine, a MachineDeployment, a MachineSet and a MachinePool show the
  sections of the details of their own page in the place of those facts, one
  content in every place (SPEC-0008, P1; SPEC-0009, P7; SPEC-0010, P1), and so
  does a control plane: a KubeadmControlPlane, whose rows Topology and Made from
  follow those of its place, and one of another provider, whose rows Topology,
  Kind, Tenant, for a KamajiControlPlane, and In Freelens do (SPEC-0011, P5,
  P14). An IPAddressClaim and an IPAddress show there two
  sections of the details of their page, Pool and Address, and keep the Status
  and the Place of a node (SPEC-0015, P7). A ClusterResourceSet shows there the
  sections of the details of its page, from the Status on, with the Cluster of
  the tree alone (SPEC-0014, "The details of a ClusterResourceSet"). Every
  drawer of the extension that shows one object ends, after its conditions, with
  the section Events, the events about that object, and, when they hold a
  Warning, starts with a line that names the newest one. A node of the tree that
  is no object, or whose object was not read, was not found or still loads, has
  neither (SPEC-0017, P1, P4).
- The phase is never a column. The details show it as the project writes it,
  with the remark that the project tells no software to decide on it where
  the type of the phase says so, as for a Cluster, a Machine and a
  MachinePool, and not for a MachineDeployment (SPEC-0004, P10; SPEC-0005,
  P17). A MachineSet has no phase (SPEC-0001, R2.56).
- A form that the project has deprecated, such as the failure fields of
  `status.deprecated` or the phase `Failed`, shows with the label
  "deprecated" (SPEC-0001, A5; SPEC-0003, P6).

## Tones and their tokens

Each state takes the token of the theme that SPEC-0003 gives it (SPEC-0003,
P31):

| Tone                  | Token               | States                                                                                                                              |
| --------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Healthy               | `--colorOk`         | Healthy; the weight Ok                                                                                                              |
| Progress, and at rest | `--colorInfo`       | Unhealthy or Degraded in the tone of progress; an activity in progress within its threshold; the weights Activity and At rest; Idle |
| Warning               | `--colorWarning`    | Degraded in the tone of its health; Unhealthy or Degraded in the tone of a warning; an activity past its threshold, or Blocked      |
| Error                 | `--colorError`      | Unhealthy in the tone of its health; the weight Issue                                                                               |
| Stopped               | `--colorTerminated` | Deleting within its threshold; Paused; Rollout paused                                                                               |
| Unknown               | `--colorVague`      | Unknown health; the activity Unknown; an activity whose state is Unknown; the weight Unknown; a mark of freshness                   |
| None                  | No token            | No health: the text N/A                                                                                                             |

A mark is the `Badge` of the host. Its word keeps the color of the text of
the theme; its tone is a background that `color-mix` takes from the token,
and a border of the token. A mark of the tone Unknown keeps the background
that the host gives every badge, which is `--colorVague` itself
(freelens:packages/core/src/renderer/components/badge/badge.module.scss:34-39).
A token is never the color of a word: `--colorVague` and `--colorTerminated`
cannot be read as words on the content of the dark Freelens theme
(freelens:packages/core/src/features/theme/files/common/freelens.theme.yaml:31,
72, 73; SPEC-0004, P21). The words carry the meaning without the color.

No view authors a color, and none tells a dark theme from a light one: the
tokens do. Every view is checked in the dark and the light theme of Freelens
and in a theme that is not the default, such as its high contrast theme
(kit, `docs/design.md`, "Theme").

The numbers of an overview give each group the token of its mark, as SPEC-0006,
P4 lists them, and no color of their own: Healthy `--colorOk`; a stale Healthy,
Unknown and a group not found or not read `--colorVague`; a health in the tone
of progress `--colorInfo`; Degraded, a health in the tone of a warning, and no
health whose deletion is past its threshold or Blocked, `--colorWarning`;
Unhealthy `--colorError`. No health within its threshold, as Deleting, takes no
token, as the table above gives it: its words alone say it, and its part of a
bar or of a ring is drawn in `transparent`. A status of a card of the
host takes the variable of the token, as `var(--colorOk)`, which the host asks
of an extension; an arc of a chart of the host takes the value that the active
theme gives the token, read in an observer, so that a change of the theme, of
its variant or of the accent color draws it again, since a canvas takes no
variable (SPEC-0006, P4, P16).

## Words

- The names of the closed sets are those of SPEC-0003: Healthy, Degraded,
  Unhealthy, Unknown; Deleting, Paused, Rollout paused, Provisioning,
  Upgrading, Rolling out, Scaling up, Scaling down, Remediating, Updating,
  Replacing, Idle, Unknown; Progressing, Blocked, Unknown, the states of an
  activity; Ok, Issue, Activity, At rest, Unknown; Paused, Older generation,
  Controller not available, Workload cluster unreachable, CA not injected
  (SPEC-0003, "The closed sets"). The last, on an ExtensionConfig alone, says
  "The controller runs no discovery until it can copy the CA from the Secret
  <namespace>/<name>", the Secret as the annotation of the object names it
  (SPEC-0015, P12).
- An activity in progress reads its name and how long it has lasted, as
  "Rolling out 4m12s". One whose state is Blocked or Unknown adds that state,
  in the words of SPEC-0003, as "Rolling out Blocked 4m12s"; Progressing is
  left unsaid. An activity whose start the project did not write has no
  duration (SPEC-0003, P34).
- The words of the project are shown as it writes them, never humanized or
  reworded: kinds, names, condition types, reasons, messages, phases and the
  items of an annotation. A message keeps its lines, nested as the parser of
  SPEC-0003 gives them (SPEC-0003, P27). A message that can repeat a text that a
  user wrote is the exception: that of an event of two reasons is not shown, and
  that of a condition is cut ("What the details never show").
- A missing value is N/A, with a tooltip that says why when the reason is
  known: not written yet, no managed topology, not set by the topology, a kind
  that keeps no replicas, a kind that has no status, an object that the view
  could not read, as a control plane whose version it takes from that object
  (SPEC-0028, P11), an object that is deleting, to which the model gives no
  health, with the stage of its deletion in its details (SPEC-0005, "Notes and
  deviations"), a class that names no template of an infrastructure or of a
  control plane (SPEC-0012, "The list"). In the lists of the MachineDeployments
  and of the MachineSets the tooltip of that N/A in the column Condition holds
  the first line of the message of `Deleting`, or, with no message, "No health:
  the MachineDeployment is deleting", or the MachineSet (SPEC-0009, "The
  lists"); in the list of the ClusterClasses it says "No health: the
  ClusterClass is deleting", in that of the health checks "No health: the
  MachineHealthCheck is deleting", in that of the ClusterResourceSets "No
  health: the ClusterResourceSet is deleting", in that of the IP addresses
  "No health: the IPAddressClaim is deleting", and in that of the runtime
  extensions "No health: the ExtensionConfig is deleting". A MachinePool that is
  deleting is the exception, since the project writes no stage for a pool: in
  its list, the cells Condition and Status read N/A with "No health: the
  MachinePool is deleting", and on its node in the tree with "No health: it is
  deleting.", neither with a word of a stage (SPEC-0010, P17).
- A Cluster that is deleting while the project wrote no stage, its `Deleting`
  still `False` or not there, reads "Stage: none written yet" in the section
  Status of its details. The line says what is written: it derives no state and
  has no tone. Where the conditions could not be read there is no line
  (SPEC-0026, "Notes and deviations").
- The role of an object of a provider is said in the words of the closed set of
  SPEC-0003, the eight of `ProviderRole`: infrastructure cluster, control plane,
  infrastructure machine, bootstrap config, infrastructure machine pool, IPAM
  pool, remediation request, template (SPEC-0003, P15; SPEC-0005, P9). The role
  of an object of Cluster API is its kind.
- An object is of Cluster API when its group and its kind are among the kinds
  of SPEC-0001, R1, the `Provider` of `clusterctl` and the seven kinds of the
  operator included (SPEC-0001, A12): every kind of `cluster.x-k8s.io`,
  ClusterResourceSet and ClusterResourceSetBinding, KubeadmConfig and
  KubeadmConfigTemplate, KubeadmControlPlane and KubeadmControlPlaneTemplate,
  IPAddress and IPAddressClaim, ExtensionConfig, Provider of
  `clusterctl.cluster.x-k8s.io`, and the kinds of `operator.cluster.x-k8s.io`.
  None of them ever gets the link to the details of the host (SPEC-0001, A7).
  Any other kind is of a provider, one in the same groups included (SPEC-0005,
  P5).
- An object that a view cannot read says "Not read." and why, or that it is
  not found when its namespace, which was read, does not hold it; in its cells
  of Activity and Condition it reads "Not read" or "Not found", never N/A,
  which says that a kind has no status, and in its cell Status the reason
  (SPEC-0004, P18; SPEC-0005, P12).
- Counters name their kind and their unit: desired, current, ready,
  available and up to date, each with the word of what is counted. A cell of
  counters shows the available of the desired, as `2/3`, with every counter in
  its tooltip (SPEC-0004, P8). The counters of a control plane carry the word
  of what it counts, as far as the view knows it. A KubeadmControlPlane counts
  Machines, by its kind, whether its object was read or not, with no spinner
  for the word, and so do the control plane Machines of a Cluster with no
  control plane reference. A control plane of another kind shows the spinner
  of the host in the place of its counters while its own object still loads,
  then Machines when that object has `spec.machineTemplate`, which the
  contract asks of a control plane of Machines, and replicas when it has none
  or when the view could not read it, since replicas is the word of the
  contract and claims nothing of what a replica is. The count of each version
  of the control plane takes the same word (SPEC-0028, P10).
- The counters of a MachinePool carry the word of what they count by the same
  rule, from one field of its infrastructure pool,
  `status.infrastructureMachineKind`, which the controller follows, and never
  from the number of Machines that the view read: Machines where the field
  names the kind of the Machines that the provider keeps, also at zero and
  while the pool has no Machine; replicas where it names none, and where the
  view does not know it, the infrastructure pool or its definition not read,
  that pool with no status yet, or the field of a type that is not text; and the
  spinner of the host in the place of the word while that read is pending, never
  "Not read.", which is an answer. The tooltip of the Replicas cell says, with
  the counters, what they count: for Machines, that Ready, Available and Up to
  date count the Machines of the pool whose `Ready`, `Available` and `UpToDate`
  is `True`, and that Current is the count that its infrastructure pool reports;
  for replicas of a pool whose provider keeps no Machines, that Ready and
  Available copy Current, whatever the readiness of the Nodes, that Up to date
  copies Desired, and that Current is the count that its infrastructure pool
  reports; and, where the view does not know the field, "Not read." with why,
  "The field status.infrastructureMachineKind is not written yet." for an
  infrastructure pool with no status, or "The field
  status.infrastructureMachineKind holds a value of the wrong type, read as
  unknown.", and that the infrastructure pool tells what these counters
  count, with nothing of what they copy. The count of each version reported
  takes the same word (SPEC-0010, P4, P5, P6). The word is the same in the
  list, in the details and on the node of the pool in the tree. The section
  Replicas of the details gives each counter a row, with what the project
  counts in it in its tooltip, and says of a pool that is deleting "This
  MachinePool is deleting: its counters, its versions and its Nodes are as they
  were when the deletion started." (SPEC-0010, "The details", 4, "Notes and
  deviations").
- The note of the model that a MachinePool asked to run replicas has no
  Machine is said, in the list of the MachinePools and in the details of a
  pool, by the same field, so that
  it never says of the counters what the field denies: "This MachinePool has
  no Machines: its counters count the instances of its provider, whatever the
  readiness of their Nodes.", where its infrastructure pool names no kind;
  "This MachinePool has no Machines yet: its provider keeps Machines for it,
  as <Kind>, and has made none.", where it names one; "This MachinePool has no
  Machines.", with "Not read." and why, the words of the field of the wrong
  type, or "The field status.infrastructureMachineKind is not written yet.",
  where the view does not know it; and the spinner of the host in the
  place of the sentence while the read is pending. The health stays the
  Unknown of the model in each (SPEC-0010, P4; SPEC-0003, P10).
- The column Nodes of the list of the MachinePools shows the number of the
  references of `status.nodeRefs`, a number alone and never a fraction: 0 for
  a pool with a status and no reference, and N/A, with "not written yet", for
  a pool with no status; its tooltip names the first five Nodes and how many
  more there are (SPEC-0010, P4). Its Version column shows the version wanted
  alone while `status.versions` holds no other, and "wanted <a>, reported
  <b>" when it does, the versions reported joined by commas in the order of
  the status, never sorted again, with no mark of `UpToDate` (SPEC-0010, P5).
  Its Activity column never reads Idle: it reads Unknown, alone or after the
  activities that the model gives, with "A MachinePool writes neither
  RollingOut nor Remediating, so whether it rolls out or remediates cannot be
  read." in its tooltip, and Deleting alone for a pool that is deleting
  (SPEC-0010, "The list"; SPEC-0003, "Activity").
- Who sets the replicas of a MachinePool is said after the desired, in the
  tooltip of its Replicas cell and in the row Desired of its details, where
  "set by the topology of its Cluster" is a button that opens that Cluster:
  "set outside Cluster API", when the pool
  carries the annotation `cluster.x-k8s.io/replicas-managed-by` with any value
  other than `false`, followed, after a colon, by the value as written when it
  is not empty; "set by the topology of its Cluster", "not set by the
  topology" or "no entry of the topology found", for a pool that a topology
  owns, in the words that SPEC-0009, P8 gives every kind with replicas, "Not
  read." with why when the view did not read the Cluster, and the spinner of
  the host in that place while the Clusters still load; the two answers joined
  by a comma, that
  of the topology first, when both hold, as "set by the topology of its
  Cluster, set outside Cluster API", "Not read." leaving its full stop before
  the comma; and nothing otherwise. The bounds that
  the annotations of the pool give to an autoscaler follow, as "Autoscaler
  bounds: <min> to <max>", each value as written and N/A for the one that is
  missing; the view does not read whether an autoscaler runs (SPEC-0010, P7).
- For a MachinePool whose infrastructure pool names no kind, the tooltip of
  the Replicas cell, in the list and in the tree, ends with the row "Ready
  Nodes: <n> of <m>", and the section Replicas of its details has it after the
  counters, with the
  label "deprecated": <n> is the deprecated count of its ready replicas,
  `status.deprecated.v1beta1.readyReplicas`, read as 0 when the block leaves
  it out, and <m> its `status.replicas`; each number reads N/A on its own,
  with "not written yet" in the tooltip, <n> with no deprecated block and <m>
  with no `status.replicas`.
  The row says what the controller last counted, and never that the Nodes are
  ready now; no other pool shows it (SPEC-0010, P16).
- The search of the list of the MachinePools matches, beside the fields of
  the host and the words that its columns show, the names of the Nodes of
  `status.nodeRefs`, the provider IDs of `spec.providerIDList`, the words of
  who sets the replicas and the row of the ready Nodes, so that "Scaling up"
  or "Ready Nodes: 0" leaves the pools that read so; "Unknown" leaves the
  pools of unknown health alone, since the Unknown that the Activity column
  shows for every pool that is not deleting is no word of the search
  (SPEC-0010, P13, "Notes and deviations").
- The column Up to date of the list of the MachineDeployments shows the
  up-to-date Machines of the desired, as `1/3`, beside the available of the
  desired of its column Replicas, with N/A in the place of a counter that is
  not written and "not written yet" in the tooltip. Its tooltip says why
  Machines are not up to date in what the status model returns, and never in
  the message of `RollingOut` read from the object, which opens with the words
  that a rollout runs also under `OnDelete` and with the rollouts paused:
  under the activity Rolling out, the whole message that it carries, and,
  after the words "Current MachineSet", the message of the Scaling up of the
  current MachineSet while the model gives it that activity, since the checks
  that hold a rollout are written there alone; under Rollout paused, the lines
  of its message after the first; with neither, the note of the model that the
  Machines differ from the spec; and nothing more when the model returns none
  of the three (SPEC-0009, P2; SPEC-0003, P4).
- The counters of a MachineDeployment count Machines, by its kind, and its
  Version column is that of a MachinePool, the version wanted alone while
  `status.versions` holds no other, and "wanted <a>, reported <b>" when it
  does (SPEC-0009, P3; SPEC-0010, P5). With no version reported, the tooltip of
  the Version of either kind, and that of the row Reported of the details of
  either, says why, by the current count: "not written yet"
  while that count is not written; at 0, "no Machine reports a version", or "no
  replica reports a version", in the word of what the counters count, and "no
  version is reported" while that word is pending; past 0, "status.versions is
  not written", as on a Cluster API before v1.14, whose status has no such field
  (SPEC-0009, "Notes and deviations"). The Version of a Cluster, and that of the
  nodes Workers and Control plane of the tree, say why by the same rule: at 0,
  and where the Cluster counts none, "no Machine reports a version", or "no
  replica reports a version"; while that count is not written, and past 0, "not
  written yet"; where the Cluster counts none, each of its counters is N/A, with
  "the Cluster counts none" (SPEC-0004, "Notes and deviations"). Who sets its
  replicas is said after the desired, in the tooltip of its Replicas cell, by
  the topology of its Cluster alone, in the words that a MachinePool has for it,
  "Not read." and the spinner of the host among them, and nothing is said of one
  that no topology owns; the bounds that its annotations give to an autoscaler
  follow, as those of a pool do (SPEC-0009, P8).
- The search of the list of the MachineDeployments matches, beside the fields
  of the host, the Cluster, the version wanted and those reported, the words
  that its columns of state show, and "paused by spec.paused" while
  `spec.paused` is true, which no column shows and no mark says: the model
  reads Rollout paused only while the Machines differ from the spec, and the
  next change of such a MachineDeployment does not roll out (SPEC-0009, P6).
- The column MachineDeployment of the list of the MachineSets shows the name of
  the MachineDeployment that controls the MachineSet, from its owner references,
  a link to its details when the view read it, and text with why in the tooltip
  when it did not. It reads Stand-alone when no MachineDeployment controls it,
  as the tooltip says, with why: its Cluster owns it, it has no owner yet, or an
  object of another kind controls it, which the tooltip names, with its API
  group when that is not the one of Cluster API, and no reason for an owner that
  is none of these; and, when it carries the label of a MachineDeployment all
  the same, that this one has not adopted it. The column
  Revision shows the annotation of the revision as the project wrote it, N/A for
  a missing or an empty one, then Current when it equals that of its
  MachineDeployment, two missing ones being equal, and Old when it does not, the
  test by which the controller tells the current MachineSet; with the
  MachineDeployment not read, and on a Stand-alone one, it shows no word after
  it. Stand-alone, Current and Old are words in the color of the text, never
  marks: they are no health and no activity, and take no tone (SPEC-0009, P4,
  "The theme").
- The counters of a MachineSet count Machines, by its kind, and its Version
  column is that of a MachineDeployment (SPEC-0009, P3). The tooltip of its
  Replicas cell says "set by its MachineDeployment" after the desired, with no
  bounds of an autoscaler, since those that it carries are a copy of those of
  that MachineDeployment; on a Stand-alone one it says nothing of who sets the
  replicas, and shows the bounds of its own annotations (SPEC-0009, P8).
- The search of the list of the MachineSets matches, beside the fields of the
  host, the Cluster, the MachineDeployment or Stand-alone, Current or Old where
  the row shows it, the version wanted and those reported, and the words that
  its columns of state show (SPEC-0009, P6).
- The counters of a MachineDeployment show in the section Replicas of its
  details in the same order as those of a MachinePool, each with what the
  project counts in it in its tooltip: the Machines asked, the Machines that its
  MachineSets control, those that are deleting among them, and its Machines
  whose `Ready`, `Available` and `UpToDate` is `True`. The row Desired says who
  sets the number, and "set by the topology of its Cluster" is there a button
  that opens that Cluster (SPEC-0009, P8).
- The counters of a MachineSet show in the section Replicas of its details the
  same way, with the Machines that it is asked, and those that it controls,
  those that are deleting among them. The row Desired of one that a
  MachineDeployment controls says "set by its MachineDeployment", there a button
  that opens that MachineDeployment when the view read it, and text with why in
  its tooltip when it did not, with no bounds of an autoscaler; that of a
  Stand-alone one shows the bounds of its own annotations (SPEC-0009, P8).
- In the Status section of a MachineDeployment, in that of a MachineSet and in
  that of a KubeadmControlPlane, and of no other kind, an activity that is
  rolling out, scaling up, scaling down or remediating has the message of its
  condition nested under it; that of the Scaling up of a MachineSet carries the
  preflight checks that hold it. Paused has the message of `Paused`, with, for a
  MachineDeployment, "Nothing of this MachineDeployment is reconciled
  meanwhile.", and the same for a MachineSet, with its own kind, and Rollout
  paused, which a MachineDeployment alone can read, the lines of the message of
  `RollingOut` after the first, with "Paused by spec.paused of this
  MachineDeployment. The rollouts stop, and the object still scales.", whose
  second sentence is not said while it reads Paused too (SPEC-0019)
  (SPEC-0009, "The details", 2, "Notes and deviations"; SPEC-0011, "The details
  of a KubeadmControlPlane", 2).
- The section Rollout of a MachineDeployment gives its strategy as the project
  writes it: under `RollingUpdate` with "max surge <a>, max unavailable <b>",
  each a number or a percentage as written, and N/A for one that is not written,
  and, after them, "no Machine created past <n> during a rollout", the number
  that the controller wrote on the current MachineSet, left out where there is
  none, whose tooltip says that it is no ceiling of the Machines; under
  `OnDelete` with "A Machine is replaced only once it is deleted.". The view
  resolves no percentage; the confirmation of a restart does ("Actions"). The row
  "Rollout after" is always there, and is the same for a KubeadmControlPlane: "not
  set" with no date, else the instant of `spec.rollout.after`, followed, once it
  has passed, by "passed: 2 of 3 Machines created since", or by "passed" alone
  while the Machines load or could not be read. The count leaves out the Machines
  that are being deleted, and "of 3" is `spec.replicas`, left out when it is not
  set. It counts what was created, which can still be starting, and says of no
  rollout that it is over. While the topology of the Cluster sets another date
  than the object has, a line more says "The topology of its Cluster asks for
  <instant>, which this MachineDeployment does not have yet.". The tooltip is "The
  Machines created before this instant are replaced once it has passed.", and
  under `OnDelete` also "Each is replaced only once it is deleted.". The row ends
  with the button "Restart rollout", also while the topology sets the date
  ("Actions"; SPEC-0020, P1, P7). The row
  "Rollouts" is always there. It reads "not paused", or "paused by spec.paused"
  while `spec.paused` is true, also with no rollout pending (SPEC-0009, P9), and
  ends with the button "Pause rollouts" or "Resume rollouts" ("Actions";
  SPEC-0019, P7). Under a pause it adds "The rollouts stop, and the object still
  scales.", or, while a number can wait for the resume, which is under `OnDelete`
  alone, "The rollouts stop, and with Machines of an older template the object
  may not scale until the resume.". It says neither while it is paused as a whole
  too, when it does not scale. When it has read its MachineSets and none is the
  current one, it adds "No unhealthy Machine is replaced until the resume.".
- The table of the MachineSets of a MachineDeployment, in its section Rollout,
  gives each its revision with Current or Old, in the words of the column
  Revision of the list of the MachineSets, above, and in its tooltip at which
  revision the MachineDeployment is, that it carries none, or that neither does,
  the highest revision first. Under it, "Current MachineSet" stands over the
  message of the Scaling up of the current one while the model gives it that
  activity, and "No MachineSet is the current one" stands there when no row
  reads Current. A MachineDeployment that controls none says "No MachineSets
  yet" (SPEC-0009, P4, P9).
- The Machines of a MachineDeployment, in its details, are those that its
  MachineSets control, by their owner references: how many, by their health,
  worst first, in the words that a MachinePool has for its own, and "0 Machines"
  for none; each row of the table of its MachineSets counts its own the same
  way, and so do the details of a MachineSet, for the Machines that it controls.
  On the pages and in the panels each count is a button to the page of the
  Machines with the filter by its owner, labelled "Open the 3 Machines of
  MachineDeployment <name>", or of the MachineSet of the row or of the details;
  it is text in the tree, and "0 Machines" is text everywhere. MachineSets or
  Machines that the view did not read say "Not read." and why, and the Machines
  of a row of that table then read N/A, with the same words in the tooltip
  (SPEC-0009, P7, P10, "Notes and deviations").
- The section Template of a MachineDeployment adds to the rows of a template
  "Machine names" and "Deletion order", which label fields as written, and says
  once "A change of the version, of the bootstrap, of the infrastructure
  reference or of the failure domain rolls the Machines out. A change of the
  Machine names or of the deletion order reaches the MachineSets alone, and one
  of any other row reaches the Machines in place.". Its Remediation, in the row
  "In flight", reads "No bound", "at most <n> remediations at once", "at most 1
  remediation at once" or, for a percentage, "at most <n>% remediations at once,
  of the desired Machines", with "Only the current MachineSet remediates.", or,
  where it has MachineSets and none is the current one, "No MachineSet is the
  current one, and so none remediates.", which ends with "until the rollouts
  resume" while `spec.paused` is true; neither is said while its MachineSets are
  not known (SPEC-0009, "The details", 7, 8, "Notes and deviations").
- The section Template of a MachineSet has the same rows, "Machine names" and
  "Deletion order" among them. Under them, one that a MachineDeployment controls
  says "Its MachineDeployment <name> writes this template.", the name a link to
  its details when the view read it, and text with why when it did not. Any
  other, one that an object of another kind controls among them, says "A change
  of the labels, of the annotations, of Min ready, of the readiness gates, of
  the limits of the deletion or of the taints reaches its Machines in place. A
  change of the deletion order holds from its next scale down, and one of any
  other row for the Machines that it creates after it." (SPEC-0009, "The
  details", 7, "Notes and deviations").
- The section Remediation of a MachineSet follows its label
  `cluster.x-k8s.io/deployment-name`, as its controller does, and not its owner.
  With a MachineDeployment of that name in its namespace, the current MachineSet
  has in the row "In flight" the bound of that MachineDeployment, in the words
  above, a percentage with "of the desired Machines of its MachineDeployment",
  and under it "It is the current MachineSet of the MachineDeployment <name>,
  and so it remediates."; an old one has no such row, and says "It is not the
  current MachineSet of the MachineDeployment <name>, and so it remediates
  none.". With none of that name, it reads "No bound" and says "Its label
  cluster.x-k8s.io/deployment-name names the MachineDeployment <name>, which is
  not in its namespace: it remediates with no bound."; with no label, "No bound"
  and "It is stand-alone: it remediates with no bound."; with an empty label, it
  has no row "In flight" and says "Its label cluster.x-k8s.io/deployment-name
  names no MachineDeployment: its controller stops there, and remediates none.".
  While the MachineDeployments load it shows the spinner of the host, and where
  they were not read "Not read." and why, and neither is said (SPEC-0009, "The
  details", "Notes and deviations").
- The column Clusters of the list of the ClusterClasses shows how many of the
  Clusters that the page read use the class, a button labelled "Open the <n>
  Clusters of the ClusterClass <name>", or "Open the 1 Cluster of the
  ClusterClass <name>", which opens the page of the Clusters with the filter by
  that class. Its tooltip gives, a line each, the count by health, worst first,
  in words with no tone, as "1 Degraded, 2 Healthy (1 stale)"; the names of the
  first three Clusters, by name, then "and <n> more", one of another namespace
  than the class with its namespace; where they were counted, "counted in every
  namespace" only where the filter selects every namespace and the read covered
  the whole cluster, and otherwise, also past the budget of the watches of the
  page (SPEC-0004, P19), the namespaces of the filter that were read, the first
  three by name, as "counted in the namespaces <a>, <b>, <c> and <n> more", or
  "counted in the namespace <a> alone"; and, since the status model notes it,
  "Their health leaves out their MachinePools, which this page does not read."
  None is 0, as text, with "No Cluster of the namespaces read uses this class".
  A count that could not be made is "Not counted", with why and the permission,
  never 0; one made while a namespace is held back is "at least <n>", in a
  button labelled "Open the Clusters of the ClusterClass <name>, at least <n>",
  and "Not counted" where it found none; and the spinner of the host stands in
  its place while the Clusters load (SPEC-0012, P4, "Notes and deviations").
- The columns Infrastructure and Control plane of that list show the kind of the
  template that the class names, with its name and its version in the tooltip,
  or "inline" for a template that the class holds itself, and, for the control
  plane, the template of its Machines when the class names one. Its column
  Workers counts the classes of workers by kind, as "2 MachineDeployment
  classes, 1 MachinePool class", a kind with none left out, with their names in
  the tooltip, and shows 0 for a class that defines none. Its Status shows the
  first line of the message of `VariablesReady`, or, with none, that of the
  first issue of the health that has one, or, with none, the reason of
  `VariablesReady` (SPEC-0012, "The list", P6).
- The search of the list of the ClusterClasses matches, beside the fields of the
  host and the words of its columns of state, the kinds and the names of the
  templates that a class names, the names of its classes of workers and the
  names of the Clusters that use it, which stands for a filter by Cluster. It
  reads no variable and no patch: a name of one matches only where the Status
  shows a message that holds it (SPEC-0012, P5). The search of the
  page of the Clusters matches the reason of `TopologyReconciled` of each
  Cluster too, as `ReconcileFailed`, which no column shows and which the list of
  the overview does not match (SPEC-0012, P4).
- A count of a kind is the number and the noun, in the plural but at one, as "3
  Clusters", "2 MachineDeployments of 2 Clusters" and "2 MachineDeployment
  classes, 1 MachinePool class" (SPEC-0012, "Words").
- The section Clusters of the details of a ClusterClass says "Use it", the count
  by health of the Clusters cell, worst first, as "3 Clusters: 1 Degraded, 2
  Healthy", whose count is the button of that cell; at 0, the words of that cell
  with no button; and, in a line of its own, where they were counted, the first
  three namespaces by name and every one in the tooltip. "Versions asked" gives
  each version that those Clusters ask for with how many ask for it, the highest
  first, one that does not parse after them, and "names no version" last.
  "Topology" counts them by `TopologyReconciled`: "2 reconciled; 1 not:
  ReconcileFailed 1 (<name>)", the reasons as written, each in the tone of its
  weight, those that weigh as an issue first and with the names of their first
  three Clusters, buttons that open their details, then "and <n> more"; and
  Unknown for a Cluster that has not written it, or whose reason the release
  does not define. Clusters that were not read are "Not read.", with why. In the
  tree the section counts the Cluster of the tree alone, says "counted in this
  tree alone" and that the page "Cluster Classes" counts the others, and holds
  no button (SPEC-0012, "The details of a ClusterClass", 3, P7).
- The Kubernetes versions of a class are "Allowed", in the order of its list,
  and "Upgrade plan from", the extension that plans an upgrade. A class with no
  list says who checks the step of an upgrade: "The class lists no version and
  names no extension for its upgrade plan, so the webhook of the Cluster checks
  the ceiling of the step of an upgrade.", or "The class lists no version and
  names an extension for its upgrade plan, so the extension plans the steps and
  the webhook of the Cluster checks no ceiling." (SPEC-0012, "The details of a
  ClusterClass", 4).
- "Upgrade plan from" holds the handler as the class writes it. When the text is
  two DNS labels joined by one dot, it is a button that opens the details of the
  ExtensionConfig that the second names, on the page, in the panel and in the
  tree; else it is text (SPEC-0015, P13, "Notes and deviations").
- The parts of a class label their references "Template", "Machines" and
  "Bootstrap"; "Name template" shows the template of a name as written, with
  whose name it is in the tooltip; "Health check" holds the rows of the health
  check that the part sets, its trigger and its conditions in the forms of the
  details of a MachineHealthCheck, below; a percentage has no count beside it,
  as "at most 40% not healthy", since a class has no targets, and a trigger that
  is unset has no row (SPEC-0013, P7). The rows of the template of a part are
  those of a kind with replicas (SPEC-0010, P2), each left out while its field
  is unset, since for a class an unset field decides nothing: the topology of a
  Cluster, and then the webhook of the object, set what holds (SPEC-0012, P10).
  "Used by" says how many MachineDeployments or MachinePools of the topologies
  name a class of workers, as "3 MachineDeployments of 2 Clusters", or "no
  Cluster read"; while a namespace of the Clusters is held back it begins with
  "at least", and is "Not read." in the place of "no Cluster read". The
  availability gates of a class say "A Cluster with a list of its own does not
  take these." (SPEC-0012, "The details of a ClusterClass", 5 to 8).
- The Variables of a class are a table: Name; Required, Yes or No; Type, one of
  `object`, `array`, `string`, `integer`, `number` and `boolean`; Defined by,
  `inline` or "patch <name>" for each definition; and Conflict, "Conflict" or
  No. The names of the spec come first, in its order, then those that the status
  alone holds, under "Discovered" while `VariablesReady` is `True` and the
  status is not older than the spec, and under "In the status alone" otherwise,
  with a line that says what the view knows and no cause. Of such a name, a
  Required or a Type that differs between its definitions shows each value once,
  as "Yes (inline), No (patch <name>)". What is missing is N/A, with "not
  written", "the schema names no type" or "no entry in the status". After the
  table stands "Their descriptions, their defaults and what a Cluster sets them
  to are not read." (SPEC-0012, P1, P16).
- The Patches of a class are a table, in the order in which they apply, which a
  line says: Name; Form, "inline" or "external"; Enabled, "always", or
  "conditional" for a patch with a condition, whose text never shows; and
  Applies to, a line for each definition of an inline patch, its kind, its
  `apiVersion` and the parts that it matches, "control plane", "infrastructure
  cluster", "MachineDeployment classes <names>" and "MachinePool classes
  <names>", the first five, then "and <n> more", with every line in the tooltip.
  A name with `*` says in the tooltip what it matches. An external patch reads
  N/A there, with "an external patch has no selector: its extension decides what
  it changes". After the table stands "What a patch writes, its description and
  the text of its condition are not read." (SPEC-0012, P1, P16).
- In a narrow drawer the two tables keep whole the words of Required, Type,
  Conflict, Form and Enabled, those of definitions that differ on more than one
  line. What gives way is, in the Variables, the text of Defined by, then the
  name, each cut and whole in its tooltip; in the Patches, the `apiVersion` of
  each line of Applies to, which is in the tooltip alone while the box of the
  table is narrower than 64em, as it is when the details open, then those lines,
  then the name of the patch, cut the same way. A line of Applies to is never
  cut, so that the names of the classes can be read: it wraps, its lines after
  the first set in, which tells one definition from the next. As the details
  open, at 725 px, neither table scrolls. Under the width at which the last of
  these steps is taken, 413 px for the Variables and 574 px for the Patches, a
  table scrolls sideways inside its own box, alone, which Tab reaches and the
  arrow keys scroll (SPEC-0012, P16, "Notes and deviations").
- The section Place of the details of a kind with replicas says in its row
  "Topology" whether a topology owns the object: "<name>, managed by the
  topology of its Cluster", with the name that its label holds, N/A and why
  where it carries none, or "Not managed by a topology" (SPEC-0010, P1;
  SPEC-0009, P7). That of a MachineDeployment and that of a MachineSet have the
  row "Selector" too, `status.selector` as written, left out while unset
  (SPEC-0009, "The details", 3). That of a MachineSet has the row
  "MachineDeployment" after its Cluster and the row "Revision" last, each with
  the words and the tooltip of its column in the list of the MachineSets, above;
  in the tree, where the place of the node names the node over it, the row
  "MachineDeployment" is not there (SPEC-0009, P4, P7, "Notes and deviations").
- The Nodes of a MachinePool, in its details, are the number of the references
  of `status.nodeRefs` and their names, in the order of the status, each the
  button that opens that Node in its workload cluster ("To another cluster",
  under "Navigation"; SPEC-0023), or text where it is no DNS name, with a button
  "copy", labelled "Copy the name of the Node <name>", or N/A for a reference
  that holds no name; the first 20 show, and a button "Show <n> more" adds the
  next, up to 500 at a press.
  With no reference the section says why, by the first of these that holds: "No
  Node references: none was written before the deletion started.", "No Node
  references: this MachinePool is asked 0 replicas.", "No Node references yet.
  This MachinePool lists no provider ID.", "No Node references yet. None of its
  <n> provider IDs has a Node reference.". The section Provider IDs shows the
  two numbers side by side, as "3 provider IDs, 2 Node references", with nothing
  said of their difference, and the list behind a button "Show the provider
  IDs", which says whether it is open, each with a button "copy", labelled
  "Copy the provider ID <id>", and shown as the names are (SPEC-0010, P8).
- The Machines of a MachinePool, in its details, are those that it controls, by
  their owner references: how many, by their health, worst first, as "3
  Machines: 1 Unhealthy, 2 Healthy", a button to the page of the Machines with
  the filter by the pool, labelled "Open the 3 Machines of MachinePool <name>",
  and text in the tree; with "kept by its provider as <Kind>" under it, where
  the infrastructure pool names the kind. With none, the sentence follows that
  field as the counters do: "None: its provider keeps no Machines for this
  pool."; "None yet: its provider keeps Machines for this pool, as <Kind>.";
  and "None found. Whether its provider keeps Machines is not known.", with
  why, each with what follows from it in its tooltip but the last; and the
  spinner of the host while the read is pending. A pool that is deleting has no
  such tooltip, and says "None: this MachinePool is deleting." in the place of
  the last two; one that is asked 0 replicas says "None: this MachinePool is
  asked 0 replicas.", with no tooltip, in that of "None yet". Machines that the
  view did not read say "Not read." and why (SPEC-0010, P9, "Notes and
  deviations").
- The bootstrap config and the infrastructure pool of a MachinePool show in its
  details in the words of the two objects of a Machine (below), and, where the
  view read the object, with its health as a mark and its issues, each a
  condition with its status, its reason and its message nested: they are of
  that object, and the view tells no health of the pool from them. The
  "Provisioned" of a pool says in the tooltip of No "The flag may follow the
  readiness of the infrastructure pool: No can also mean that it is not ready
  now."; a pool whose bootstrap data the user gave says "No bootstrap config:
  its bootstrap data are in the Secret <name>, which the view does not read.".
  The conditions `BootstrapReady`, `InfrastructureReady` and `ReplicasReady` of
  the deprecated status of a pool show in its section Status while they are
  `False`, after the notes, with the label "deprecated" and no weight, which no
  rule of the model gives them (SPEC-0010, P11, P15, "Notes and deviations").
- The template that a kind with replicas gives its Machines has a row for each
  field that is set, "Failure domain", "Min ready", "Node drain", "Volume
  detach", "Node deletion", "Readiness gates", "Taints", "Labels" and
  "Annotations", its limits as those of the deletion of a Machine (below), and
  its own row in the section, as "Failure domains" of a MachinePool, after them.
  A limit of the Node deletion that is not set has its row too, since what holds
  then differs by kind: "not set: no limit for this MachinePool, whose webhook
  sets 10s when it admits it", and, for a KubeadmControlPlane, for a
  MachineDeployment and for a MachineSet, "not set: a Machine takes 10s when it
  is created". The note of the taints of a Machine follows those of the last
  three alone. The template of a KubeadmControlPlane has no field for a "Failure
  domain" or a "Min ready", so its details never show those rows (SPEC-0011,
  "The details of a KubeadmControlPlane"). A value of a label or of an
  annotation beyond 40 characters is cut with "...", and whole in its tooltip
  (SPEC-0010, P2, "Notes and deviations").
- The list of the control planes says of each, whatever its provider, what the
  contract gives (SPEC-0011, P8). Its column Kind shows the kind of the object
  as written, with its group in the tooltip and, for a control plane that
  reports it, "externally managed: its instances are no Nodes of the workload
  cluster". Its Replicas cell counts in the word of the counters of a control
  plane, above, and reads N/A alone, with "a kind that keeps no replicas", for
  one of another provider that writes neither the desired nor a counter, and
  whose definition gives it no scale; a KubeadmControlPlane keeps them, so each of
  its numbers that is missing is "not written yet", as for one with that scale. Its Version cell shows the version wanted alone, or "wanted <a>,
  reported <b>", by the rule of the list of the MachinePools, with the count of
  each version in its tooltip; the version reported is that of `status.version`
  for one that writes no `status.versions`, with the label "deprecated" in the
  tooltip, and one with no version wanted reads N/A, with "not set". With no
  version reported, the tooltip says why, by the current count, as that of a
  MachineDeployment does, above (SPEC-0011, "Notes and deviations"). Its column
  Initialized reads Yes, No or Unknown, by the rule of a yes or no below, from
  `status.initialization.controlPlaneInitialized`, or from `status.initialized`
  at the contract `v1beta1`.
- The Cluster of a control plane is the Cluster of its namespace that names it
  in `spec.controlPlaneRef`, the first by name when several do, with the names
  of the others in the tooltip of its cell. Where no Cluster that the view read
  names it, the cell shows the value of its label
  `cluster.x-k8s.io/cluster-name` as text, or N/A without that label, and its
  tooltip says so, and that the name is that of the label (SPEC-0011, P2).
- Who sets the replicas of a control plane is said after the desired, in the
  tooltip of its Replicas cell, for one that a topology owns: "set by the
  topology of its Cluster" or "not set by the topology", in the words that
  SPEC-0009, P8 gives every kind with replicas; "no topology found", when its
  Cluster has none; "Not read." with why when the view did not read its
  Cluster; and the spinner of the host in that place while the Clusters still
  load. It says nothing for one that no topology owns, and no bounds of an
  autoscaler. In the details of a control plane the same words stand after the
  number of the row Desired, where "set by the topology of its Cluster" is a
  button that opens that Cluster (SPEC-0011, P8).
- While the topology of a Cluster asks one number of an object and the object
  holds another, or none, the row Desired of its details goes on, after "set by
  the topology of its Cluster" and outside that button, with ", which asks for 5",
  and the tooltip has one line more, "The topology has not given this number to
  the object yet." The lists and their searches say who sets the number and not
  this, and the table Parts shows the number of the topology itself (SPEC-0018,
  P9).
- The search of the list of the control planes matches, beside the fields of
  the host and the words that its columns show, the group of the kind,
  "Initialized: Yes", "Initialized: No" or "Initialized: Unknown", "externally
  managed", the words of who sets the replicas and the types of the issues of
  the health, so that "Rolling out" or `EtcdClusterHealthy` leaves the control
  planes that read so. The Unknown of its Activity column is a word of the
  search, since here it tells rows apart, those whose activities the view cannot
  know (SPEC-0011, P9, "Notes and deviations").
- The details of a KubeadmControlPlane say what the project counts in each
  counter, in its tooltip. Its Paused says "Nothing of this control plane is
  reconciled meanwhile, its scale and its remediation included.", and its
  "Workload cluster unreachable" that "The checks of etcd and of the components
  keep their last value for the grace period of the controller.". Its section
  Place says "managed by the topology of its Cluster" or "Not managed by a
  topology", and "Made from", the kind and the name of the template that its
  annotations name, with the group in the tooltip; the row is hidden without
  those annotations. On the page and in the panel a KubeadmControlPlaneTemplate
  is a button, labelled "Open KubeadmControlPlaneTemplate <name>", and text with
  why while the view does not know its namespace, which is that of the class of
  the Cluster: "The template is in the namespace of the class of its Cluster,
  which this view does not know.", with what the tooltip of that Cluster says
  under it, or "The Cluster of this control plane names no class.". In the tree
  it is text, with "The template is no node of this tree." and, for one that the
  page opens, "It opens from the details of the control plane on the page
  "Control Planes".". A template of any other kind is text in each place
  (SPEC-0011, P13). The version of `status.version` shows in its Versions, with
  the label "deprecated", only while `status.versions` holds none (SPEC-0011,
  P5, "The details of a KubeadmControlPlane"; SPEC-0028, P11).
- After the rows of the template, the section Template of a KubeadmControlPlane
  has "Infrastructure", the template of its infrastructure machines, with the
  message of `ScalingUp` under it while that condition is `False` and has one;
  "Machine names", as written, hidden when unset, with "It names the Machines
  created from now on: a change of it renames none."; and "Kubeadm
  configuration", always "not shown", with "This extension never shows it, since
  it can hold the content of files, passwords and tokens.": a part of the object
  that is left out on purpose is said, not passed over. Its readiness gates,
  when the template sets any, are followed by "The control plane adds its own to
  every Machine: four, and six when it manages etcd.". The section ends with
  what a change does: that of the version, of the infrastructure template or of
  the kubeadm configuration rolls the Machines out, and that of the labels, of
  the annotations or of the three limits of the deletion reaches them in place
  (SPEC-0011, P4, "The details of a KubeadmControlPlane").
- The details of a control plane of another provider show what its contract
  gives, and no field of its own spec (SPEC-0011, P14). Its section Place has,
  after its Cluster and its topology, "Kind", the kind and the group as written,
  as "KamajiControlPlane of controlplane.cluster.x-k8s.io"; "Tenant", for a
  KamajiControlPlane alone ("The tenant of a KamajiControlPlane"); and "In
  Freelens", "<Kind> <name>", the link to the details of the host, where its own
  spec shows. Its section Replicas has the counters of its contract in the word
  of the counters of a control plane, above, with no tooltip, since the contract
  says no more than their labels, but for Available at the contract `v1beta1`,
  which the view computes: "The desired less <n> unavailable.". For one that
  keeps neither the desired nor a counter, and whose definition gives it no scale,
  the section has one row, "Replicas",
  N/A, with "a kind that keeps no replicas". Its section Versions names the
  field of a version that is deprecated after it, as "<version>
  (status.version)", with the label "deprecated". Its section Contract has
  "Initialized", Yes, No or Unknown as in the list; "Endpoint", the host and the
  port of `spec.controlPlaneEndpoint`, hidden when it has none; and "Externally
  managed", shown only when `status.externalManagedControlPlane` is true, "Yes,
  its instances are no Nodes of the workload cluster". Its section Machines is
  there only when the object has `spec.machineTemplate`: "Machines", the count
  and the button of those of a KubeadmControlPlane, below, with no table of the
  members, and "Infrastructure", the template of its infrastructure machines, a
  link, or text with why, and no row for a template of a kind of Cluster API,
  which the view does not read.
- The section Members of a KubeadmControlPlane, after its Replicas, has three
  rows and a table (SPEC-0011, P10). "etcd" and "Components" show the condition
  by which the control plane sums up each, `EtcdClusterHealthy` and
  `ControlPlaneComponentsHealthy`, with its weight as a mark, its reason, the
  mark "older generation" when it was written for an older generation of the
  object, the time since its last transition and its message nested, as the
  section Conditions shows it, and N/A, with "not written yet", for one that it
  does not report. When it has Machines and none carries a readiness gate of
  etcd, the row etcd says "not managed by this control plane", with "Its
  Machines carry no readiness gate of etcd, which a KubeadmControlPlane sets
  only when it manages etcd.", then the condition, when the object still holds
  one, and the table has no column of etcd; when the template of the control
  plane names a gate of etcd itself, the view concludes nothing from the gates,
  and shows both. "Machines" counts those that it controls, by their owner
  references, worst first, as "3 Machines: 1 Unhealthy, 2 Healthy", a button to
  the page of the Machines with the filter by the control plane, labelled "Open
  the 3 Machines of KubeadmControlPlane <name>", and text in the tree; "0
  Machines" is text in every place, and Machines that the view did not read say
  "Not read." and why: neither has a table. While one of them waits for an
  input, the spinner of the host stands in the place of the counts.
- The table of the Members has one row for each Machine, the oldest first and
  then by name: "Machine", whose tooltip gives the whole name and then "Node:
  <name>" or "no Node yet", since the messages of etcd and of the components
  name a member by its Node; "Version", the cell of the list of the Machines;
  "State", the activities of the Machine and then its health, as the cells
  Activity and Condition of that list show them, with no word Idle and the
  tooltips of both, one after the other; and "API server", "Controller manager",
  "Scheduler", "etcd Pod" and "etcd member", the conditions that the control
  plane writes on the Machine, each the mark of its weight with its word and
  then the reason as written, as "Ok Running", or N/A, with "not written yet"
  (SPEC-0011, P10, "Words"). It is in the small font of the host, its marks with
  it, under rows in the font of the drawer, so that its columns fit the drawer
  as it opens. The name of a Machine gives way from its middle: what follows its
  last hyphen, where the Machines of one control plane differ, is never cut, and
  an ellipsis stands for what comes before it; its button and its tooltip say
  the whole name (SPEC-0011, "Notes and deviations").
- The section Rollout of a KubeadmControlPlane has "Strategy", the type as
  written, or N/A with "not set", and "max surge <n>", as written, or N/A in the
  same way, with "With 1 the control plane creates a Machine before it deletes
  one, up to one above the desired. With 0 it deletes one first."; "Rollout
  after", always there, with the words, the count and the button of the same row
  of a MachineDeployment, above (SPEC-0020, P1, P7); "Up to date", "<n> of <m>
  Machines",
  with N/A in the place of a number that is missing, "not written yet" in the
  tooltip for <n> and "not set" for <m>, and "What holds a rollout is in the
  messages of Scaling up and of Scaling down, which the section Status shows
  while the control plane has one of the two."; and "Not up to date", each
  member whose `UpToDate` is `False`, with its mark, Updating or Not up to date,
  and the message of that condition nested. The view adds no sentence of its own
  on what a rollout waits for (SPEC-0011, P12).
- Its section Remediation has "Max retries", as written, or "no bound"; "Retry
  period", a duration, or "none", with "A retry then starts at once."; "Min
  healthy period", a duration, or "1h, the default of the controller", with "A
  Machine that fails after that time starts a new count of the retries.";
  "Last", the Machine that was remediated last, as text unless a member has its
  name, the instant of its remediation, how long ago that was, and "retry <n>"
  or "no retry", with "A retry is the remediation of a Machine that replaced a
  remediated one.", or "none yet"; and "Pending", each member whose
  `OwnerRemediated` is present, with the reason as written, the state that the
  status model gives its remediation, Progressing, Blocked or Unknown, and the
  message nested. A member that is deleting, as every one whose remediation is
  under way, has no such state, since the model gives it its deletion alone, and
  its row shows none; nor has one that passes its health check again, until the
  control plane removes the condition (SPEC-0003, P21). The two rows of members, "Not up to date" and "Pending",
  are hidden when no member has one, and say "Not read." with why when the
  Machines were not read: a row that is missing says that there is none
  (SPEC-0011, P12, "Notes and deviations").
- Its section Certificates has "Threshold", "rolled <n> days before", or "no
  threshold: this control plane rolls nothing for the certificates", and then
  each member, the earliest expiry first and one that reports no valid date
  last, with its expiry in the words and the tone of the details of a Machine,
  below. While the Machines load, or when they were not read, one row "Expiry"
  stands in the place of the members, with the spinner or with why. The section
  gives no instant at which a member will be rolled, since the project writes
  none (SPEC-0011, P12, "Notes and deviations").
- The list of the health checks has, between the Namespace and the columns of
  state, the columns "Cluster", "Targets", "Unhealthy" and "Remediation", and no
  Status, since no condition sums a check up (SPEC-0013, P2). Targets reads
  "<healthy> of <expected> healthy", or "No targets" where the check counts
  none, with "no Machine matches its selector, or each is skipped"; Unhealthy a
  number, 0 included, with the names of ten targets at most in the tooltip, then
  "and <n> more". A value that is missing is N/A: Targets, while one of its two
  counts is, and Remediation with "not written yet", or with the message of a
  condition that is written and says neither, and Unhealthy with "the Machines
  were not read", or with "not written yet" while the check holds neither its
  targets nor their number.
- Remediation is the mark "Allowed" or "Not allowed" of SPEC-0003, P11, in the
  token of the weight of its condition, and after Allowed, where the limit is
  under the number of the targets, "<n> more", 0 included. The tooltip of Not
  allowed says "<n> of <expected> targets are not healthy, above the limit", or
  "1 of <expected> targets is not healthy, above the limit", or either with
  ", below the range", or "Remediation is not allowed" when the counts tell
  neither, and the tooltip of either mark ends with the condition and its
  message. The tooltip of a cell that has such lines begins with the text of the
  cell, whole, since the column can cut it, as in Targets and in Unhealthy.
  A trigger that no pass can read says "The range ends before it begins:
  remediation never starts" or "The limit is not valid: remediation never
  starts", in the tooltip of the N/A, or before the other lines in that of a
  mark left from an earlier pass (SPEC-0013, P2, P5, "Notes and deviations").
- The columns of that list sort by what needs a look: Targets by how many are
  not healthy, the most first, "No targets" right before a count of 0; Unhealthy
  by its number, the highest first; Remediation with Not allowed first, then
  Allowed with a number, the lowest first, Allowed alone, and Not allowed below
  the range, which asks for nothing. In each a missing value comes last in that
  order, before only the rows that show the spinner. The search matches the
  names of the targets of a check, "No targets" and "Not allowed", and not
  "Allowed", which is a part of the other (SPEC-0013, P2).
- The section Place of a MachineHealthCheck says, in its row Topology, "Created
  by the topology of its Cluster, for its control plane <name>" or "for its
  MachineDeployment <name>", the name of the check, and in its row "Set by"
  where its values are changed: "The Cluster, <path>", the path in
  `spec.topology` of the `healthCheck` of the part, which names a
  MachineDeployment as `machineDeployments[name=<name>]` and not by its place in
  the list; else "The ClusterClass <name>"; and, for a Cluster that the view
  does not have, "Not read." or "Not found." with why in the tooltip. A check
  that no topology created reads "Not managed by a topology" and has no row "Set
  by" (SPEC-0013, P6).
- The section Targets of a MachineHealthCheck has the rows "Watched", "Healthy",
  "Unhealthy", "Waiting", "Next", "Skipped", "Not yet in" and "Selector".
  Unhealthy reads N/A, here and in the list, with "the check fails before it
  writes a verdict" in the tooltip, while the trigger is not valid, no target
  has a verdict that fails and not every target is healthy.
  Watched is the number of its targets, as "3 Machines", a button that opens the
  Machines that it watches, or "No targets" with no button. Waiting is a number,
  whose tooltip says "Starting, deleting, or with no verdict yet; before Cluster
  API v1.15, inside a timeout too: the limit counts them as not healthy". Next
  has five lines at most, "<Machine>, not before <duration>: no Node", with
  "<type> <status>" in the place of "no Node" for a condition, and "<Machine>,
  due: no Node" once that time has passed; without the Cluster it is "Not read."
  or "Not found.", with why in the tooltip; under them it says what it does not
  know, the Node conditions, "A Node condition inside its timeout is not shown:
  the Nodes are in the workload cluster, which this view does not read.",
  and the expressions, by their number, "What its 1 expression can turn
  unhealthy is not shown: the extension does not evaluate it." Skipped names
  each Machine with the annotation that skips it, and "Not yet in" each with
  "the check has not counted it yet"; both are left out when empty. A target
  with no Machine of its name is text under Watched, "Not found." or "Not
  read.", and, in the tree, one whose Machine the tree does not hold, "No such
  object is in the tree of the Cluster." While the Machines are not read, the
  row Unhealthy says why, with the permission, and each row after it that rests
  on them "Not read." with the same in its tooltip. A selector that is not valid
  reads "not shown: not a valid selector" (SPEC-0013, P4, P6, "Notes and
  deviations").
- The section "Unhealthy targets" of a MachineHealthCheck has a line for each,
  by name: the Machine, the reason and the message of its
  `HealthCheckSucceeded`, its remediation, "By its owner" or "External" with the
  mark and the start of the activity Remediating, "Marked, and no owner
  remediates it", "Not marked: the Machine is deleting" or "Not marked for
  remediation", the request that the check made for it, the kind and the name as
  text, and "also watched by" with each other check whose targets name it. 20
  lines are drawn, then "and <n> more"; with none, "No target is unhealthy.",
  or, where Unhealthy reads N/A for a trigger that is not valid, "No verdict:
  the check fails before it writes one."; a check with no status has no such
  section. While the Machines are not read, the section says why, with the
  permission (SPEC-0013, P5, P6).
- The section Remediation of a MachineHealthCheck has the mark of its list, and
  the rows "Trigger", "Allowed now", "By" and "Held back". The trigger reads "at
  most <n> not healthy", "at most <p>%, <bound> of <expected>, not healthy",
  "from <a> to <b> not healthy" or "no limit (100%)", then "now <n> of
  <expected> not healthy". Allowed now stands only where the limit is under the
  number of the targets, "<n> more", and at 0 "0 more: one more target that
  stops being healthy stops remediation". By is "The owner of each Machine" or
  "An external controller, by a request made from <Kind> <name>", with the group
  in the tooltip. Held back has one line for each cause, as "The check is
  paused", "Its Cluster is paused" or "The workload cluster cannot be reached:
  no target is judged", and is left out with none (SPEC-0013, P5, P6).
- The section Checks of a MachineHealthCheck gives the "Node startup timeout", a
  duration, "off" at 0 and 10 minutes when unset, and each condition as "<type>
  <status> for more than <duration>", and ends with "A Machine annotated
  cluster.x-k8s.io/remediate-machine, or whose Node was deleted, is unhealthy
  whatever the checks." A selector reads `key=value`, `key in (a, b)`, `key
  notin (a)`, `key` and `!key`, joined by commas, and "all" when empty
  (SPEC-0013, P6, P7).
- The section Place of the details of a Machine has the row "Health checks", on
  its page and in its panel: each check whose targets name the Machine, a
  button, or "None watches this Machine", with "the topology of its Cluster
  turns it off" where it does, or "Not read." with why and the permission. The
  tree has no such row, since the section Place there is that of the node
  (SPEC-0013, P12, "Notes and deviations").
- After it comes the row "Marks", with a line for each mark that is set, in the
  order of the menu "More actions" and with its annotation in the tooltip: "Goes
  first at a scale down"; "To be remediated", with ", and no health check has
  acted on it yet" until one has; "Left out by its health checks". A Machine with
  no mark has no such row. It has no control. In the tree the row ends the
  section Place of the node (SPEC-0021, P7).
- The list of the drain rules has, between the Namespace and the Age, the
  columns "Behavior", "Order", "Machines" and "Pods", and no column of state,
  since the kind has no status (SPEC-0013, P9; SPEC-0003, P16). Behavior reads
  `Drain`, `Skip` or `WaitCompleted`, and N/A with "not set" or "not one of
  Drain, Skip, WaitCompleted"; the mark Deleting stands after it for a rule that
  is deleting. Order is a number, 0 with "not set: 0" where the rule sets none
  and with "fixed by the project" for WaitCompleted, and N/A with "its Pods are
  not waited for" for Skip, or with "not a whole number". Machines reads "All of
  the namespace", "1 Machine" or "<n> Machines", and "Machines" alone while the
  Machines or the Clusters load, or with "the Machines were not read" or "the
  Clusters were not read"; each of these is a button that opens the page of the
  Machines with the filter by the rule. "Selector not valid", which is no
  button, takes their place for a rule that has a selector that Kubernetes
  refuses. Pods reads "All", "1 selector" or "<n> selectors".
- The columns of that list sort by what an operator looks for: Behavior by its
  word; Order by its number, the lowest first; Machines with "Selector not
  valid" first, then "All of the namespace", then the number, the highest first;
  Pods with "All" first, then the number, the highest first; a missing value
  last. The search matches the behavior, "Deleting" and "Selector not valid"
  beside the name and the namespace (SPEC-0013, P9).
- The details of a MachineDrainRule have four sections, "Rule", "Machines",
  "Pods" and "Order among the rules". Under Behavior one line says what it does:
  "The Pods are evicted, in the order below"; "The Pods are left on the Node and
  the drain does not wait for them"; or "The Pods are not evicted, and the drain
  waits until they complete or are gone from the Node; before Cluster API v1.15,
  until completed ones are gone too". Under Order, "Pods of a lower order go
  first, and the drain waits for them", and for WaitCompleted "The Pods of an
  order above 0 wait for these". The mark Deleting stands beside Behavior, since
  there is no section Status. Each entry of the rule is a line, "Machines
  <selector> of Clusters <selector>" and "Pods <selector> in Namespaces
  <selector>", in the form of the selectors above, "all" when absent or empty,
  with "One of these entries is enough" over more than one, and "Every Machine
  of the namespace" or "Every Pod" with none. A selector that is not valid reads
  "not shown: not a valid selector", and the details then begin, before the
  metadata in the drawer, with the notice "A selector of this rule is not valid.
  While it stays, the drain of a Machine of this namespace fails" (SPEC-0013,
  P10, P11).
- The row "Applies to" of the same details reads "<n> Machines of <m> Clusters",
  each in the singular at 1, a button that opens those Machines on their page,
  or "Not read. The Machines of this namespace could not be read.", or the
  Clusters, with the message of the cluster and the permission, or "Selector not
  valid", as the row "Tried before this rule" does too; the row "Clusters" names
  ten of them at most, each a link, then "and <n> more". The section Pods ends
  with "The Pods are in the workload clusters, which this view does not read."
  The last section says what is decided before any rule, that the first rule by
  name that matches a Pod decides, and that a Machine annotated
  `machine.cluster.x-k8s.io/exclude-node-draining` is not drained; its row
  "Tried before this rule" names the rules of a lower name that apply to a
  Machine of this one, each a button that opens its details, or "None: this rule
  is tried first", or "None: this rule applies to no Machine" (SPEC-0013, P10,
  "Notes and deviations").
- The section Place of the details of a Machine has the row "Drain rules" after
  the row Health checks, on its page and in its panel, and not in the tree: each
  rule that applies to the Machine, by name, a button that opens its details, or
  "None: every Pod that its drain evicts has the order 0". A Machine that
  carries the annotation above says "This Machine is not drained", with the
  annotation, in their place. While a rule of the namespace has a selector that
  is not valid, the row begins with "The drain of this Machine fails: a selector
  is not valid in" and the names of those rules, before the rules that apply,
  and with nothing after them when none does. When the rules were not read, or
  the Clusters, whose labels a rule asks, it says why, with the message of the
  cluster and the permission (SPEC-0013, P12, "Notes and deviations").
- The list of the IP addresses says, for a value that a claim does not have,
  which one is missing (SPEC-0015, P2): N/A with "This claim names no Cluster",
  with "No controller owner" and with "No address yet", or "IPAddress <name> not
  found" when the claim names one that is not there. The Machine of a claim is
  the one whose infrastructure machine is the controller owner of the claim;
  with none, the cell shows the kind and the name of the owner as text, with "No
  Machine names the owner of this claim" (SPEC-0015, P5). A value that rests on
  a kind that could not be read never says that it is not there: the address of
  a claim then reads N/A, and its Cluster, its owner and its pool stay as text.
  The address and the owner say "Not read." with the permission, the pool says
  "Not read." with why and the message of the cluster, and the Cluster says what
  the list of the Machines says of it.
- The Status of a claim in that list is the first of these that holds, the
  first, the third and the fourth only while the claim waits for an address:
  "Cluster <name> not found: the provider does not serve this claim"; the
  headline of its `Ready`, or the reason when it has no message; "Pool <name>
  not found"; "Pool <name> not ready: " with the headline of the `Ready` of the
  pool, or its reason. Else N/A, with "No Ready condition on this claim". A
  paused Cluster and a controller that is not available show in Activity and in
  Condition, never here (SPEC-0015, P2).
- The details of a claim, on its page and in the tree, whose pool has a
  definition that names no provider say so among the notes of the Status
  section: "The definition of its pool names no
  provider, so whether the controller of that provider is available is not
  known." (SPEC-0015, "Notes and deviations").
- The Status section of a claim, on its page and in the panel, says "Waiting for
  an address" on its activity Provisioning, with how long it has waited and,
  nested under it, the line that the list has for its Status, above: that of the
  Cluster or of the pool, and never that of its own `Ready`, which the section
  shows below. An IPAddress has a Status section there only while it is
  deleting, since it has no health (SPEC-0015, P6, P7, "Notes and deviations").
  The health of a claim that writes no `Ready` rests there on "IPAddress
  <name>", or on "No address yet", or on "The claim names no IPAddress" when the
  claim controls one that it does not name, or when the IPAddresses are not
  read. A claim whose Cluster is not there has no note that this Cluster was not
  read (SPEC-0015, "Notes and deviations").
- The section Place of a claim has its Cluster and its Machine, each N/A or why
  there is none, with the words of the list, above, and its owner, in a row of
  its own, left out for a claim that nothing controls. The owner is a link to
  the details of the host when it is of a kind of a provider whose definition
  was read, with "The link rests on the definition of its kind: this view does
  not read the owner." in its tooltip; else it is text, with "Its definition
  could not be read, so there is no link to it.", or, for a kind of Cluster API,
  "It is of a kind of Cluster API, whose details this link does not open.", or,
  for one of the core group, "It is of a core kind of Kubernetes, to which this
  view gives no link.". That of an address has the claim that it names, or
  "Claim <name> not found" when the claims of its namespace were read and hold
  none of that name; through the claim, its Cluster and its Machine; its pool,
  with the rows "Pool health" and "Pool Ready" where the pool was read; and,
  when the claim names another one, the row "Pool of the claim". An address
  whose claim is there and holds another one, or does not own it, says "It is
  the address of no claim: " with the words of the notice, below (SPEC-0015, P5,
  P7, P9, "Notes and deviations").
- The section Pool of a claim shows the kind, the name and the group of its
  pool, the health of the pool and its `Ready` with the message nested, or, in
  their place, "Not read." with why, "Pool <name> not found" or why its
  reference names no pool. In the tree, where an IPAddress has that section too,
  it shows no health, and the tooltip of the link says "The link rests on the
  definition of its kind: the tree does not read the pool." (SPEC-0015, P7,
  "Notes and deviations").
- The section Address shows the IPAddress with its prefix, and a button beside
  it, "copy", labelled "Copy the address"; for a claim, the name of the
  IPAddress, a button that opens it, or "No address yet", or "IPAddress <name>
  not found"; and the gateway, left out for a claim whose address has none. In
  the details of an address, the gateway then reads N/A, with "not set", and the
  row "Family" says IPv6 when the address holds a colon, else IPv4 (SPEC-0015,
  P7).
- The notice over that list counts the addresses that no row shows, "<n>
  addresses with no claim", or "1 address with no claim", and says of each,
  after the address with its prefix, "claim <name> not found", "claim <name> has
  another address", "claim <name> names IPAddress <other>, not found", when the
  one that the claim names is not there, or "claim <name> does not own it". Each
  address is a button, labelled with its text, then ", open the details of
  IPAddress <name>". It shows five, then a
  button, "Show all <n>", which says whether it is open. It follows the search
  and the filter by Cluster of the list, and says nothing of a namespace whose
  claims or whose addresses were not read (SPEC-0015, P9).
- The list of the runtime extensions has the columns Endpoint, Handlers and
  Namespaces before those of state (SPEC-0015, P10). The Endpoint is "Service
  <namespace>/<name>:<port>" or "URL <host>:<port>", with 443 when no port is
  set, but for a URL whose scheme is not `https`, which shows its host alone;
  "URL not readable"; or N/A, with "Neither a service nor a URL is set".
  The Handlers are their number, with the hooks in the tooltip, one per line; 0
  has "No handler discovered yet", or "It answers no hook" when `Discovered` is
  `True`. The Namespaces are "All" for an empty selector; "<n> selected", with
  the selector in the tooltip, or "Selected" when the host holds no label of the
  namespaces; "Not set", with "Matches no namespace"; or "Selector not valid".
  The Status is "Discovered" when the condition is `True`, else the headline of
  its message, else N/A with "Not written yet". The list sorts "All" before the
  counts of the namespaces, and last what has no count (SPEC-0015, P10).
- The Status section of an ExtensionConfig says, while `Discovered` is `False`,
  "When the controllers start again, they try the discovery for 60 seconds and
  then stop: no Cluster is reconciled until it works" (SPEC-0015, P11, 2).
- The section Endpoint has the rows "Service", or "URL host", and "Port", as
  text and no link, then "Path", which reads "set" or "none", and "CA bundle",
  which reads "set", "not set" or "not readable". Under the bundle stands
  "Injected from the Secret <namespace>/<name>" when the annotation names one,
  or "To be injected from the Secret <namespace>/<name>" while no bundle is set,
  as text too (SPEC-0015, P11, 3, "Notes and deviations").
- The section Handlers has a row for each handler, by its hook, then its name:
  the name as a class takes it, with a button that copies it, labelled "Copy the
  name of the handler <name>", the hook with its version in the tooltip, the
  timeout, as "10 s", and the failure policy. A timeout that is not set reads
  "10 s (default)", and a policy "Fail (default)". Over handlers that
  `Discovered` does not confirm, since it is `False` or is not there, stands
  "From the last discovery that worked" (SPEC-0015, P11, 4).
- The section Namespaces of an extension says "All namespaces", "Not set" or
  "Selector not valid", or the selector and the namespaces that it matches, each
  the namespace badge, with their number, or "The host holds no labels of the
  namespaces: the view cannot tell which match". The section Settings has the
  number of the settings and their keys, and is left out for an extension with
  none (SPEC-0015, P11, 5, 6).
- "Used by" has a line for each thing that calls the hooks of an extension
  (SPEC-0015, P11, 7). For the upgrade plan, the ClusterClasses read that name a
  handler of it, each a button that opens the details of the class; the line is
  left out for an extension that does not answer that hook, unless a class names
  it all the same or the classes were not all read. One that names a handler
  which ends in a dot and the name of the extension, and which the extension
  does not have, is there too, whatever the hooks, with "Not discovered", a word
  of fact and no health. With no class, "No ClusterClass of the selected
  namespaces names a handler of this extension for its upgrade plan"; with the
  classes not read, "Not read." with the permission. For the hooks of an
  external patch, "Called for the ClusterClasses whose patches name it, which
  this view does not read"; for those of the life of a Cluster, "Called for
  every Cluster with a managed topology of the namespaces above"; and for those
  of an update in place, "Called for the MachineSets of the namespaces above, to
  update them in place", or the Machines. A hook that the release does not have
  has no line.
- The column Clusters of the list of the ClusterResourceSets shows
  `<complete> of <reached>`: of the Clusters that a set reaches now, those that
  its selector selects and that are not deleting, how many have every resource
  of the set applied. Its tooltip names the others after "Not every resource
  applied:", the first three and how many more, then "It no longer reaches <n>
  Clusters", those that a binding still names. A set that reaches none shows
  "0", with "It reaches no Cluster". The spinner of the host stands there while
  the Clusters or the bindings load, never "0", and N/A when either could not be
  read, with why for each, "Not read." and the permission when the cluster
  refused it. The column sorts by the number of Clusters that are not complete,
  the highest first (SPEC-0014, "The list of the ClusterResourceSets", P5).
- The column Resources of that list shows how many resources the set names, with
  the first three as `<Kind> <name>` in its tooltip, N/A for the one of the two
  that an entry does not have, "0" with "It names no resource"; and Strategy the
  word of the project, `ApplyOnce` or `Reconcile`, else N/A, with "not set", or
  with "another value" for a word outside the two, which is not repeated.
- The Status of a ClusterResourceSet in that list is the first of these that
  holds: "It reaches no Cluster", when both the Clusters and the bindings were
  read; its last failure; the words of the first issue of its health, as an
  overview says them; the headline of `ResourcesApplied`. Else N/A, with "This
  ClusterResourceSet applied to no Cluster." when the model says so, or with
  "not written yet", or with the status alone of a `ResourcesApplied` that has
  neither a message nor a reason. The last failure is worded by the reason of
  the deprecated `ResourcesApplied`, whose message, the text of an error, no
  view shows: "The Clusters that it selects could not be listed", "A resource
  could not be read", "A Secret is not of the type
  addons.cluster.x-k8s.io/resource-set", "A workload cluster could not be
  reached" and "A resource could not be applied to a workload cluster"
  (SPEC-0014, P6).
- The Status section of a ClusterResourceSet counts the resources of its issues
  in one line, "3 resources missing or not applied in 2 Clusters", in the place
  of a line for each, since the table of the Clusters has them; an issue of
  another form keeps its line. Its row "Last failure" has the words above,
  "reported <age>", and "The controller logs hold the error.": it says last, and
  not the cause, since a later problem can leave an older failure in place
  (SPEC-0014, P6).
- The section Selection of a ClusterResourceSet has two rows. Selector is the
  selector in the form of that of a MachineHealthCheck, "Selector not valid", or
  "None: it selects no Cluster" for an empty one. Strategy is the word of the
  project, then what it means for a Cluster already served: for `ApplyOnce`, "a
  resource already applied is not applied again when it changes", and for
  `Reconcile`, "a resource is applied again when its content changes". The
  tooltip says that neither the strategy nor the selector of a set can be
  changed, and, for `ApplyOnce`, that an object that was already in the Cluster
  counts as applied. A word outside the two is N/A, as in the list (SPEC-0014,
  P7).
- The section Clusters of a ClusterResourceSet is a table, Cluster, Reached,
  Applied and "Last try", with a row for each Cluster that the set reaches now
  or whose binding has an entry for it: first those reached and not complete,
  then those not reached, or of which that is not known, then the complete ones,
  each group by name. More than five complete ones are folded under a button,
  "6 Clusters with every resource applied", which says whether it is open.
  Reached reads "Selected", "Being deleted", "No longer selected", with "Its
  binding keeps what was applied. Nothing removes it from the Cluster.", "Not
  known" when the Clusters were not read, or "Not found" when no Cluster has
  that name. Applied is `<applied> of <resources>`, of the resources that the
  set names now; "Nothing recorded", with why, for a Cluster reached with no
  entry; "not read" without the bindings; and N/A with "Its entry in the binding
  could not be read." for an entry of another form. Last try is the latest time
  of the entry, else N/A. After the table, "Not selected in this namespace: "
  names three Clusters and says how many more; with no row, "It reaches no
  Cluster" stands in its place (SPEC-0014, P5, "Notes and deviations").
- Why nothing is recorded for a Cluster is the first that holds of: "The
  ClusterResourceSet is being deleted: it applies nothing more.", "The
  ClusterResourceSet is paused: it applies nothing until it is resumed.", its
  last failure, when that one comes before any entry, and "The project has
  recorded nothing for this Cluster yet. If it stays so, the controller logs say
  why." (SPEC-0014, P5).
- Under the row of a Cluster each resource has a line, `<Kind> <name>`, with one
  of five states: "applied <age>"; "not applied, last tried <age>", whose
  tooltip tells an apply that failed, "The apply failed. A part of its objects
  may be in the Cluster.", from a content that could not be read, "Its content
  could not be read as Kubernetes objects. The project says so in the controller
  logs alone."; "in no binding of this Cluster", with "The project skips a
  resource that it does not find, and applies nothing to a Cluster that it
  cannot reach.", or, where the view knows why the set applies nothing there,
  with that, in the words of the paragraph above, or "The ClusterResourceSet no
  longer reaches this Cluster, so nothing applies it."; and "no longer named by
  the set", with "Nothing removes it from the Cluster.". The tooltip of an age
  is its instant; a state with no time is the word alone (SPEC-0014, P5).
- The section Resources of a ClusterResourceSet lists what the set names, in its
  order, with "applied to 2 of 3 Clusters", of those that it reaches now, and
  with no count while the Clusters or the bindings are not read, or when it
  reaches no Cluster. In the tree it
  has no count at all, and the section Clusters says "counted in this tree
  alone: the page Cluster Resource Sets shows every Cluster" (SPEC-0014, "The
  details of a ClusterResourceSet", P5, P8).
- The node of a KubeadmConfig, in the tree of a Cluster, has in its details the
  section Bootstrap data, after Status. "Data Secret created" is Yes, No or
  Unknown as any yes or no (below): No while the project has not written the
  flag as true on an object that has a status, and Unknown with "Its controller
  has written no status yet, or a value that this extension does not know."
  otherwise. Unless it is Yes, the step that failed or that it waits for stands
  under it, by the reason of a deprecated condition, whose message no view shows
  whole: "Waiting for the infrastructure of the Cluster", "Waiting for the
  control plane to be initialized", "The data could not be built from this
  configuration" or "The certificates of the Cluster could not be read or made",
  then "reported <age>". Another reason gives no line. "Data Secret" is the name
  of the Secret, text, with the tooltip "The extension never reads it.", and is
  left out while it is unset (SPEC-0014, P6, P11).
- The nodes of a KubeadmConfig and of a KubeadmConfigTemplate have the section
  "Kubeadm configuration", after the facts of their kind and before the
  conditions. It counts, and quotes nothing: Format, "cloud-config", "ignition",
  "another value" for any other word, or "cloud-config (default)" when it is
  unset; Verbosity; "Kubeadm sections", those of "cluster", "init" and "join"
  that are set; Files and Users, the number of each and how many take their
  content or their password from a Secret, as "3, 1 from a Secret"; Commands, as
  "boot 0, before kubeadm 2, after kubeadm 1"; Mounts; "Disk setup", as "1
  partition, 2 filesystems"; NTP, "Enabled" or "Disabled" and the number of its
  servers, as "2 servers"; and Ignition, "Additional configuration set" and
  "Strict: Yes" or "Strict: No". A row whose member is unset or empty is left
  out, but Format. The last row always shows: Content, "not shown", with "This
  extension never shows the content of a kubeadm configuration: it can hold
  files, passwords and tokens. The object is in the Custom Resources of
  Freelens, for who may read it." (SPEC-0014, P10).
- The list of the providers shows of each its manifest label as the Name, its
  Version, its Namespace, what records it, under "Recorded by", the number of
  the Clusters that it serves, its Controller, then Activity, Condition and
  Status, and its Age (SPEC-0016, P12). Its type and its contract are no
  columns: the label says the type, and the details say both. Version, Namespace
  and Controller are the cells of the overview, below.
- What records a provider is one of five: "clusterctl", "Operator", "clusterctl
  and Operator", "Not recorded", when the two sources were read over the whole
  cluster and neither names it, and "Not known", when one of them was not read
  whole and none that was read names it. It never says who installed the
  provider, which no object says. In a cell, "inventory" stands before what an
  entry that `clusterctl` wrote says, and "reported" before a contract that an
  object of the operator gives and no definition declares (SPEC-0016, P2, P3,
  P7).
- Activity, Condition and Status of a provider are those of its object of the
  Cluster API Operator, by the model. With more than one, the worst health with
  its Status, the first by namespace of two that tie, every activity once, Idle
  only where every object is idle, and a line of the tooltip for each object.
  With none, Activity and Condition read N/A, with "The inventory of clusterctl
  records no status." or "No object of the Cluster API Operator names this
  provider.". Where no condition gives the Status a message, it is the reason of
  the controller that is not available, for a provider with no such object too,
  else N/A (SPEC-0016, P5).
- The Clusters of a provider are counted in the namespaces that the filter
  selects, which the tooltip of the title says, and the filter leaves out no
  provider. A count of none reads 0, with why; N/A says why there is no count,
  as for a type that no field of a Cluster names, or where the Clusters could
  not all be read, never a number that a refusal made smaller (SPEC-0016, P11,
  P12, "Notes and deviations").
- The search of the list of the providers matches what its columns show but the
  count and the age, and the type, the contracts, the kinds of the definitions,
  and the `<namespace>/<name>` of each Cluster that a provider serves, while
  they were counted (SPEC-0016, P6). In the ascending sort of any of its
  columns, the rows with no value come last.
- The details of a provider show, for each object of the operator, "Version
  installed", "None yet" while none is, and "Version wanted", "Not set: the
  operator chooses it" while none is set. The four conditions of the work follow
  in its order, "Preflight checks", "Installed", "Upgraded" and "Controller
  ready", each in the weight of the model; the first that weighs as an issue is
  where the work stopped, and no sentence and no phase says it. One that is
  absent reads "Not written" with why, as "Not written: only an upgrade writes
  it.", but Preflight checks, which reads "Not written." alone. Where none of
  the four is written, one sentence stands in their place, and says whether the
  operator read the object. A version that stays under a failure is said beside
  Installed, "v1.14.3 stays installed: a later step failed.". Every other
  condition is in the table of the conditions (SPEC-0016, P7, "Notes and
  deviations").
- The settings of an object of the operator have names of the domain and not
  those of its fields: "Variables and credentials" for the Secret that it names,
  "Components fetched by" with one word, "URL", "OCI" or "ConfigMaps by
  selector", "Patches" with their number, "Namespace watched" for the namespace
  that its manager is limited to. "Watched namespace" is that of an entry of the
  inventory, and its tooltip says "Deprecated by the project" (SPEC-0016, P9,
  "The details").
- The details of a KubeadmControlPlaneTemplate begin with how it was read,
  "Shown as it was read at <instant>. It is not followed: these details read it
  again when they open again.". A template is no control plane, and decides
  nothing yet: a row whose field it does not set reads "not set", and what a
  control plane does then is in its tooltip alone. Its section Status says "A
  KubeadmControlPlaneTemplate has no status.", and shows Deleting for one that
  is deleting. Its Rollout has "Strategy", with "The webhook of a
  KubeadmControlPlane then sets RollingUpdate with a max surge of 1 on a control
  plane whose spec leaves it unset." while it is not set, and "max surge not
  set" after a type that is set alone; "Rollout after", hidden when unset; and
  "Certificates threshold", with "A control plane whose spec leaves it unset
  rolls nothing for the certificates.". Its Remediation has the three settings
  of a KubeadmControlPlane, with "A control plane whose spec leaves it unset
  retries with no bound.", "A control plane whose spec leaves it unset starts a
  retry at once." and "A control plane whose spec leaves it unset takes 1h, the
  default of the controller.". Its Template has "Control plane labels" and
  "Control plane annotations", which a control plane made from it starts with,
  each hidden when the template sets none; then the rows of the template of a
  KubeadmControlPlane, above, the note of the taints among them, but for the
  Infrastructure and the readiness gates, which the kind has no field for, and
  with no row for a limit of the Node deletion that is not set; and at its end
  "The topology of a Cluster writes the replicas, the version and the
  infrastructure template of the control planes made from this template."
  (SPEC-0011, P13, "Notes and deviations").
- A version is the one that the project gives the object. A Cluster with no
  version in its topology and none copied from its control plane shows the one
  that its control plane reports, its `status.versions`, else its
  `status.version`, as the project reads it, an empty one being no version;
  `status.version` is a field that the contract deprecates, which the details
  say with the label "deprecated" after the field, and a cell of a list in its
  tooltip, never in the cell, where the label would read as a word on the
  version. The version of the topology, or one copied from the control plane,
  shows whatever the object of the control plane; the spinner takes the place
  of the version only when neither gives one and that object still loads
  (SPEC-0028, P11).
- The role of a Machine is Control plane, when it carries the label
  `cluster.x-k8s.io/control-plane`, whatever its value, and Worker otherwise,
  the words of the two columns of counters of the Clusters for the one; Control
  plane sorts first (SPEC-0008, "The list", P3).
- The Node of a Machine is the name that `status.nodeRef` gives, with the mark
  Gone once the Machine reports that its Node was deleted, `NodeHealthy` False
  with the reason `NodeDeleted`, in the tone of an error, the token of
  Unhealthy, which that condition makes the Machine, and the message of that
  condition in the tooltip (SPEC-0001, R2.44; SPEC-0008, "Notes and
  deviations"); a Machine with no Node reads N/A, with the reason and the
  message of `NodeReady` as the project wrote them (SPEC-0008, "The list").
- The versions of a Machine are Wanted, `spec.version`, and Reported, the
  version of the kubelet that its Node reports, in the cell as in the details:
  a cell shows the version wanted alone while they agree, and "wanted <a>,
  reported <b>" when they differ. The marks of `UpToDate` are Updating, while
  its writer says so, in the tone of progress, and Not up to date, with the
  first line of its message in the tooltip, in the tone of a warning; a Machine
  that is up to date, or has no such condition, takes none. A version that is
  not set reads N/A (SPEC-0008, P4). In a cell, the mark Gone and the mark of
  `UpToDate` stand before the text of the cell, which is cut first, so that a
  long name of a Node never hides its mark (SPEC-0008, "Notes and deviations").
- The details of a Machine say what its Node reports of itself under the label
  "Reports", a line for each: the kubelet version, the operating system with
  the architecture, the OS image, the kernel and the container runtime; and,
  behind a button labelled "More" in the same row, which says whether it is
  open, the rest, which identify a host and rarely help: the kube-proxy
  version, with the label "deprecated" after it (SPEC-0001, A5), the machine
  ID, the system UUID, the boot ID and the swap capacity, in binary units.
  What the Node does not report reads N/A, and the row is left out while the
  Machine holds nothing that its Node reports. A Machine with no Node says the
  reason and the message of `NodeReady` in the place of the name, as the
  project wrote them, and keeps the addresses, each its type and its value,
  the failure domain and the provider ID that it has. The provider ID has a
  button beside it, "copy", labelled "Copy the provider ID", which reads
  "copied" for a few seconds once the clipboard took it (SPEC-0008, "The
  details", 4).
- The two flags of the initialization of a Machine are the rows "Provisioned",
  the word that a Cluster has for its own, under its infrastructure machine,
  and "Data Secret created", under its bootstrap object, each Yes, No or
  Unknown as any yes or no (below): Unknown says in its tooltip that the
  Machine has no status yet, and a Machine whose bootstrap data the user gave
  reads No, with the tooltip that the flag is never written for it. The Secret
  of the bootstrap data is named as text, in a row "Data Secret", its name
  followed by "not read: this extension never reads the Secret of the bootstrap
  data" (SPEC-0008, "The details", 8; SPEC-0001, A3). A KubeadmConfig, the
  bootstrap object that opens its node in the tree of the Cluster of its
  Machine, is text while the view does not know that Cluster, with "It opens in the tree of its Cluster, which
  the view does not know." and the words of the Cluster of the section Place
  ("Navigation", "Between the objects of a Cluster").
- The label `cluster.x-k8s.io/control-plane-name` of a control plane Machine
  shows as written in its details, in the row "Control plane name" of the
  section Place, with the note that it holds a hash of the name when the name
  is longer than 63 characters (SPEC-0008, "The details", 3).
- The certificates of a control plane Machine show, in the row "Expiry", the
  instant at which they expire and the time left, a duration as the host
  writes one, counted from now: after "in" while the instant is ahead, and
  between "expired" and "ago" once it has passed. The threshold of its control
  plane reads "rolled <n> days before", in the row "Threshold", where it sets
  one. The time left takes the tone of a warning inside that threshold and the
  tone of an error once the instant has passed, whoever the control plane is,
  and no tone otherwise, with why in its tooltip: the control plane sets no
  threshold, is of another provider, or was not read. A Machine that reports
  no date reads N/A, with why (SPEC-0008, P5). The section Certificates of a
  KubeadmControlPlane shows the expiry of each member through the same function
  and the same component, so that a Machine reads the same in both places
  (SPEC-0011, P12).
- The stages of the deletion of a Machine are labelled by the view, in the
  order of the controller: Pre-drain hooks, Drain, Volumes, Pre-terminate
  hooks, Infrastructure, Bootstrap, Node. The reason of `Deleting`, the stage
  as the project names it, shows as written before the state of the stage that
  it names, and a reason that names no stage in a row of its own, "Deleting",
  beside none. A stage is in one of five states: done, in progress, not yet,
  skipped, did not run, none with a tone; skipped says why, and a stage of the
  Node that is not yet, or that did not run, says that the view cannot tell
  whether the controller may delete the Node when it did not read the
  Cluster, its control plane or its Machines.
  A stage in progress says "since" its start, with its duration, where the
  project wrote the start, and a stage behind "started" and, where the data
  hold its end, "lasted" with a duration. A limit reads "limit" and a
  duration, and "no limit" where the object holds none, never a limit of the
  view's own, and is said of a stage in progress, not yet or skipped; while the
  object holds no start of the Node stage, the tooltip of its limit says what
  each release of Cluster API counts it from, and the words beside the limit do
  not (SPEC-0008, P6).
  While Pre-terminate hooks is in progress and the hook of the kubeadm control
  plane is the only one left, a line under the stage says why that control plane
  holds the deletion, which the project writes in its log alone: "Its control
  plane holds it: etcd, its database, has 1 healthy of the 2 members that stay,
  and needs 2. Not healthy: demo-cp-3.", or "Its control plane holds it: no
  other of its Machines is healthy: demo-cp-2 and demo-cp-3." The activity
  Deleting keeps its state and its tone (SPEC-0021, P7).
- The Topology section of the details of a Cluster shows, in this order:
  "Class", with the health of the class after its name, "Not found in
  <namespace>, which the view read", or "Not read." with why; "Reconciled", Yes,
  No or Unknown; "Version asked", with "allowed by the class:" and the versions
  that the class lists, "(asked)" after the one asked, a word and no weight or
  color; the rows of the upgrade, while one is on; "Parts"; "Variables", with
  "Not set:" before the names that the class defines and the Cluster does not
  set; and "Pending hooks", "none" when no hook waits, which stand among the
  rows of the upgrade while one is on. A `TopologyReconciled` that is not True
  keeps its reason as written, in the tone of its weight, so that an upgrade in
  flight does not read as a failure (SPEC-0012, P11). The row "Version asked"
  ends with the button "Upgrade" ("Actions"). The section shows the plan of the
  project and computes none: only the confirmation of an upgrade does, before
  the project has one (SPEC-0025, P5).
- A row of the parts of a topology says "not set by the topology" in the place
  of a number of replicas that the topology leaves unset, and its cell Replicas
  ends with the button "Scale" of the object of that part ("Actions"); the
  control plane has N/A in the place of its class, with "The control plane of a
  topology names no class: a ClusterClass defines one control plane." in its
  tooltip, and a part
  whose object is not among those that the view read says "no object yet", or
  "Not read." with why where its kind was not read. Its version is the one that
  its object asks, N/A where it asks none, and, where the object reports
  another, both, as "wanted v1.37.0, reported v1.36.4: 2, v1.37.0: 1", the
  number beside each version reported, and none beside one that the project
  wrote with no number; what the number counts, and why no version is reported,
  are in the tooltip. Under the name, each only where it holds:
  "pinned at <version>"; the marks "defer-upgrade" and "hold-upgrade-sequence",
  with the whole key of the annotation and what it asks in their tooltip; "held
  by <entry>", never on a part whose object asks the version asked of it, nor on
  one that pins its version; and "overrides:" with the names (SPEC-0012, P11).
- While an upgrade of a topology is on: "Upgrade", with the activity Upgrading
  as the model gives it, the Unknown of the model when it left the upgrade
  unread, with "Whether a Cluster is upgrading is read from its condition
  TopologyReconciled, which does not say it here: the row Reconciled shows what
  is there." in its tooltip, or "Not reported as upgrading"; "Still to apply",
  the versions of the two plans, "none" for an empty one; "Step", "control plane
  at <version>", and "Concurrency", each only where the Cluster carries its
  annotation; and, in the parts, the column "Stage", with one of five states:
  "no object yet"; "done", "in progress" and "not yet", the words of a stage of
  a deletion; and "at the step <version>"; or "Not read." with why, for a part
  whose kind was not read, which has no stage. None has a tone: the health and
  the activities of the object, in the column "State" beside it, have theirs,
  and that column has N/A for a part with no object that the view read.
  The tooltip of "not yet" on a part of the workers that pins no version says
  how many parts of a kind the controller upgrades at once, and never that this
  is why the part waits, which the view does not know (SPEC-0012, P12).
- A readiness gate of a Machine shows its type, the condition of that type in
  the weight of SPEC-0003, or "not written yet", and "polarity" with its
  polarity as written; the gates that a KubeadmControlPlane sets on its
  Machines add "of its KubeadmControlPlane". A taint shows its key and, as
  written, "value", "effect" and "propagation", each before what the taint
  holds, with the note that the taints reach the Node only while the feature
  gate `MachineTaintPropagation` is on, which names no default (SPEC-0008, "The
  details", 9, 10).
- A view of one Machine says its states in the words of a view of one
  Cluster, with its own kind: the spinner of the host, "No Machine
  <namespace>/<name> is in the namespace <namespace>, which was read.", a
  namespace that the user may not list, and one whose Machines could not be
  read, or could not be read again at its time (SPEC-0008, "The states that
  are not the happy one"; SPEC-0004, P25). In its sections, a Cluster, an
  owner, a bootstrap object or an infrastructure machine that the view could
  not read says "Not read." with why, the message of each answer and, after a
  refusal of its kind, "Reading it takes <permission>, in that namespace or
  over the whole cluster.". A Machine that is not there any more keeps what its
  details showed under a line that says so, the time left of its certificates
  and the durations of its deletion as they were said last. The views of one
  Cluster but in its tree, of one MachineDeployment, of one MachineSet, of one
  MachinePool, of one ClusterResourceSet, of one IPAddressClaim and of one
  IPAddress do the same, each with its own kind (SPEC-0004, SPEC-0009,
  SPEC-0010, SPEC-0014, SPEC-0015, "The states that are not the happy one").
- A view of one ClusterClass says two of those states in words of its own: "Not
  found in <namespace>, which the view read", for a class that its namespace
  does not hold, and "Not read." before the namespace that the user may not
  list, or that could not be read, with the message of the answer and the
  permission. The row Class of the section Topology of a Cluster says a class in
  the same words, and the details of a class each template that it names. The
  column ClusterClass of the list of the Clusters says neither, since its button
  opens the details, which do (SPEC-0012, P9, "The states that are not the happy
  one").
- The Machines of a Cluster, in its details: the row "List" of its control plane
  and of its workers holds a button, "1 Machine", "<n> Machines", or "Machines"
  while the view cannot count them, which opens the page of the Machines: that
  of the workers with the filter by that Cluster, "Open the Machines of Cluster
  <name>, those of its control plane included"; that of the control plane with
  the filter by owner, "Open the Machines of <Kind> <name>", or, where that list
  would not hold the Machines counted, with the filter by that Cluster, "Open
  the Machines of Cluster <name>, those of its workers included" (SPEC-0008,
  "Notes and deviations"). That is the tooltip, and the label is the words shown
  and the tooltip, "3 Machines: Open the Machines of ...", so that the count is
  heard too. A Machine among the parts opens its details on that page from its
  name, and a button "tree" beside it, labelled "The node of <name> in the
  tree", keeps its node. On the page, the filter shows as a chip, "Cluster
  <name>", a button labelled "Remove the filter by Cluster <name>" (SPEC-0008,
  P2).
- The MachineDeployments, the MachineSets, the MachinePools and the
  MachineHealthChecks of a Cluster, in its details: the row "List" of its
  workers holds, after the button of the Machines, a button for each of the four
  kinds, in that order,
  "1 MachineDeployment", "<n> MachineDeployments", or "MachineDeployments" while
  the view cannot count them, and the same for the MachineSets, for the
  MachinePools and for the MachineHealthChecks, which opens the page of the kind
  with the filter by that Cluster, its label those words with the Cluster, as
  "Open the 2 MachineDeployments of Cluster <name>". It is left out where the
  view read that the Cluster has none, since it would open an empty list, and on
  a cluster that does not serve the kind, whose page has no list to open; the
  details of the root of the tree have no such row (SPEC-0009, P5, "Keyboard and
  focus", "Notes and deviations"; SPEC-0010, "The page and its sidebar entry",
  "Notes and deviations"). The button of the MachineHealthChecks counts those of
  the control plane too, so a Cluster with one and with no worker has the
  section for it (SPEC-0013, P12, "Notes and deviations").
- The MachineDrainRules of a Cluster, in its details: after the button of the
  MachineHealthChecks the same row "List" holds "MachineDrainRules", with no
  count, since the view of a Cluster reads no drain rule. It opens the page of
  the drain rules with the filter by that Cluster, and it is always there, by
  the rule of the button of the IPAddressClaims, below (SPEC-0013, P12).
- The IPAddressClaims of a Cluster, in its details: the last button of the same
  row "List" is "IPAddressClaims", with no count, since the view of a Cluster
  reads no claim. It opens the page of the IP addresses with the filter by that
  Cluster, and it is always there, also for a Cluster with no claim and on a
  cluster that does not serve the kind, whose page then says so. So the section
  Workers is there for every Cluster, but in the details of the root of the
  tree, which have no such row and leave it out for a Cluster with no worker
  (SPEC-0015, P13, "Notes and deviations").
- The ClusterResourceSets of a Cluster, in its details: the section Add-ons,
  before the conditions, has one row, "ClusterResourceSets", with a button, "1
  ClusterResourceSet", "<n> ClusterResourceSets", or "ClusterResourceSets" while
  one of the two kinds that tell them loads or was not read, and over the
  overview, which reads neither, unless the details read the namespace of the
  Cluster by themselves (SPEC-0004, P19, P31). It opens the page of the sets
  with the filter by that Cluster. At zero there is no button, unlike the doors
  of the row "List", since the zero is the answer: "None: no ClusterResourceSet
  of its namespace selects it", or "None" for a Cluster that is deleting. The
  section is left out on a cluster that does not serve the kind, and in the
  tree, whose node Add-ons holds the sets (SPEC-0014, P3, "Notes and
  deviations").
- The list of the Machines with no row says "No Machines in the selected
  namespaces", and under the filter by Cluster "No Machines of <cluster> in
  <namespace>" when the page read that namespace; when it did not, that the
  namespace is not selected in the namespace filter, or that its Machines are
  held back until a load of them ends well; and, for a value of `cluster` that
  is not `<namespace>/<name>`, that the address names no Cluster, with the
  value as written (SPEC-0008, "The states that are not the happy one", "Notes
  and deviations"). The filter by the owner of the Machines shows as a chip of
  its own, the kind and the name of the owner, as "MachineDeployment <name>",
  "MachineSet <name>", "MachinePool <name>" or "KubeadmControlPlane <name>",
  labelled "Remove the filter by MachinePool <name>", and says, with the kind of
  its owner, "No Machines of MachinePool <name> in <namespace>", or, with the
  filter by Cluster beside it, "No Machines of <cluster> in <namespace> are of
  MachinePool <name> in <namespace>"; that the namespace of the owner is not
  selected, so that the page has not read its Machines; that no such owner is in
  the namespace, which the page read; for a MachineDeployment, whose Machines
  its MachineSets tell, that the MachineSets of the namespace could not be read,
  and are held back until a load of them ends well, with "not counted" in the
  header, while those that are still loading show the spinner of the host, and
  no count; and, for a value that is not `<group>/<Kind>/<namespace>/<name>`, or
  that names a kind that the page does not take, that the address names no
  owner, with the value as written, which is then the text of the chip, and, for
  such a kind, the kinds that the page takes, "and the control planes that the
  Clusters read name" (SPEC-0009, P10, P15, "Notes and deviations"; SPEC-0010,
  P3, "Notes and deviations"; SPEC-0011, P11). The filter by a health check has
  the chip "MachineHealthCheck <name>" and the words of the filter by owner,
  with that kind, and with "health check" in the place of "owner": the namespace
  of the check is not selected, no such check is in the namespace, the health
  checks of the namespace could not be read and are held back, or the address
  names no health check (SPEC-0013, P8). The filter by a drain rule has the chip
  "MachineDrainRule <name>" and the same words with that kind and with "drain
  rule", and two of its own: "A selector of the MachineDrainRule <name> in
  <namespace> is not valid, so it selects no Machine, and the drain of a Machine
  of the namespace fails.", and, with the Clusters not read, for a rule that
  asks their labels, "The Clusters of the namespace <namespace>, whose labels
  the MachineDrainRule <name> asks, could not be read.": a rule that asks none
  lists its Machines all the same. While the rules, the Machines or the Clusters
  that a rule asks load, it shows the spinner of the host and no such words
  (SPEC-0013, P8, "Notes and deviations").
- The list of the MachineDeployments with no row says "No MachineDeployments
  in the selected namespaces", and under the filter by Cluster "No
  MachineDeployments of <cluster> in <namespace>"; for a namespace that the
  page did not read, and for a value that names no Cluster, it says what the
  list of the Machines says, with its own kind. Its filter shows as the chip
  of that list. The list of the MachineSets says the same, with its own kind
  (SPEC-0009, P5, P15, "The states that are not the happy one").
- The list of the MachinePools with no row says "No MachinePools in the
  selected namespaces", followed, with no filter by Cluster and no search, by
  "MachinePools need the feature gate MachinePool of Cluster API, which is on
  by default.", since no API exposes a feature gate and the page shows its
  list whatever the gate; under the filter by Cluster it says "No MachinePools
  of <cluster> in <namespace>", with no word of the gate, and, for a namespace
  that the page did not read and for a value that names no Cluster, what the
  list of the Machines says, with its own kind; for a search that matches no
  row the words are those of the host. Its filter shows as the chip of the
  list of the Machines, "Cluster <name>", a button labelled "Remove the filter
  by Cluster <name>" (SPEC-0010, "The page and its sidebar entry", "The states
  that are not the happy one"; SPEC-0009, P15).
- The list of the control planes with no row says "No control planes in the
  selected namespaces", and under the filter by Cluster "No control plane of
  <cluster> in <namespace>", in the singular, since a Cluster names one; for a
  namespace that the page did not read, and for a value that names no Cluster,
  it says what the list of the Machines says, with its own kind, or with the
  Clusters when it is these that are held back, since they alone tell the
  control plane of a Cluster; for a Cluster whose control plane is of a kind
  that the cluster does not serve, or whose definition could not be read, it
  says why in the sentences of the details of that control plane. Its filter
  shows as the chip of that list (SPEC-0011, P2, "The page and its sidebar
  entry", "The states that are not the happy one", "Notes and deviations").
- The list of the health checks with no row says "No MachineHealthChecks in the
  selected namespaces", and under the filter by Cluster "No MachineHealthChecks
  of <cluster> in <namespace>"; for a namespace that the page did not read, and
  for a value that names no Cluster, it says what the list of the Machines says,
  with its own kind. Its filter shows as the chip of that list (SPEC-0013, P3,
  "The states that are not the happy one").
- The list of the drain rules with no row says "No MachineDrainRules in the
  selected namespaces", and under it "Every Pod that a drain evicts has the
  order 0"; under the filter by Cluster it says "No MachineDrainRules of
  <cluster> in <namespace>", with the same words under it. A rule names no
  Cluster, so for one that is not there the words are "The page did not find the
  Cluster <name> in the namespace <namespace>, so it does not know which rules
  apply to its Machines.", and with the Clusters not read "The Clusters of the
  namespace <namespace> were not read, so the page does not know which rules
  apply to the Machines of the Cluster <name>.", with "not counted" in the
  header after both; for a namespace that the page did not read, and for a value
  that names no Cluster, it says what the list of the Machines says, with its
  own kind. Its filter shows as the chip of that list (SPEC-0013, P3, "The
  states that are not the happy one").
- The list of the ClusterResourceSets with no row says "No ClusterResourceSets
  in the selected namespaces", and under the filter by Cluster "No
  ClusterResourceSets of <cluster> in <namespace>"; for a namespace that the
  page did not read, and for a value that names no Cluster, it says what the
  list of the Machines says, with its own kind. A set has no field that names a
  Cluster, so what that filter lists rests on two reads, and a notice over the
  list says, with the permission, what is not shown without one of them: "The
  Clusters could not be read: a ClusterResourceSet that selects <cluster> and
  recorded nothing for it is not shown." or "The ClusterResourceSetBindings
  could not be read: a ClusterResourceSet that no longer selects <cluster> is
  not shown.". Without both there is no row, and in their place "Neither the
  Clusters nor the ClusterResourceSetBindings could be read: the page cannot
  tell the ClusterResourceSets of <cluster>.", with the two permissions. With no
  row while one of the two was not read, the header says "not counted"
  (SPEC-0014, P3, "Notes and deviations").
- The list of the IP addresses with no row says "No IPAddressClaims in the
  selected namespaces", and under the filter by Cluster "No IPAddressClaims of
  <cluster> in <namespace>"; for a namespace that the page did not read, and for
  a value that names no Cluster, it says what the list of the Machines says,
  with its own kind. Its filter shows as the chip of that list (SPEC-0015, "The
  states that are not the happy one"). For a value of `details` that is of
  neither of its two forms, the details say "The address names no IPAddressClaim
  and no IPAddress: the value of details is "<value>", which is neither
  <namespace>/<name> nor address/<namespace>/<name>." (SPEC-0015, "Two pages").
- The list of the runtime extensions with no row says "No ExtensionConfigs in
  this cluster", whatever the filter of the namespaces selects, and nothing of
  the feature gate of the controllers, which no object tells. A refusal says
  "You may not list the ExtensionConfigs of this cluster", with the permission
  over the whole cluster, and never that some namespaces were read.
  The details of one that is not there say "ExtensionConfig <name> not found",
  those of one that went away while they were open "This ExtensionConfig is not
  there any more: what it showed is kept until the details close.", and those of
  a value that is no name "The address names no ExtensionConfig: the value of
  details is "<value>", which is not the name of one.", under the title
  "ExtensionConfig" alone (SPEC-0015, "The states that are not the happy one",
  "Notes and deviations").
- The list of the providers with no row says, in the place of its table, the
  sentence of the part of the providers of an overview: what it looked for, or
  that whether the cluster holds a provider is not known, and why. When its
  search leaves no row it says "No providers match <text>", and, while the
  Clusters were not all read, that their names were not all searched. The
  address of a provider that no row holds says "No provider <label> was found.",
  with the notice of each source that was not read whole. A provider that leaves
  the list while its details are open reads "This provider is not there any
  more.", over what they showed, and the words of one not found in that place
  while a source was not read whole, since that source could still name it
  (SPEC-0016, P6, "The states that are not the happy one").
- An address of the page of the control planes that opens no details says which
  of four it is (SPEC-0011, P7, "Notes and deviations"): "The address names no
  control plane: the value of details is "<value>", which is not
  <group>/<Kind>/<namespace>/<name>."; "The address names no control plane: no
  Cluster of the namespace <namespace>, which was read, names <Kind> <name> as
  its control plane.", for a kind that only the reference of a Cluster tells as
  that of a control plane; "The address names no control plane: a Cluster of the
  namespace <namespace> names <Kind> <name> as its control plane, but a <Kind>
  is none, so the page does not read it.", for a kind of Cluster API other than
  the KubeadmControlPlane and its template; and "The address names no control
  plane that the view read: no <Kind> <name> in the namespace <namespace>, which
  it read.", for an object that is not there. Outside the namespaces of the
  page, where the details of a control plane of another provider read the
  Clusters first, a read of these that failed says "The Clusters of the
  namespace, which name the control planes of other providers, could not be
  read.", with the message of the cluster and, when the read was refused, the
  permission, "get, list and watch on clusters of cluster.x-k8s.io". The panel
  of a KubeadmControlPlane has no address of a page: it says an object that is
  not there as a view of one Machine does, with its own kind. A
  KubeadmControlPlaneTemplate opens its own details, also when a Cluster names
  it as its control plane, and has its own words. One that is not there says two
  sentences, always both, whatever opened the address: "No
  KubeadmControlPlaneTemplate <name> in the namespace <namespace>." and "What
  named it, as the annotations of a control plane made from it, may name a
  template that is gone since.". One that could not be read says "The
  KubeadmControlPlaneTemplate <name> of the namespace <namespace> could not be
  read.", with the message of the cluster and, when the read was refused, the
  permission, "get on kubeadmcontrolplanetemplates of
  controlplane.cluster.x-k8s.io"; an answer that holds no object is a read that
  failed, "The answer of the cluster holds no object." (SPEC-0011, P7, P15,
  "Notes and deviations").
- The list of the ClusterClasses with no row says "No ClusterClasses in the
  selected namespaces", followed, with no search, by "Cluster API takes
  ClusterClasses only while its feature gate ClusterTopology is on.", which
  names no default, since the default differs between the releases (SPEC-0012,
  P2). The list of the Clusters under the filter by class says "No Clusters of
  the ClusterClass <name> in the selected namespaces"; for a class of a
  namespace that the filter does not select, "The namespace <namespace> of the
  ClusterClass <name> is not selected in the namespace filter, so the page has
  not read the Clusters of that namespace."; for one that is held back, that its
  Clusters could not be read, and are held back until a load of them ends well;
  and, for a value that is not `<namespace>/<name>`, that the address names no
  ClusterClass, with the value as written. The words on the namespace stand in
  the place of the rows when the page has none, and as a notice over the list
  when it has some, since a Cluster can name a class of another namespace; the
  words of a namespace held back only while no Cluster of it is a row, since the
  store keeps those that it had, and the notice of the read says the failure
  over the list. The filter shows as the chip of the list of
  the Machines, "ClusterClass <name>", a button labelled "Remove the filter by
  ClusterClass <name>" (SPEC-0012, P4, "The states that are not the happy one").
- A yes or no is phrased so that Yes is the healthy answer, as "Initialized:
  Yes", and reads Unknown, never No, when the project has not said
  (SPEC-0004, P27; kit, `docs/design.md`, "Status"). A field that the project
  writes only as true, and leaves unset until then, reads No while it is unset
  on an object that has a status, and Unknown on one with no status yet, as
  "Provisioned" does (SPEC-0004, P27; SPEC-0001, R2.10).
- The word "stale" belongs to the marks of freshness of SPEC-0003. A read
  that failed says that it could not read again, when and why (SPEC-0004,
  P25).
- The events of an object show in the columns Reason, Message, Source, Count and
  Last seen, the newest first. The type of an event is said before its reason
  when it is set and is not `Normal`, as "Warning": text, with no badge and no
  tone, since a badge with no tone reads as Unknown, and a Warning is no state
  of the object, which the status model alone gives. The reason is the link to
  that event, in the details of the host. Under a message, "Sub-object:
  <fieldPath>" names the part of the object that the event is about, when it
  names one. A value that is missing reads N/A, with "Not set by its writer" in
  its tooltip. The 20 newest rows are drawn; past them a button, "Show all <n>
  events", draws the rest, then reads "Show the newest 20", says whether it is
  open and keeps the focus, as "More" does. The line that names the newest
  Warning is a button, "Newest warning: <reason>, <age>", with no age for an
  event with no time, which brings the section into view and gives its title the
  focus (SPEC-0017, P4).
- The section Events says "Reading the events" while it reads them. With none,
  it says, for a kind that Cluster API writes events about, "No events. The
  cluster keeps an event for a limited time, one hour unless its administrator
  set another, so an object that has not changed lately usually has none.", and
  for any other kind "No events. Cluster API writes none about this kind;
  another controller may.". A first read that failed or was refused reads "The
  events could not be read", a later one that failed "The events could not be
  read again, at <time>", and a list that is not followed "Read at <time>, not
  followed". The permission reads "Reading them takes list and watch on events
  of the core group, in that namespace or over the whole cluster." (SPEC-0017,
  P6).
- The column Events of a tree says "Warning, <age>" for an object with a
  Warning, with the age of the newest and no age for one with no time, and its
  tooltip each reason once, the newest first, with its age, and never a message;
  "None" for one with none, with "No Warning is kept about it. This does not say
  that it is healthy."; "Not read" while the events cannot be read, with the
  message of the cluster; and, for a node that was not read or not found, the
  word of its cell Condition, with "The object was not read, so its events
  cannot be told." The tooltip of these two starts with the word of the cell,
  which a narrow window can cut. A virtual node and an entry of a binding read
  N/A, "It is no object, so no event is about it.", and an object of another
  namespace N/A, "The tree reads the events of the namespace of the Cluster
  alone." After it, and in the place of the N/A of a virtual node, "<n> below"
  counts the objects under the row that have a Warning, when there is one, and
  its tooltip goes on with the newest: "<n> below, the newest: <reason>, on
  <object>, <age>" (SPEC-0017, P10).
- Over a tree whose events could not be read, the notice says "The events could
  not all be read", "The events could not be read again, at <time>" or, after
  both, "The events could not all be read, and could not be read again at
  <time>", as that of every kind of the tree, the message of each answer, the
  permission in the words above for a refusal, and "Until they can be read, the
  column Events reads Not read. The health, the activity and the counts of the
  tree do not rest on events." Over one whose list was read and whose watch the
  cluster refused, it says "The events were read once, at <time>, and are not
  followed", the message, the permission, and "Refresh the tree to read them
  again." (SPEC-0017, P12).
- The numbers of an overview count objects in groups, whose words start with
  the word of the counts of a tree for the same objects, then, after a comma,
  the tone of their mark where it sets them apart (SPEC-0006, P4): Healthy;
  Healthy, stale; With no health; Not found; Not read; Unknown; Degraded, in
  progress; Unhealthy, in progress; Degraded; With no health, past its
  threshold; Degraded, past its threshold; Unhealthy, past its threshold;
  Unhealthy. A cell that counts the objects of a Cluster says the same first
  words, so that a page says one state in one word. The stale ones of a group
  other than Healthy follow its words in parentheses, as `Unhealthy (1 stale)`,
  as the counts of a node of a tree say them, and a count that could not be
  made says so, never a zero.
- The controller of a provider is Available, Not available or Not known, in
  the part of the providers of an overview and on the page of the providers, and
  no fourth word: Not available
  says its reason, the one that the cluster wrote or "no replica runs", and
  Not known always says why, with the permission that it needs and, where a
  read did not cover the whole cluster, the namespaces that it covered. On an
  object, the mark is Controller not available, and a controller that the
  model does not know is a note, never a mark (SPEC-0003, P24; SPEC-0006,
  P10, P20).
- The version of a provider is the one that its object of the Cluster API
  Operator has installed: `v1.14.3, wanted v1.14.4` while the object asks for
  another, higher or lower, and `Provisioning v1.14.4` while none is installed,
  or `Provisioning` alone while none is set either. An entry of the inventory
  with another version follows, as `inventory v1.13.2`, and the tooltip says
  that the operator does not update it; the namespace of a provider names the
  entry the same way. Where entries alone name the provider, the cell gives what
  they say, with no word before it. Two values that differ carry no tone: no
  rule of the model reads them (SPEC-0016, P2).
- The root entry of the sidebar is "Cluster API". A page whose title would
  collide with one of the host is qualified with the word of the domain:
  "Workload Clusters" (SPEC-0004, P4), and "Management Cluster", the overview,
  since the host has an "Overview" of its own in the same sidebar and the
  project calls the cluster that the page shows the management cluster
  (SPEC-0006, P1). The details keep the kind, as the host writes it: "Cluster:
  <name>". A kind of two words has them apart in the title of its page, in
  Title Case, "Machine Deployments", "Machine Sets", "Machine Pools" and
  "Cluster Classes", and whole in its details, "MachineDeployment: <name>",
  "MachineSet: <name>", "MachinePool: <name>" and "ClusterClass: <name>"
  (SPEC-0009, "The pages and their sidebar entries"; SPEC-0010, P10; SPEC-0012,
  P3). The page of the control planes, whose rows are of several kinds, has the
  role for its title, "Control Planes", and its details the kind of their
  object, "KubeadmControlPlane: <name>" (SPEC-0011, P6) or
  "KubeadmControlPlaneTemplate: <name>" (SPEC-0011, P13).
  The page of the MachineHealthChecks is titled "Machine Health Checks", its
  three words apart, and its details "MachineHealthCheck: <name>" (SPEC-0013,
  P1).
  The page of the MachineDrainRules is titled "Machine Drain Rules", and its
  details "MachineDrainRule: <name>" (SPEC-0013, P1).
  The page of the ClusterResourceSets is titled "Cluster Resource Sets", and its
  details "ClusterResourceSet: <name>" (SPEC-0014, P1).
  The page of the IPAddressClaims is titled "IP Addresses", after what an
  operator looks for, and its details "IPAddressClaim: <name>" or "IPAddress:
  <name>", by the kind of their object (SPEC-0015, "Two pages"). The page of the
  ExtensionConfigs is titled "Runtime Extensions", as the project calls them,
  and its details "ExtensionConfig: <name>" (SPEC-0015, "Two pages"). The page
  of the providers is "Providers", and its details have the
  manifest label of the provider alone for their title, since a provider is the
  object of no one kind (SPEC-0016, P12, "The details").
- A notice says what was looked for, what could not be read, the message of
  the answer as the cluster wrote it, and the permission it takes.

## Navigation

- **The sidebar.** One root entry, "Cluster API", with the icon of the
  extension: original, monochrome, with no fill of its own, and no logo of the
  project, whose use is under a trademark policy (SPEC-0001, C3). It shows on
  every cluster, so that a page can say why a cluster has nothing to show
  (SPEC-0004, P4). Under it come text entries only: the four pages that an
  operator opens every day, one click away, then three groups, so that the root
  holds seven entries and not one for each kind (SPEC-0008, P10, as amended;
  kit, `docs/design.md`, "Navigation"):

  | Entry              | Order | Its pages, by their order                                                                                    |
  | ------------------ | ----- | ------------------------------------------------------------------------------------------------------------ |
  | Management Cluster | 10    | The overview                                                                                                 |
  | Workload Clusters  | 20    | The page of the Clusters                                                                                     |
  | Machines           | 30    | The page of the Machines                                                                                     |
  | Control Planes     | 40    | The page of the control planes                                                                               |
  | Workers            | 50    | Machine Deployments (10), Machine Sets (20), Machine Pools (30)                                              |
  | Machine Rules      | 60    | Machine Health Checks (10), Machine Drain Rules (20)                                                         |
  | Platform           | 70    | Cluster Classes (10), Cluster Resource Sets (20), IP Addresses (30), Runtime Extensions (40), Providers (50) |

  Workers is the word of Cluster API for what is not the control plane; Machine
  Rules holds the rules on the Machines of any role; Platform what one team keeps
  for all the Clusters. The orders go by tens, so that a page added between two
  needs no renumbering of the others. One table makes the entries,
  `SIDEBAR_ENTRIES` of `src/renderer/pages/page-ids.ts`: a new page goes in the
  group that its reader would open, and the root gains no entry for one more
  kind. A click on an entry with children, the root entry or a group, only
  expands or collapses it, collapsed at first and kept for each cluster, and it
  is active while one of its children is, whatever its target (SPEC-0006, P1).
  The target of the root entry stays the page of the Clusters, which no user
  sees; that of a group is its first page, which a user does see: the tabs that
  the host draws over a page are the entries under the root entry alone, so a
  group is one tab, and a click on the tab opens its target. The pages of a
  group are not among the tabs: they are in the sidebar, under their group.
- **A page of a kind.** The list layout of the host, with no selection, no menu
  and no remove button of the host, whose details are those of the extension
  (SPEC-0001, A7; SPEC-0004, P19). Its rows keep an empty cell of the menu,
  which lines them up with the header, where the host always renders one
  (SPEC-0004, "Notes and deviations"). The name of a row is a button that opens
  the details, so that the keyboard reaches them (SPEC-0004, P13), and it shows
  its focus, as the button of a Cluster named in a message does, with an outline
  in the token `--primary` of the theme inside its box, since the host resets
  the outline of every element (kit, `docs/design.md`, "Interaction and
  performance"; SPEC-0004, "Notes and deviations"). The search matches the
  fields that `getSearchFields()` of the host gives, which the page passes to
  the layout itself, and the words that the columns show (SPEC-0004, P14). The
  id of a list is a qualified literal, as `clusterApiClustersTable`,
  `clusterApiMachinesTable`, `clusterApiMachineDeploymentsTable`,
  `clusterApiMachineSetsTable`, `clusterApiMachinePoolsTable`,
  `clusterApiControlPlanesTable`, `clusterApiClusterClassesTable`,
  `clusterApiMachineHealthChecksTable`, `clusterApiMachineDrainRulesTable`,
  `clusterApiClusterResourceSetsTable`,
  `clusterApiIPAddressClaimsTable`, `clusterApiExtensionConfigsTable` and
  `clusterApiProvidersTable`, since the
  host keeps the sort of every list by its id in one place that every extension
  shares (SPEC-0004, P5). A list sorts at first by the column that its spec
  names, the Machines by their Cluster, whose order is the Cluster, the Role,
  then the name, so that the Machines of one Cluster read together, its control
  plane first (SPEC-0008, P3), the MachineSets by their Cluster, whose order is
  the Cluster, the MachineDeployment, Stand-alone last, the revision, the
  highest first, then the name, so that the MachineSets of one MachineDeployment
  read together (SPEC-0009, P6), the MachineDeployments, the MachinePools, the
  control planes and the health checks by their Cluster, then the name
  (SPEC-0009, P6; SPEC-0010, P13; SPEC-0011, P9; SPEC-0013, P2), and the
  ClusterClasses, which belong to no Cluster, by
  their name, then the namespace (SPEC-0012, P5). The drain rules sort by their
  namespace, then the name, both by their code units, which is the order in
  which the rules of a namespace are tried (SPEC-0013, P9). The
  ClusterResourceSets, which are of no one Cluster, sort by their namespace,
  then the name (SPEC-0014, "The list of the ClusterResourceSets"). The
  IPAddressClaims sort by their Activity instead, since the first question of
  their page is who waits: those that wait for an address first, the oldest
  first, then the others by their activity, their Cluster and their name
  (SPEC-0015, P2). The ExtensionConfigs, which are of no Cluster and of no
  namespace, sort by their Condition, the worst health first, then the name
  (SPEC-0015, P10). A sort that the user changed stays, by the id of the list.
  One page lists objects of several kinds, the
  control planes of every provider: the KubeadmControlPlanes, by their kind, and
  the control planes of the other providers that the Clusters name, since only
  the reference of a Cluster tells the kind of one, at run time. The store of
  its list is that of the Clusters, and its rows are objects of the dependent
  stores (SPEC-0011, P1; "Departures from the kit"). One page lists no objects
  of a store, that of the providers: its list is the `Table` of the host under a
  header of its own, with the title, the count in the words of the host, the
  namespace filter and the search of the host, sorted at first by the name, in
  the order of the types of `clusterctl`, then of the labels (SPEC-0016, P12;
  "Departures from the kit").
- **The tree of a Cluster.** A page of its own, `cluster-tree`, with no entry
  in the sidebar, titled "Cluster Tree" with the name of the Cluster and its
  namespace as text, since the namespace badge would set a filter that the tree
  does not read, and two parameters: `cluster`, `<namespace>/<name>` of the
  Cluster, read as the parameter `details` of the page of the Clusters, and
  `details`, the node whose details are open, `<group>/<Kind>/<name>`, or
  `<group>/<Kind>/<namespace>/<name>` for a class in another namespace, which
  names one row. The history of the frame keeps the address; the host
  restores it neither when the frame loads again nor when the cluster connects
  again (SPEC-0005, P1, P2). Its header holds the search of the host, which
  takes no focus at first, and a refresh. The details of a Cluster open it from
  a row "Tree" and from their references to an object of Cluster API of the
  Cluster; the list of the Clusters opens it from nothing of its own
  (SPEC-0005, P1 to P5). Every node opens its details in the drawer of the host
  over the tree, as a Cluster opens its details over the list, and a click on a
  row, or an Escape in the empty search, while the details of the host are
  open over them closes those first (SPEC-0005, P15, P17).
- **The details of the extension.** The `Drawer` of the host, which the page
  renders over its list: its title, the copy of the name, its width and its
  closing are those of the host. It closes on Escape and on a click outside
  every drawer, which a click on a row does not reach. The details render
  inside an error boundary of their own, so that an error in them leaves the
  list. Closing them by their icon or by Escape gives the focus back to the
  name that opened them, and so does a click outside while the focus is still
  in the details or on the body, so that a click on another control keeps its
  focus (SPEC-0004, P15); over the tree, the focus goes back to the element of
  the tree once the row of the node is in view, since the host gives it
  nowhere (SPEC-0005, P17, P18). Their metadata are those of the host, with
  the owners that the tree holds as links to their nodes and the others as
  text, and the namespace as the namespace badge, whose click sets the global
  filter of namespaces to it and changes nothing of a view of one Cluster, each
  where the host puts it, since the host would link both to its own details
  (SPEC-0004, P32; SPEC-0005, P5, P17).
- **An address for the details.** The page of a kind has the parameter
  `details`, `<namespace>/<name>` of the object whose details are open, or its
  `<name>` alone for a kind that has no namespace, as ExtensionConfig
  (SPEC-0001, "R1. The surface"). Any view opens the details of an object by
  navigating to the page of its kind with it (SPEC-0004, P6). The objects of a
  Cluster other than the Cluster have the address of their node in the tree of
  their Cluster, each object one row, until a view of M2 gives their kind a
  page of its own, whose spec says where its references go (SPEC-0005, P2). The
  Machines have the page of their kind, `machines`, and its parameter
  `details`: the references to a Machine from the details of a Cluster, a
  Machine among its parts and one named in a message that the view read, open
  it at its details on that page, as any kind with a page is opened, with a
  button beside the Machine of a part that keeps its node in the tree; the tree
  keeps its nodes, so that inside its page, and in the details of its root, the
  same references select the node of the Machine (SPEC-0008, "Changes to the
  approved specs"; SPEC-0005, P5). The details of a Machine are one content in
  the three places where they open, over the list of its page, in the panel in
  the details of the host and in the details of its node in the tree, which
  keeps its own metadata and its own section Place; the links differ, and the
  events, which the panel leaves to the host ("The details of the host").
  From the first two, the Cluster opens its details, an owner that is a
  MachineSet its own on the page of the MachineSets (SPEC-0009, P11), and so do
  one that is a MachinePool (SPEC-0010, P14) and one that is a control plane, of
  any provider (SPEC-0011, P11), each on the page of its kind; an owner whose
  kind is none of these, as the Cluster of a stand-alone Machine, and a
  KubeadmConfig open the tree of the Cluster at their node, a bootstrap object
  of another provider and the infrastructure machine are links to the details of
  the host, and a name in a message is text, but for that of the MachineSet or
  of the control plane that owns the Machine, when the view read it, which opens
  its details; from the third, each selects a node of the tree, a KubeadmConfig
  always, the other objects where the tree holds them, and otherwise a link to
  the details of the host, or text with why for one that the tree did not read
  (SPEC-0008, P1, "Notes and deviations"). A Machine opened by its address in a
  namespace that the page does not read, or reads without following it, is read
  through stores of its own, as a view of one Cluster is (SPEC-0008, P7;
  SPEC-0004, P31). The MachineDeployments have the page of their kind,
  `machine-deployments`, and its parameter `details`, and their details are one
  content in the same three places, read outside the namespaces of the page the
  same way (SPEC-0009, P7, P13). From the page and from the panel, the Cluster
  opens its details, a MachineSet of the section Rollout, or one that a message
  names and the view read, its own on the page of the MachineSets,
  `machine-sets`, and a KubeadmConfigTemplate the tree of the Cluster at its
  node; the infrastructure machine template and a bootstrap template of another
  provider are links to the details of the host, and any other owner and any
  other name in a message are text; in the tree each selects its node, where the
  tree holds it (SPEC-0009, P11, P12, "Notes and deviations"). The references to
  a MachineDeployment from the details of a Cluster and from the overview keep
  opening its node in the tree (SPEC-0009, P11). The MachineSets have the page
  of their kind, `machine-sets`, and its parameter `details`, and their details
  are one content in the same three places, read outside the namespaces of the
  page the same way (SPEC-0009, P7, P13). From the page and from the panel, the
  MachineDeployment that controls a MachineSet opens its details on the page
  `machine-deployments`, when the view read it, from the sections Place,
  Replicas and Template, and, on the page, from the owners in the metadata; so
  does a MachineDeployment that a message names and the view read. The Cluster
  and the two templates of a MachineSet open what those of a MachineDeployment
  do, and any other owner and any other name in a message are text; in the tree
  each selects its node, where the tree holds it (SPEC-0009, P11, P12). In its
  list, the name of a MachineDeployment opens the details of that
  MachineDeployment on the page `machine-deployments`, through the parameter
  `details` of that page, and the references to a MachineSet from the details of
  a Cluster keep opening its node in the tree (SPEC-0009, P11). The MachinePools
  have the page of their kind, `machine-pools`, and its parameter `details`, and
  their details are one content in the same three places, read outside the
  namespaces of the page the same way (SPEC-0010, P1, "The reads"). From the
  page and from the panel, the Cluster opens its details, a Machine among the
  issues of the health its own on their page, the count of the Machines the page
  of the Machines with the filter by the pool, a KubeadmConfig the tree of the
  Cluster at its node, a bootstrap config of another provider and the
  infrastructure pool are links to the details of the host, and a name in a
  message is text, but for that of a MachinePool that the view read, which opens
  its own details on this page; in the tree each selects its node, where the
  tree holds it, and the count is text (SPEC-0010, P9, P11, P14, "Notes and
  deviations"). A reference to a MachinePool from the details of a Machine, its
  owner, opens the details of the pool on that page; those from the details of a
  Cluster open its node in the tree of the Cluster, as the maintainer decided on
  2026-11-26, and those inside the tree select it (SPEC-0010, P14; SPEC-0005,
  P5). The ClusterClasses have the page of their kind, `cluster-classes`, and
  its parameter `details`, and their details are one content in the same three
  places, read outside the namespaces of the page the same way (SPEC-0012, P7,
  P14). The ClusterClass of a row of the page of the Clusters is a button that
  opens them, whether or not that page read the class, since a Cluster can name
  a class of a namespace that the filter does not select: it departs from the
  rule of a link to an object that the view read (SPEC-0004, P18), and the
  details say when the class is not there or could not be read. The reference to
  a class from the details of a Cluster keeps opening its node in the tree
  (SPEC-0012, P9). From the page and from the panel, the count of the Clusters
  opens the page of the Clusters with the filter by the class, and a Cluster
  named beside a reason its own details; in the tree the count is text, and no
  Cluster is named. A template of a provider that a class names is a link to the
  details of the host from the page and from the panel, and in the tree a button
  to its node where the tree holds it, and text with why otherwise. A
  KubeadmControlPlaneTemplate that a class names is, from the page and from the
  panel, a button that opens its details on the page of the control planes,
  labelled "Open KubeadmControlPlaneTemplate <name>": no view lists the kind, so
  the button departs from the rule of a link to an object that the view read, as
  the one to a class does, and the details say when the template is not there or
  could not be read. A KubeadmConfigTemplate is text there, with "It has no view
  of its own: the tree of a Cluster shows the templates that the parts of that
  Cluster name." (SPEC-0014, P9), and in the tree the two are text, but for one
  that the tree holds. Neither ever opens the details of the host (SPEC-0012,
  P8, "Notes and deviations"). The parameter `details` of the page of the
  control planes, `control-planes`, names the kind too,
  `<group>/<Kind>/<namespace>/<name>`, since the rows of the page are of several
  kinds, and two of them in one namespace can share a name (SPEC-0011, P7). Its
  details are, for a control plane of any provider, the metadata of the host,
  its sections and the events. Those of a KubeadmControlPlane are one content in
  three places, over the list, in the panel in the details of the host and in
  the details of its node in the tree, and are read outside the namespaces of
  the page as those of a Machine are (SPEC-0011, P15). Those of a control plane
  of another provider are one content in two places, over the list and in the
  details of its node in the tree, since the extension registers no panel for a
  kind that it knows only at run time, and are read outside the namespaces of
  the page too, the Clusters first (SPEC-0011, P14, P15). The kind of the
  address can also be KubeadmControlPlaneTemplate, which has no list and no
  entry of the sidebar: its details are read by its name each time they open,
  whatever namespaces the filter selects, and are not followed; they have the
  metadata of the host, its sections and the events. The ClusterClass among its
  owners is a button, labelled "Open ClusterClass <name>", which opens the
  details of that class in the namespace of the template; any other owner is
  text, and with no such owner no class is looked for. No row of the list takes
  the focus when these details close (SPEC-0011, P13, P15, "Notes and
  deviations"; SPEC-0012, P9). From the page and from the panel, the template
  that a KubeadmControlPlane was made from opens its details on the page of the
  control planes, when it is a KubeadmControlPlaneTemplate and the view knows
  the class of the Cluster, whose namespace is that of the template (SPEC-0011,
  P13); the Cluster of a KubeadmControlPlane, in its row, among the owners and
  beside who sets the replicas, opens its details, the template of the
  infrastructure machines is a link to the details of the host, the count of its
  Machines opens the page of the Machines with the filter by the control plane,
  and the name of a member, in the Members, in the Rollout, in the Remediation
  and in the Certificates, and that of a Machine in a message, when the view
  read it, the details of that Machine on their page; every other name in a
  message is text. In the tree the Cluster beside who sets the replicas, the
  template, a member and a name in a message each select their node, where the
  tree holds it, and the count is text. The button of a member has the label
  "Open Machine <name>" in each place (SPEC-0011, P5, P8, P10, P11, P12,
  "Keyboard and focus", "Notes and deviations"). From the page of the Machines
  and from its panel, the control plane that owns a Machine opens its details on
  the page of the control planes; inside the tree it selects its node, and from
  the details of a Cluster its control plane keeps opening where it does
  (SPEC-0011, P11). A value that names no object has a state of its own, and
  reads nothing; whether a value of the right form names a control plane of
  another provider, the details say once the Clusters of its namespace are read,
  by the page or by their own stores, since they alone tell it. The parameter
  `details` of the page of the health checks, `machine-health-checks`, is
  `<namespace>/<name>` of a MachineHealthCheck, whose details are one content in
  the same three places as those of a Machine, read outside the namespaces of
  the page the same way (SPEC-0013, P1, P6, P13). From the page and from the
  panel, the Cluster opens its details, each Machine that they name and the view
  read, one in a message among them, its own on their page, the number of the
  targets and "and <n> more" the page of the Machines with the filter by the
  check, and another check that watches a target its own details; the template
  and the request of an external remediation are text in every place, as is any
  other name in a message. In the tree the row Watched holds the links to the
  nodes of the targets, a Machine, another check and a name in a message each
  select their node, where the tree holds it, and are text with why otherwise,
  and no button opens a page. From the details of a Machine, each check that
  watches it opens its details on this page (SPEC-0013, P6, P7, P12). The
  parameter `details` of the page of the drain rules, `machine-drain-rules`, is
  `<namespace>/<name>` of a MachineDrainRule, whose details are one content in
  two places, the drawer of the page and the panel in the details of the host,
  and in no tree, since a rule is of no one Cluster. From both, the Clusters
  open their details, the number of the Machines opens their page with the
  filter by the rule, and a rule tried before this one opens its own details;
  from the details of a Machine, each rule that applies to it opens here
  (SPEC-0013, P1, P10, P12, P13). The
  parameter `details` of the page of the ClusterResourceSets,
  `cluster-resource-sets`, is `<namespace>/<name>` of a ClusterResourceSet,
  whose details are one content in the same three places, read outside the
  namespaces of the page as those of a Machine are (SPEC-0014, "The details of a
  ClusterResourceSet", P4). From the page and from the panel, the name of a
  Cluster of its table opens the details of that Cluster, and "tree" beside it
  the node of the set in the tree of that Cluster; a Cluster that was not read
  or is not there is text with why, and has no "tree". In the
  tree the name of the Cluster selects the root, and there is no "tree". A
  resource is text in every place (SPEC-0014, P5, P8). The parameter
  `details` of the page of the IP addresses, `ip-addresses`, is
  `<namespace>/<name>` of an IPAddressClaim or `address/<namespace>/<name>` of
  an IPAddress, which has no page: the number of the parts tells the two apart,
  so `address/<name>` is a claim of the namespace `address`. The details of each
  are one content over the list and in the panel in the details of the host,
  read outside the namespaces of the page as those of a Machine are; the tree
  shares their sections Pool and Address alone. From the page and from the
  panel, a claim opens the details of its address and an address those of its
  claim, both on that page, the Cluster its details, and the Machine its own on
  the page of the Machines; the pool, and the owner of a claim that is of a
  provider, are links to the details of the host. In the tree the address of a
  claim selects its node (SPEC-0015, "Two pages", P7, P13). On the page, the
  Address of a row and each address of the notice over the list open the details
  of that IPAddress, and take the focus back when they close (SPEC-0015, P2,
  P9). The parameter `details` of the page of the runtime extensions,
  `runtime-extensions`, its only one, is the `<name>` of an ExtensionConfig,
  which has no namespace. Its details are one content over the list and in the
  panel in the details of the host, which leaves the metadata and the events to
  the host; the tree has no node of the kind. A ClusterClass of "Used by" opens
  its own details on the page of the ClusterClasses, and the handler of the
  upgrade plan of a class opens those of the extension from every place where
  the details of the class are, the tree among them, since an extension is no
  node of it. That link shows with no read of the extension, so it departs from
  the rule of a link to an object that the view read (SPEC-0004, P18), and the
  details that it opens say when there is none (SPEC-0015, P13, "Notes and
  deviations"). The parameter `details` of the page of the providers,
  `providers`, is the manifest label of a provider, as `infrastructure-docker`,
  its only parameter: any text is a label, so none is refused, and one that no
  row holds is not found. Its details are the Summary with the Status section of
  each object of the operator, then Controller, Install and upgrade once for
  each object of the operator, Inventory, Kinds and Clusters, with no metadata
  of the host and no events, since a provider is no one object (SPEC-0016, "The
  details", "Scope"; SPEC-0017, "Scope"). A section with nothing to show says
  why in its place, Clusters after its "0" or "N/A"; Install and upgrade is
  there for an object of the operator alone.
- **The doors to a provider.** The title of the part "Providers" of an overview
  opens the page of the providers; the label of a row of that part, and a click
  on the row, open the details of the provider there. The cause Controller not
  available has beside it, in the details of every kind that shows it, in the
  panels and in the details of a node of a tree, the link "Open the provider",
  to the same details: beside the cause and not in its tooltip, since a tooltip
  takes no click, so a cell of a list has none. It and the handler of the
  upgrade plan of a ClusterClass are the links of the details of a node that
  open another page of the extension, since a provider and an ExtensionConfig
  are no nodes of a tree (SPEC-0009, P10; SPEC-0015, P13). In the details of a
  provider, a Cluster that it serves opens its details on the page of the
  Clusters, the core has "Every Cluster", to that page with no parameter, and a
  kind that a page of the extension lists opens that page with no parameter;
  another kind is text (SPEC-0016, P8, P14).
- **The Machines of one Cluster.** The page of the Machines takes a second
  parameter, `cluster`, `<namespace>/<name>` of a Cluster, and then lists the
  Machines of that Cluster alone, counted in its header, under a chip after the
  namespace filter of the host. The chip is a button: a click, or Enter or
  Space on it, removes it and clears the parameter, and the focus that it held
  goes to the search of the list. The filter is in the address, so the history
  of the frame keeps it, as it keeps the filter of the overview; it changes no
  store of the layout; and a view that opens the page passes no parameter with
  an empty value. The details of a Cluster open the page with it from the row
  "List" of their workers, and from that of their control plane where the filter
  by owner would not hold the Machines counted; the tree does not, since it
  shows the Machines of its Cluster. The search of the list matches the Cluster
  column too, so the chip is the shape of the address, not the only way
  (SPEC-0008, P2, P3). The pages of the
  MachineDeployments and of the MachineSets take the same parameter by the same
  rules, each for the objects of its kind of one Cluster, with the same chip;
  the details of a Cluster open each from the row "List" of its workers, and
  the tree does not (SPEC-0009, P5). The page of the
  MachinePools takes the same parameter by the same rules, for the
  MachinePools of one Cluster, with the same chip, and the details of a Cluster
  open it from the row "List" of the workers (SPEC-0010, "The page and its
  sidebar entry"). The page of the health checks takes it by the same rules, for
  the MachineHealthChecks of one Cluster, with the same chip, and the details of
  a Cluster open it from the row "List" of the workers (SPEC-0013, P3, P12). The
  page of the drain rules takes it too, with the same chip, for the rules that
  can apply to a Machine of that Cluster: those of its namespace that select
  every Machine, or that have an entry whose `clusterSelector` matches its
  labels, or is absent or empty, and those with a selector that is not valid,
  which fail every drain there; the details of a Cluster open it from the same
  row (SPEC-0013, P3, P12). The
  page of the ClusterResourceSets takes it too, with the same chip,
  for the sets of that Cluster: those that reach it and those whose resources a
  binding of the Cluster records, the sets of the node Add-ons of its tree; the
  details of a Cluster open it from their section Add-ons, and the tree does not
  (SPEC-0014, P3). The page of the IP addresses takes it too, with the same
  chip, for the claims whose field `spec.clusterName`, or else whose label
  `cluster.x-k8s.io/cluster-name`, names the Cluster; the details of a Cluster
  open it from the row "List" of the workers, and the tree does not (SPEC-0015,
  P1, P5, P13).
  The page of the control planes takes it by the same rules, with the same chip,
  for the control plane of one Cluster. The Cluster of a control plane is that
  of its row, the first by name of those that name it in `spec.controlPlaneRef`,
  whatever its label says: under the filter by another Cluster that names it
  too, the list is empty. No view opens the page with it, since a Cluster names
  one control plane, and a door would open a list of one row: its reference in
  the details of the Cluster opens the node of a KubeadmControlPlane in the
  tree, and, for a control plane of another provider, the details of the host
  (SPEC-0011, P2, "The page and its sidebar entry"; SPEC-0001, A6).
- **The Clusters of a ClusterClass.** The page of the Clusters takes a second
  parameter, `class`, `<namespace>/<name>` of a ClusterClass, and then lists the
  Clusters that name that class alone, counted in its header, by the rules of
  the filter by Cluster of the page of the Machines: its chip, the history, the
  focus after its removal, no store of the layout changed. A Cluster is of a
  class by its own reference, whose namespace is that of the Cluster when it
  names none, whether or not the page read the class. The count of the Clusters
  opens the page with it from the list of the ClusterClasses and from the
  details of a class, but for those in the tree. The overview, which has a list
  of the Clusters too, does not take it (SPEC-0012, P4, P7).
- **The Machines of one owner.** The page of the Machines takes a third
  parameter, `owner`, `<group>/<Kind>/<namespace>/<name>`, and then lists the
  Machines that this object controls, by their owner references and never by a
  label, by the rules of the filter by Cluster: its chip, after that of the
  Cluster, clears it alone, and with both filters a Machine shows when both
  hold. The kinds that it takes are a list, the MachineDeployment, the
  MachineSet and the MachinePool of `cluster.x-k8s.io` and the
  KubeadmControlPlane of `controlplane.cluster.x-k8s.io`, and, beside it, the
  control planes of the other providers that the Clusters read name. The
  Machines of a MachineDeployment are those that the MachineSets that it
  controls control, found by the owner references of both. A kind that is on
  neither is refused at once when it is of the group `cluster.x-k8s.io`, and
  otherwise only once the Clusters of the namespace of the value are read, since
  they alone tell whether it is a control plane. The count of the Machines in
  the details of a MachineDeployment, of each MachineSet of its section Rollout,
  of a MachineSet, of a pool or of a KubeadmControlPlane opens the page with it
  and with no other parameter, so that the filter by Cluster and the details
  that were open there go (SPEC-0009, P10; SPEC-0010, P3, P9; SPEC-0011, P10,
  P11).
- **The Machines of one health check.** The page of the Machines takes a fourth
  parameter, `health-check`, `<namespace>/<name>` of a MachineHealthCheck, and
  then lists the targets of that check, the Machines that its `status.targets`
  names, whatever its selector selects, by the rules of the filter by owner: a
  chip of its own clears it alone, and a Machine shows when every filter that is
  set holds. The number of the targets in the details of a check, on its page
  and in its panel, opens the page with it and with no other parameter
  (SPEC-0013, P4, P8, P12).
- **The Machines of one drain rule.** The page of the Machines takes a fifth
  parameter, `drain-rule`, `<namespace>/<name>` of a MachineDrainRule, and then
  lists the Machines that the rule applies to, by the labels of each and by
  those of its Cluster, by the rules of the filter by health check, with a chip
  of its own. The number of the Machines in the list of the rules and in the
  details of one opens the page with it and with no other parameter (SPEC-0013,
  P8, P10, P12).
- **The overview.** A page of its own, `overview`, titled "Management Cluster",
  with two parameters: `details`, as a page of a kind has it, for the details of
  a Cluster over the overview, and `show`, what its list shows, one value of a
  closed form, empty for the Clusters that need a look. A filter that the user
  chooses adds an entry to the history of the frame, so that Back gives the list
  of before; a value of another form shows the Clusters that need a look, under
  the value as written; a view that opens the overview passes no parameter with
  an empty value (SPEC-0006, P2).
- **The details of the host.** The same content is the panel of the extension in
  the details of the host, at priority 250, so its order is 50: after the
  metadata of the host, without them, and before the custom resource section of
  the host and its events (SPEC-0004, P16). It has neither the section Events
  nor the line of the newest Warning, since that section of the host shows the
  events of the same object (SPEC-0017, P7). It shows its object from the stores
  that the view reads, beside the objects that its model takes, and not the one
  that the host hands it, which from Freelens 2.2.0 on follows its object by a
  watch of its own, and no other object (SPEC-0004, P16, P31, "Notes and
  deviations").
- **Between the objects of a Cluster.** A link opens the view of the extension
  for the kind of its target, at its details, when the extension has one; for an
  object of a provider, the details of the host, over those of the extension,
  which stay open under them (SPEC-0001, A6; SPEC-0004, P18). Both are a drawer
  of the host: one Escape closes both, and the close icon of the details of the
  host closes them alone. Over a list, after that Escape the focus goes back to
  the name that opened the details of the extension, which give it back once
  both have closed, whatever their order (SPEC-0028, P17). In the details of a
  Cluster, the references to its KubeadmControlPlane, its MachineDeployments,
  its MachinePools and its
  ClusterClass, which the maintainer decided on 2026-11-25 to keep as plain text
  until SPEC-0005 gave them details of the extension (SPEC-0004, P18), open the
  tree of that Cluster at their node, with its details, as the maintainer
  decided on 2026-11-26 (SPEC-0005, P5). So do, as SPEC-0005 proposes, the
  MachineSets among the parts, every name in a message that names an object of
  Cluster API of the Cluster that the view read, MachineDeployments and
  MachinePools included, and the owners in the metadata that the tree holds
  (SPEC-0005, P5). A Machine is the exception, since its kind has a page: among
  the parts or named in a message, it opens its details on the page of the
  Machines, and a Machine among the parts keeps a button to its node in the
  tree beside its name ("An address for the details"; SPEC-0008, "Changes to
  the approved specs"). A MachineDeployment and a MachineSet have a page of
  their kind too, and inside a view of one Cluster a reference to either keeps
  opening its node; from the list of the MachineSets, the MachineDeployment of a
  row opens its details on its page, and from the details of a
  MachineDeployment, over its list or in the panel, so does each MachineSet of
  its section Rollout, and from those of a MachineSet, in the same two places,
  the MachineDeployment that controls it, and from those of a Machine, in the
  same two places, the MachineSet that owns it (SPEC-0009, P11). A control plane
  has a page too: a reference to one from the page of another kind, or from the
  panel of that kind, opens its details there, also for a control plane of
  another provider, whose details carry the link to those of the host, while the
  views of one Cluster, its details and its tree, keep what they do (SPEC-0011,
  P11).
  In the details of a Cluster, its infrastructure cluster and a control plane of
  a provider keep the link to the details of the host, which SPEC-0001, A6 gives
  an object of a provider; in the tree, their node opens the details of the
  extension, which carry that link (SPEC-0005, P5). An owner that the tree does
  not hold stays text, its kind and its name: one of Cluster API, whose details
  of the host hold their menu (SPEC-0001, A7), and one of a provider whose kind
  the tree does not read, such as the IPAM pool that owns an IPAddress, whose
  link is in the section Pool of the same details (SPEC-0015, P7); the namespace
  stays the namespace badge
  (SPEC-0004, P32). A KubeadmConfig, the bootstrap object of a Machine or of a
  MachinePool, opens its node in the tree of its Cluster from every view, and
  never the details of the host, as the maintainer decided on 2026-12-08;
  SPEC-0014 gives the kind no page (SPEC-0014, P9). Those details hold its edit,
  its delete and its whole content, the join tokens among it, and the list of
  the kind returns them in clear, so the tree, which has listed the kind since
  M1, is the one view that lists it (SPEC-0005, P5, P6; SPEC-0001, A7, R3.36). A
  Cluster that names a KubeadmConfig as its control plane or as its
  infrastructure cluster, which Cluster API never writes, makes no view list
  the kind: the row says "Not read." with why, decided while implementing
  under the delegation for M2 (SPEC-0004, "Safety", "Notes and deviations").
  The link needs no read of the
  KubeadmConfig: the reference gives its kind and its name, and the Machine or
  the MachinePool its namespace and its Cluster;
  while the view does not know that Cluster, it is text with why, decided while
  implementing under the delegation for M2 (SPEC-0008, "Notes and
  deviations"). The KubeadmConfigTemplate that a MachineDeployment or a
  MachineSet names follows the same rule, as SPEC-0009 proposes, since the list
  of its kind returns, in clear, the content of the files that the spec of each
  holds (SPEC-0009, P11, P12). A bootstrap object of another provider and every
  infrastructure object keep the rule above (SPEC-0008, P8; SPEC-0004, P18).
  Inside the page of the tree, a link to an object of the Cluster selects its
  node and opens its details there; an address of an object whose kind the
  tree could not read opens details that say that it is not read, with the
  reason and the notice of its kind, decided while implementing under the
  delegation for M2 (SPEC-0008, "Notes and deviations"). A name in a message
  opens something only when the view read its target (SPEC-0004, P18).
  Nothing of the extension opens the details of the host, with their menu, for
  an object of Cluster API or for a Namespace (SPEC-0001, A7). A click on a
  link stops at the link, so that a row does not open its details as well.
  The view of one Cluster reads its objects in its namespace, whatever
  namespaces the filter selects (SPEC-0001, A13; SPEC-0004, P31), and the tree
  reads its ClusterClass in the namespace that its reference names (SPEC-0005,
  P6).
- **To another cluster.** The name of the Node of a Machine, in its section
  Node, and each name in the section Nodes of a MachinePool, in the page, in the
  panel and in the tree, open the Node in its workload cluster; the section
  "Cluster API" in the details of the host for a Node, after its metadata, opens
  its Machine or its MachinePool in the management cluster (SPEC-0023). It
  can leave the cluster of the frame, so it is not among the links above:
  - The name is a button in the style of the text buttons beside it, `NodeDoor`,
    and not the `TextButton` of the other links: it carries no
    `data-capi-opens`, since what it opens is known only after the click. It is
    never disabled. It is text where there is nothing to open: a Node with the
    mark Gone, and a name that is no DNS name. A row of a list, a row of the
    tree and the members of a control plane keep the name as text.
  - Its tooltip, on hover and on focus, and its description for a screen reader
    say before the click where it looks: "Opens this Node in <cluster>.", with
    ", which is not connected yet" when it is not, or "Looks for this Node in
    the connected clusters of Freelens, and opens it there."
  - Under the name stands one line, a live region, empty until a press: where it
    looks while it looks, with `aria-busy` on the button, which keeps the focus
    and ignores a second press, while a press on another name drops that search
    and its line; then why nothing opened. It stays until the next press or
    until the details close. After the window has moved, the same words are a
    notification.
  - A cluster that this extension added and that is not connected is connected
    only by "Connect and open", a button under that line. It is no action of
    "Actions": nothing is written, so there is no dialog.
  - Several clusters whose Machine matches one Node are offered under the line,
    a button for each, and none opens by itself. These buttons are outside the
    live region, whose text is the words alone; a press takes them away and
    gives the focus back to the name.
  - In a cluster that manages itself the window stays, and the details open in
    the same frame. A Node opens in the details of the host, over the page that
    is there; a Machine and a MachinePool on the page of their kind.

## Links to the objects of providers

- A reference of the contract, group, kind and name, is resolved to the
  version that the contract label of the definition of its kind gives, with
  the parser of SPEC-0003, and to the plural of that definition (SPEC-0001,
  A2; SPEC-0003, "Contract label"). The definition comes from the store of
  definitions of the host when it holds it, and otherwise from a GET of that
  one definition by its name (SPEC-0004, P3). The kind of an IPAM pool alone may
  have a definition with no contract label, which the contract of its provider
  does not ask for: its version is then the one that the definition stores, when
  it is served, else the served version of the highest priority (SPEC-0015, P4).
- The pool of an IPAddressClaim, or of an IPAddress, is such a link on the page
  of the IP addresses, in their details and in the panels, its text the kind and
  the name, its group first in the tooltip of the list, and in the details on a
  line under it. A pool whose kind has no namespace is a link by its definition
  alone, and the tooltip says so: "Its kind has no namespace: the link rests on
  its definition, and this view does not read the pool." One whose reference
  names no group is text, with "Its reference names no API group, and so no
  kind."; one that names a kind of Cluster API is text, with "It names a kind of
  Cluster API, which is no pool: this view does not read it."; and one that is
  not there is text, with "Pool <name> not found" (SPEC-0015, P4, "Notes and
  deviations"). In the tree the pool is no node, and a link by its definition
  alone whatever the scope of its kind, as its tooltip says, so that it never
  reads "not found" there; where the definition gives no link, it is text with
  why (SPEC-0015, P7).
- The link opens the details of the host for the object at that version, when
  the object is in the store that the view read (SPEC-0001, A6): in the details
  of a Cluster, of a Machine, of a MachinePool and of a KubeadmControlPlane,
  from their references, in those of an IPAddressClaim and of an IPAddress, from
  the pool, in those of a MachineDeployment and of a MachineSet,
  from the infrastructure machine template and the bootstrap template of their
  section Template (SPEC-0009, P11, P12), in those of a ClusterClass, from the
  templates that it names, and in the tree, from the details of the node
  (SPEC-0005, P5). The reference of a class to a template carries its version,
  so it is resolved with no definition, by the API that the host registered for
  the kind at that version; where there is none, the template is text, with "the
  host has no API for <apiVersion>" (SPEC-0012, P13). A KubeadmConfig, and the
  KubeadmConfigTemplate that a MachineDeployment or a MachineSet names, have no
  such link: every view opens them at their node in the tree ("Navigation",
  "Between the objects of a Cluster"). A version is never guessed, and never
  `v1`, which the link helper of the host would assume (SPEC-0001, R7.19).
- A reference that cannot be resolved is text, `Kind name`, with its group in
  its tooltip, and the tooltip and the details say why: its definition cannot
  be read, with the permission it takes, `get` on that definition
  (SPEC-0001, R6.5); its definition names no version that the parser knows
  (SPEC-0003, P26); the cluster serves no such kind; or the object does not
  exist.

## The tenant of a KamajiControlPlane

The TenantControlPlane of Kamaji is the one kind of another project that the
extension reads, by the exception to SPEC-0001, A2 and A3 that the maintainer
decided on 2026-11-26 for that kind alone: at
`kamaji.clastix.io/v1alpha1`, its name, its namespace and its owner
references, only while the Kamaji extension of the organization is enabled,
and never its Secrets (SPEC-0028, P16). It is no rule for another kind or
another project, which would need a decision of its own.

- The tenant of a KamajiControlPlane is found as the provider makes it: by its
  name, its namespace and its owner reference with the flag of controller, the
  name alone never enough (SPEC-0028, P14).
- Its row Tenant is one, in every place that shows it: in the section Control
  plane of the details of a Cluster, and in the Place of the details of the
  KamajiControlPlane, over the list of the control planes and in the tree. No
  cell of a list shows it, so on the page of the control planes its kind is the
  last that the budget of the watches follows, and a read of it that failed says
  over the list "Until they can be read, the details of a KamajiControlPlane of
  those namespaces show its tenant as text, with the reason." (SPEC-0011, P14,
  P15; SPEC-0028, P17).
- It is read, and linked, only while the Kamaji extension is enabled, as
  `Common.App.getEnabledExtensions()` of the extension API says, read in an
  observer so that the view follows the extension enabled, disabled or
  uninstalled with no reload: no page of the documents of the extension API
  describes a way to know it, and that member is the least fragile one that the
  API gives (SPEC-0028, P15, P16). Whether the cluster serves the kind comes
  from the store of definitions of the host, or, for a user who may not list the
  definitions, from the APIs that the host registers from the discovery of the
  cluster, with no request, and no definition of Kamaji is read by its name
  (SPEC-0028, P16, P17).
- The link opens the details of the host for the tenant, where the Kamaji
  extension registers its panel, over the details of the extension, as the
  link to an object of a provider does (SPEC-0028, P17). While the Kamaji
  extension is not enabled, the tenant is text that says which extension shows
  it, with the name of its package in the text itself, and nothing of its kind
  is read, so that no permission is asked for it and no refusal of it is
  shown; no text says that the cluster serves no TenantControlPlane before the
  host knows the kinds that it serves (SPEC-0028, P16, P17).
- The tenant of a KamajiControlPlane whose deployment names a cluster of its
  own is text that says so, and no tenant is looked for, whatever the view
  reads of its namespace; nothing under that field is read, never the Secret
  of the kubeconfig that names that cluster (SPEC-0001, A3; SPEC-0028, P14,
  P17).

## The controllers of the providers

Every view of the extension gives the status model `controllers`, the
availability of the controller of each provider. The maintainer decided on
2026-11-29, for the overview, that it reads the Deployments that carry the
label of a provider, and of them the label and their availability alone, to
say whether the controller of a provider installed by `clusterctl` runs; that
nothing of the template of their Pods is shown or kept; and that a user who
may not read them sees "Not known" with the permission that it needs. The
maintainer decided on 2026-11-30 that every view also reads the Deployments of
the providers through the same read, so that the mark Controller not available
reads the same on every view; that the Deployments come first is what
SPEC-0006, P10 proposes. It is an exception to SPEC-0001, A2 and A3 for the
Deployments that carry the label of a provider, and for those alone, and no rule
for another kind of Kubernetes, which would need a decision of its own. The rest
of this section is what SPEC-0006 proposes in P3, P10 and P20, but where a line
says that it was decided under the delegation of the maintainer for M1, with its
date, for the maintainer to see at the review of the milestone.

- **What is read.** Over the whole cluster, whatever namespaces the filter
  selects, and after a refusal there in the namespaces that the user may read
  (below): the Deployments that carry the label `cluster.x-k8s.io/provider`,
  and the objects of the seven kinds of the operator; an overview and the page
  of the providers add the `Provider` of `clusterctl` (SPEC-0016, P13). The list
  of the Deployments carries the label
  selector through the getter `query` of a store of the extension's own class,
  and their watch through an own property `getWatchUrl`, set on the object of
  their API once it is built, that calls the one of the host with the
  selector; never through a method of a class that extends the `KubeApi` of
  the extension API, which the host never calls, since that `KubeApi` returns
  an object of the class of the host. No view lists or watches every
  Deployment, as decided under the delegation for M1 on 2026-11-30, and a
  Deployment that carries no label of a provider never reaches a store of the
  extension (SPEC-0006, P3, H13, H15). Where the cluster refuses a load over
  the whole cluster, a second load of the same store, with the same selector
  and the same fields, reads the namespaces that the user may read, the
  accessible namespaces where they are set, else those of the filter, and is
  followed in each, so that no user loses a mark that the page of the
  Clusters gave before, as decided under the delegation for M1 on 2026-11-30
  and 2026-12-01; with every namespace selected the host would read over the
  whole cluster again, and no second load is made (SPEC-0006, P3).
- **What is kept, read and shown of a Deployment.** Kept: its name, its
  namespace, its `uid`, its `resourceVersion`, its `selfLink` and its labels,
  and of its status the condition `Available` and the counts of its replicas.
  Read: the label of its provider and its availability. Shown: its name and
  its namespace, the provider and the availability, the name and the namespace
  being the identity of the object read, as decided under the delegation for
  M1 on 2026-11-30. Never its `spec`, the template of its Pods included, its
  annotations, one of which can hold that template, or a Pod (SPEC-0006, P3).
- **One read for the frame.** Its stores are the extension's own, never
  registered with the host, built with the first view that needs the read and
  let go by a microtask queued as the last view lets it go, so that the next
  page of a navigation, whose effect opens in the same run, finds it: a page
  and the read of one Cluster hold it, and the details over a page take the
  source of their page. No view builds a second one, and none reads the store
  of Deployments of the host (SPEC-0006, P20).
- **What the read covers.** Over the whole cluster in one request, where the
  frame knows more than one namespace and the user set no accessible
  namespaces; namespace by namespace, over the accessible namespaces that the
  user set for the cluster, or over the one namespace that the frame knows, as
  that of the kubeconfig of a user who may not list the namespaces; over
  none, where the frame knows none; or, after a refusal over the whole
  cluster, over the namespaces of the filter. A read that did not cover the
  whole cluster is never taken for one that did: what it did not cover is not
  known, never available. As the accessible namespaces change, what was read
  namespace by namespace, or in none, is read again in those of now; what was
  refused over the whole cluster follows the filter alone (SPEC-0006, P3).
- **The availability.** A Deployment is available while it writes `Available`
  `True` and at least one available replica in its status, an absent count
  being none; not available while it writes `Available` `False`, or `True`
  with no available replica, as one scaled to none does, the reason being
  that no replica runs; not known while it writes no `Available`, or another
  status of it. Decided under the delegation for M1 on 2026-11-30, inside the
  decision of 2026-11-29, which takes the availability from the status alone
  (SPEC-0006, P10). A provider is available while every one of its
  Deployments is, not available while one of them is not, and not known
  while none is not available and one is not known, as SPEC-0006, P10
  proposes.
- **The reason.** The availability of a controller that is not available
  carries its reason, the reason that the cluster wrote with the condition
  that says so, or that no replica runs, and so does the mark Controller not
  available, beside its provider and its time, so that its tooltip and the
  cause in the details say it (SPEC-0006, P10, P20; SPEC-0003, P24, as
  amended).
- **Which source wins.** The Deployments of a provider, then the `Ready` of its
  object of the operator, which copies the `Available` of the Deployment alone
  and keeps it while the operator is stopped, so that where the Deployments
  cannot be read a controller scaled to none reads available (SPEC-0006, P10).
- **While it loads.** Until the first loads of the Deployments and of the kinds
  of the operator have ended, `controllers` is not given. The rows of a list
  show at once, those of the overview once the first pass of the evaluation of
  its Machines has ended (SPEC-0006, P12), and their marks show the spinner of
  the host; a tree shows no row before those loads have ended, beside its own,
  since it computes its expansion once from its first results, as decided
  under the delegation for M1 on 2026-11-30. A refusal ends at once, or with
  the second load that follows it: no view waits for a read that was refused
  (SPEC-0006, P20, which amends SPEC-0005, P13).
- **Never a wrong mark.** A mark comes from what the read holds, an object of a
  provider read and not available, whether the host follows the read or not
  and whether it covered the whole cluster or some namespaces. Only a store of
  the read that was refused or that failed is held back, whole and alone: a
  kind of the operator alone, the other kinds and the Deployments still giving
  their controllers, as decided under the delegation for M1 on 2026-12-01; the
  model notes the controllers that it does not know, and marks nothing. The
  read knows a refusal from the handler of the failure of its load alone,
  whose cause is the answer of the cluster, never from the store or from the
  promise, which read loaded and empty (SPEC-0004, P25; SPEC-0006, P3, P20).
- **A read that is not followed.** Where the host reads a source over the
  whole cluster with no global watch, or where the watches of a source read
  namespace by namespace would pass the 25 of the read, the marks stay, and the
  views say that the controllers were read once, at that time, and are not
  followed, in the words and in the places of SPEC-0004, P34: over a list and
  over a tree, in the tooltip of the mark and in the details. The Deployments
  come first in those 25, then the kinds of the operator, whichever the cluster
  answers first. Such a source, and
  one held back, is read again when a view takes the read anew and at the
  refresh of the tree (SPEC-0006, P13, P20, "Notes and deviations").
- **Never a missing view.** That read gives no state to a page: a view whose
  read of the providers was refused draws whole, with its other marks.
- **Where a refusal is said.** In an overview, in the notice of the part of the
  providers, and on the page of the providers, whose rows come from this read,
  in the same notice over its table (SPEC-0016, P11), with the message of the
  answer, the permission and what a user
  may be granted. In the details of a Cluster and of a node of a tree, in one
  line after the notes of the model, with the message and the permission. No
  notice stands over any other list or over a tree for it: it takes no row there
  and changes
  no cell, and it is the standing state of a user whose rights stop at some
  namespaces. What a read did not cover is said in the same places, with the
  namespaces that it covered and the permission that covers the rest.
- **The mark.** The words and the tooltip of a mark of freshness in every view,
  the cause, its provider, its reason and when it began (SPEC-0004, P12;
  SPEC-0006, P10), and, from a read that is not followed, when it was read; it
  names no view.

## The states that are not the happy one

A page decides its state from the code of each answer, never from a text. The
adapters of its stores hand it the failures that the host reports with
`onLoadFailure`, of a load and of the reload that a store makes when its watch
cannot go on, after a 410 or after a 500 that repeats (SPEC-0004, P19), and the
end of the failure of such a reload, which the host tells only by taking the
error out of the `loadErrors` of the store (SPEC-0004, P25, "Notes and
deviations"). A refused read throws, through the client of the host, the
`Status` of Kubernetes itself, whose `code` is 403
(freelens:packages/utility-features/json-api/src/json-api.ts:458-462): that
is a refusal. Any other failure is failed, its text shown as its reason and
never read. The page states what the failures and the rows say, and the
message of each answer, shown and never read, says where, over the whole
cluster or in which namespace (SPEC-0004, P25). A kind that the cluster does
not serve has no API, which the page tells before it reads (SPEC-0004, P20).

The states of the reads are drawn in the place of the rows of the list layout,
when no row is listed, or above the layout when rows remain. The header of the
layout stays: the title, the filter of namespaces, which is the way to other
namespaces, the search, and the marks of the host. The states before the list
have no store to read yet: they are drawn in the place of the layout, under the
title of the page (SPEC-0004, P25). When a read failed and no row is listed, the
count of the header reads "not counted", next to the marks of the host
(SPEC-0004, P25). A kind that could not be read in some namespaces of a load is
given to no object of those namespaces, which read Unknown with a note, and a
refresh that failed is said as an event of the past, with its time, until a
later read of the kind ends with no failure (SPEC-0004, P25). A list that the
host reads once and does not follow, a page says from that `context` (SPEC-0004,
P34), and the kinds that it does not follow itself, past the budget of its
watches, from its own count (SPEC-0004, P19); what the host tells no one, as a
watch that the server refuses, a page cannot say, and SPEC-0004 lists it.

| State                         | What a view does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                       | The spinner of the list of the host, in the place of the rows, until the first load of a mount of the page has ended, and then while a load runs and no row is listed, never its empty list; in a list, the rows at once, those of the overview once the first pass of the evaluation of its Machines has ended (SPEC-0006, P12), and the spinner in the place of a mark that waits for the read of the controllers of the providers; in the details, the spinner in the place of a mark whose inputs still load; in a tree, the spinner in the place of the tree until the first load of every kind that it reads has ended, and the first loads of the read of the controllers of the providers, so that no row shows before its place is known (SPEC-0005, P13, P19; SPEC-0006, P20); on the page of the providers, in the place of the rows until the first loads of the whole read of the providers have ended, and then in the cells of Clusters alone while the Clusters or the Machines load (SPEC-0016, P13)                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Empty                         | The empty list of the host, after a load of the namespaces of the filter with no failure and no row, under the title of the page and the filter of namespaces, which say what was looked for; on the page of the providers, whose filter leaves out no row, a sentence that says what was looked for (SPEC-0016, "The states that are not the happy one")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Checking                      | That the view is checking whether the cluster serves Cluster API, while the host has not loaded its definitions (SPEC-0004, P20)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Not installed                 | That the cluster serves the kind of the page in no version, from its definitions or from its discovery (SPEC-0004, P20); an overview also says what it found: that `clusterctl init` or the Cluster API Operator installs Cluster API, whether the cluster serves the kinds of the operator, and the providers that the labels of its definitions name (SPEC-0006, P15); the page of the providers says it over the rows that those definitions give, here and for an older Cluster API, its reads not started (SPEC-0016, "The states that are not the happy one")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| An older Cluster API          | That the cluster serves the kind at `v1beta1` alone, which the extension does not read, and that `v1beta2` came with Cluster API v1.11 (SPEC-0004, P20); the page of the control planes tells this state, and the two before it, from the Clusters, and says in a notice over its list that the cluster serves the KubeadmControlPlanes at `v1beta1` alone (SPEC-0011, "The page and its sidebar entry")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Restricted                    | In the place of the rows, when every namespace of a load of the kind of the page is refused: the kind, the message of each answer, which says where, the permission it takes (SPEC-0001, R6.4), and that the filter selects the namespaces that the user may read; "not counted" in the place of the count; on the page of the control planes, whose rows are of several kinds, each kind that is refused, or that fails, is said so over the list while another gives a row (SPEC-0011, "The states that are not the happy one")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Partial                       | The list, and over it, above the layout, a notice for each kind that could not be read, or could not all be read: the message of each answer, what reads Unknown or is noted because of it, and the permission it takes; with no row, the notice in the place of the rows, and "not counted"; on the page of the providers, a notice over the table for each source of its rows, for the definitions, and for the Clusters and the Machines that it counts, with rows or without, a source refused everywhere among them, since another can still name a provider (SPEC-0016, P11)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Failed                        | In the place of the rows, when every namespace of a load failed, not all refused: that the kind could not be read, with the reason of each answer; after a refresh that failed with no row listed, that it could not be read again at its time, and why, which stands over the list, as Partial, while rows are listed; in a view of one Cluster, a refresh that failed is said as one, never as Failed or Restricted, which say the first load (SPEC-0005, P23)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Stale                         | What the host shows: the mark of a cluster that it cannot reach, with the rows that the store keeps meanwhile, and the mark of the failures of its loads and of the reloads of its watches; the rows that the store keeps after a reload of its watch that failed, under the words of a refresh that failed, as Partial or Failed say, a kind of the context being held back meanwhile; no copy of what was read (SPEC-0004, P26, "Notes and deviations"). A page with no list layout, as the tree, has no such mark, which the host draws in the header of its list layout alone (SPEC-0005, P19)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Not followed                  | Above the layout, with rows or without, as an event of the past with its time: that the host read the list once over the whole cluster and does not follow it, why, and which selection is read and watched namespace by namespace (SPEC-0004, P34); or, past the budget of the watches of the page, which kinds it read once, by their nouns, or that it read the list once, with the other kinds in a line, where its rows are among them, but on the page of the control planes, whose rows are of several kinds, each of those by its noun too (SPEC-0011, "Notes and deviations"), that more kinds in more namespaces than one page may watch are selected, and how many namespaces to select to have every kind followed (SPEC-0004, P19, "Notes and deviations"); or, over a list that is followed, which kinds the host read once over the whole cluster and does not follow, by their nouns, and why (SPEC-0004, P34, "Notes and deviations"); for the read of the controllers of the providers, over a list and over a tree, that the controllers were read once, over the whole cluster or past the share of that read in the watches, at that time, and are not followed, in one notice with that of the list where the list was read once over the whole cluster too, the marks kept and the time of the read in their tooltip (SPEC-0006, P20)                                                                              |
| The events of an object       | In their section of the details and nowhere else, so that every other part stays: the spinner until their list answers; that there is none, and why, only after a read with no failure; a refusal as a refusal, with the message of the cluster and the permission, and any other failure with its reason, neither ever in the words of no event; after a later read that failed, the rows that the section had, under its time and its reason; and, when the cluster refuses their watch, which the host tells no view and the read of the events sees itself, what the list gave, under its time, with the words that it is not followed, the message and the permission. Where the details keep their sections for an object that is gone, this one stays live, since the events outlive their object (SPEC-0017, P6, P14)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| The events of a tree          | In the column Events of the tree and in a notice above it, so that the nodes, their health, their activity and their counts stay as they are: the spinner in the cells of the objects until the list answers, which the tree never waits for; after a refusal or a failure, at the first load or at a later one, "Not read" in those cells, with the message in the tooltip, never "None", and the notice of a kind of the tree; and, when the cluster refuses the watch, what the list gave, under a notice with its time, the message and the permission. A row that is no object, an object of another namespace and a node that was not read say so in every one of these states (SPEC-0017, P10, P12)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Not found                     | In the details whose address names an object that is not in its namespace, once the page or the view itself has read it, or whose namespace cannot be read: which of the two, and, for the second, the permission it takes; for a provider, whose address names no namespace, that no provider of that label was found, with the notice of each source that was not read whole (SPEC-0016, "The states that are not the happy one")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| An address with no object     | In the details, that the value of the parameter `details` is neither `<namespace>/<name>` nor, for a kind that has no namespace, `<name>` alone, as written; on the page of the control planes, that it is not `<group>/<Kind>/<namespace>/<name>`, or that no Cluster of its namespace names that kind and name (SPEC-0011, P7); in the tree, that `cluster` names no Cluster, or `details` no node, as written (SPEC-0005, P2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| An object that cannot be read | In a tree, its row made from the reference that names it, or from the owner reference of an object that it owns: its kind and its name as text; "Not read", or "Not found" for an object that its namespace, which was read, does not hold, in its cells of Activity and Condition, never N/A; and in its cell Status the reason, in the words of SPEC-0004, with "Not read." and the message of each answer and the permission it takes in the tooltip; its details say the same. An object whose owner cannot be read sits under the row of that owner, made from its owner reference, which sits where an object read names the owner, as a control plane under the Cluster, and else under the node of its kind. A kind that cannot be read, a kind of a provider whose definition cannot be read included, is a node of its own under the root, named by the noun of the kind, which says the same, and, in its cell Status after the reason, for a kind whose objects name the kinds of the providers, the Machines, the MachineDeployments, the MachineSets, the MachinePools and the control planes, that the objects that only that kind names are not read either, and, for a kind of a provider whose definition cannot be read, that its objects are not shown, the whole text in its tooltip; an entry of a binding that cannot be read says "Not read", never that it is in no binding (SPEC-0004, P18; SPEC-0005, P7, P12) |
| A render error                | The error view of the host, in the place of the page, or of the details alone; in a tree, in the place of the tree, its header kept (SPEC-0005, P19); in an overview, in the place of the part that threw alone (SPEC-0006, P15)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

A refusal is never an empty list, and a kind that the cluster does not serve
is never a refusal.

## A tree of objects

The rules of a view that shows objects under the objects that hold them, as the
tree of a Cluster does (SPEC-0005):

- **The component.** The `Table` of the host, `selectable`, which draws the
  hover and the selected row as the host draws them and adds no checkbox, with
  virtual rows, one row for each node shown, every row of one line, so that the
  host draws only the rows that the window shows. The page, the element around
  the table, the `Table` and its virtual list form a chain of flexible boxes,
  each with `min-height: 0`, as the list layout of the host gives its own,
  without which the list draws every row and never scrolls; and the content of
  every cell sits in an element that cuts it with an ellipsis, since the cell
  of the host cuts its text with none. Neither the list layout of the host, the
  list of one kind, whose store, sort and search would reorder and cut a
  hierarchy, nor its `TreeView`, which renders every child of a group whatever
  its state, holds no columns, answers to the pointer alone and keeps the state
  of a group to itself (SPEC-0005, P9).
- **The columns.** Those of a list of the extension, Name first and the columns
  of state after those of the domain (SPEC-0004, P7); N/A, with its reason in
  the tooltip, where a column does not apply to a node; "Not read" or "Not
  found" in the cells of Activity and Condition of a node that cannot be read,
  and the reason in its cell Status (SPEC-0005, P9, P12).
- **The column Events.** Between Status and Age, the Warning events about the
  object of the row, then how many objects under it, at any depth, have one,
  whether the row is expanded or not. It counts objects, each once, and never
  events, whose number grows with no news. It is words alone, with no badge, no
  tone and no color, under an age too, since a Warning is no state of the object
  and is written in a healthy rollout as well; it adds no stop of Tab. An event
  changes its cell, the counts below of the rows above it and whether a search
  for "Warning" keeps its row, and nothing else of the tree: no health, no
  activity, no count of the cell Condition, no expansion, no order. An event
  about an object that is no node of the tree is neither drawn nor counted. In a
  narrow window the column gives its room before Status, which gives none, down
  to the word "Warning", and the cell Condition gives the room of its counts,
  down to its two marks; what is cut is whole in the tooltip. In a table narrower
  than what a window 1100 px wide gives it, the column is not drawn, its head and
  its cells together, by a container query on the element of the tree and never
  by a listener of the window: its room goes to the name and to the version,
  which is whole at every width, and the events of a node stay in its details
  (SPEC-0017, P9, P10, P13, "Notes and deviations").
- **A node.** Its indentation is one step of the spacing of the host for each
  level; a node with children has a button, with the icons `chevron_right` and
  `expand_more`, whose click stops at it; its kind and its name are a button
  that opens its details; neither takes a stop of Tab, nor the focus on a
  press of the mouse, and their click gives the focus to the element of the
  tree, so that no scroll unmounts it with their row. An object of a provider
  shows its role in a small flat badge after its name, with no background, so
  that it does not read as a mark of the tone Unknown, and that never expands;
  it reads as plain text. A row with no details, a virtual node that holds the
  objects of one role or stands for a kind that cannot be read, or an entry of
  a binding, shows its words as text and the counts of what it holds, and a
  click on it leaves the details as they are (SPEC-0005, P9, P11, P12).
- **Where each object goes.** Each object is one row, never merged with another
  and never left out for its state: under its controller, matched by group,
  kind and name, never by a label whose value can be a hash; a control plane
  Machine under the control plane, whatever its owner; an object that a
  reference names under the object that names it, a template under the highest
  object that names it, the control plane, then the MachineDeployment, the
  MachineSet and the MachinePool, and of two of one kind the first by name, the
  details of the others linking to its row; an object whose owner is a node
  other than the Cluster, under that owner; an object whose owner is of a kind
  that cannot be read, under the row of that owner, made from its owner
  reference, which sits where an object read names the owner, as a control
  plane under the Cluster, and else in the node of that kind, never as an
  absence; and every other object of the Cluster under a node of its own,
  Other objects, with the reason (SPEC-0005, P7, P12). A field of a contract
  that the object does not have, as the machine template of a control plane
  that keeps no Machines, is no node and no node not found; the
  TenantControlPlane of a KamajiControlPlane, which the view reads only for the
  row Tenant of its details, is no node, and neither is its kind when it cannot
  be read, whose notice names no node; the tree waits for no first load of it,
  which the row Tenant alone shows (SPEC-0028, P13, P16).
- **The order.** The roles in a fixed order, then the nodes of the kinds that
  cannot be read, in the order of the rules that place their objects and, for
  one rule, by name, and the nodes of one kind by their names, never by their
  state, so that no row moves when its state changes (SPEC-0005, P14).
- **What is expanded.** No row before the first load of every kind has ended,
  and the first loads of the read of the controllers of the providers, refused
  or failed included (SPEC-0006, P20, which amends SPEC-0005, P13); at first,
  every node at or under which an object needs a look: Unhealthy,
  Degraded or Unknown, an activity other than Idle and Paused, a pause by its
  own annotation, a mark of freshness other than Paused, or not read; computed
  once; then only the user expands and collapses, and each choice is kept while
  the view shows the same root. Rows inserted or removed above the rows in view
  leave those rows in place: the view moves the scroll of the list by their
  height once they change and before the paint, since the list keeps its
  offset; an expansion, a collapse and a search move no row and scroll nothing
  (SPEC-0005, P13).
- **The counts.** Words of the cell Condition, worst first, objects alone, as
  "Counts" says above; the row is the door (SPEC-0005, P11).
- **The search.** It keeps the nodes that match the words that their rows show,
  their version and the words of their cell Status included, and no field that
  no row shows, the namespace that every row shares and the counts left out,
  and of the column Events the word "Warning" alone (SPEC-0017, P10),
  with the nodes above them, expanded, says how many match, gives the
  expansions of the user back once it is cleared, and takes no focus when the
  page opens; what the user expands or collapses while it holds words acts on
  what it shows, at once, every node under a node expanded and none under one
  collapsed, for those words alone; a node that the address names while it
  holds words, as a link of the details names it, shows among its rows with
  the nodes above it, those that it hid expanded as it expands the nodes above
  a match, for those words alone; an Escape in it clears its words, or, when
  it holds none, closes the details, those of the host first while they are
  open over those of a node (SPEC-0005, P15, "Notes and deviations").
- **The scroll.** The view scrolls the list on a key move, an address, the
  closing of the details, and to keep the rows in view in place when rows are
  inserted or removed above them, and never otherwise, so the active node may
  leave the view until the next key move. It gives the virtual list of the
  host its `selectedItemId` in the render that follows a key move, and in its
  first render for the row of an address, and clears it once the list has
  scrolled to that row, since the list scrolls to it at every render; and it
  sets the scroll of the list itself for a row that a move leaves partly in
  view and for the row of an address, which the list leaves half hidden at its
  first mount (SPEC-0005, P2, P16).
- **The keyboard.** The tree is one stop of Tab, an element around the table
  with the role `treegrid`, since it has columns and a header row, which takes
  the focus as it is drawn, with no scroll, unless a control holds it, takes
  the keys and prevents their default, and names the active row in
  `aria-activedescendant` once that row is drawn, and no row while it is not;
  it owns the rows drawn by `aria-owns`, in their order, named again as the
  list draws others, since the virtual list of the host puts its rows in an
  element with the role `list` (SPEC-0005, "Notes and deviations");
  each row carries the role `row`, an id, `aria-level`, `aria-selected`, and
  `aria-expanded` when it has children, and each of its cells the role
  `gridcell`, and the header row the role `row` with cells of the role
  `columnheader`, spread on the row, the head and the cells of the host, or on
  an element of the extension's own inside them where a release drops them. A
  press of the mouse on a name or on a button that expands moves no focus into
  the row, and the click gives the focus to the element, with `preventScroll`.
  Down and Up, Home and End, Page Up and Page Down move; Right expands, or goes
  to the first child; Left collapses, or goes to the node above; Enter and
  Space open the details, or expand or collapse a virtual node or the node of a
  kind, and do nothing on an entry of a binding; Escape closes the details,
  with the focus back on the element. A move first brings its row into view.
  The focus stays on the element when the active row leaves the window. When
  the rows no longer show the active node, a search makes the first node that
  it matches active, with no scroll, and a collapse or a change of the reads
  the nearest node above it that the rows show, else the root. The keys act
  only while the focus is in the tree (SPEC-0005, P18, "Notes and
  deviations").
- **Live.** The view follows the watches of its stores and polls nothing; its
  header holds a refresh that reads its stores again, which keep their rows
  while it loads, as the reload after a 410 does, and draws the tree again in
  the place of the error view: a refresh that fails is said as one, with its
  time, and its kind is held back. The refresh is disabled, with a tooltip that
  says why, while a first load of a kind runs, also of a kind that a reference
  names later, since a refresh would end it. The details that are open follow
  their object: when it goes, or its Cluster with it once the view showed its
  tree, they stay open and say that it is no longer in the tree, until the user
  closes them, while a Cluster that the view never found opens no details; those
  of an object in a namespace where the tree does not read its kind say that it
  is not read, and never show the spinner, which stands for a kind that still
  loads where the tree reads it (SPEC-0005, P19, P23, "Notes and deviations").

## An overview

The rules of a view that gives the picture of a whole management cluster, and
the way from it to the objects behind it, as the overview does (SPEC-0006):

- **The reads.** The list of the host in the page is the read of the Clusters:
  every part but the providers reads the items of the stores that the list
  layout subscribes, in the namespaces loaded, since the list layout alone
  subscribes stores to the namespace filter of the host, and a second
  subscription of the same stores would load them twice. The page of the
  Clusters and the overview take the kinds of their lists from one function, so
  that they never read different kinds. The providers come from the read of
  "The controllers of the providers", over the whole cluster, with the
  `Provider` of `clusterctl` beside it, since their objects live in the
  namespaces of the providers, which a filter on the Clusters leaves out; a
  refusal or a failure of that read, and what it did not cover, is said in the
  part of the providers alone, never over the page and never in the header of
  the list, and a read that is not followed is said there and over the list,
  as SPEC-0004, P34 says it of a list. The namespace filter of the host stands
  once in the header of the page, for every part but the providers, and the
  header of the list leaves its own out (SPEC-0006, P3, P6, P20). A part of the
  providers with no row says in one sentence, in the place of its table, what
  it looked for and that it found nothing, never a table with a header and no
  row, as where Cluster API is not installed, where it names the definitions
  alone; and only where the definitions were read and every source ended
  without a refusal: otherwise it says what could not be read, and that
  whether the cluster holds a provider is not known (SPEC-0006, P15, "Notes and
  deviations", the fix rounds of the fourth pull request). The part says
  nothing of its read, the spinner of the host in its place, until every read
  that it says has ended, the `Provider` of `clusterctl` among them, which the
  other views never wait for; then it says each refusal in one order, that of
  the inventory first, so that its words never depend on the order in which
  the reads end (the third fix round).
- **The numbers.** One panel for each kind, its objects counted once, by the
  groups of "Words", as the user chose for the overviews of the host,
  `Common.App.Preferences.getOverviewStyle()` read in an observer: the
  `StatusCard` of the host, which is one button, or its `PieChart`, under a
  title that is a button with the noun and the total, in a grid 16 px apart,
  whose six rings share one row in the window that Freelens opens and which
  takes fewer columns in a narrower one, and no panel scrolls inside. A group
  with no object is left out, and a stale Healthy is a group of its own, so that
  the share that a card calls healthy holds no stale health. A panel that cannot
  count says why in its place, "Not counted", or "read in part" after its title,
  never a zero, and shows the spinner of the host while an object that it counts
  waits for an input (SPEC-0006, P4).
- **What needs a look.** An object whose health is Unhealthy, Degraded or
  Unknown, whose health has a mark of freshness other than Paused, that is
  paused by its own annotation, that has no health and whose deletion is past
  its threshold or Blocked, or that the view cannot read; and a Cluster that
  needs a look, or one of whose objects does. No other activity is a reason,
  since some read Unknown for good, as that of a control plane that writes none
  and of a MachinePool, and an overview shows the activities in a part of their
  own, with their start (SPEC-0006, P5, P9). The tree of a Cluster expands its
  nodes by the same rule with the activities, because there a look only opens a
  node (SPEC-0005, P13).
- **The doors.** A count opens the Clusters that it counts in the list of the
  page, through the parameter `show`; a name of a Cluster opens its details over
  the page; a part of a Cluster opens the tree of its Cluster at its node, with
  its details; the label of a provider opens its details on the page of the
  providers, and the title of their part that page (SPEC-0016, P14). The counts
  inside a card or a ring are words of it: the card, or the title of the ring,
  is the door, to the Clusters that hold an object of its kind that needs a
  look, and the Clusters of each health have the buttons of the filter of the
  list. A door above the list moves the focus alone, to the button of the filter
  that it pressed, which the browser brings into view above the list, and
  scrolls the page no further (SPEC-0006, P4, P7, P11, P14). Under each card and
  each ring a text button, "Open the list", labelled "Open the list of the
  <kinds>", opens the page of the kind with no parameter; it is there while the
  kind is counted, also at 0 (SPEC-0006, "Notes and deviations", "The doors of
  the cards").
- **The filter of the list.** Buttons over the list, each with the number of the
  Clusters that it keeps, toggles with `aria-pressed`, the one of the Clusters
  that need a look first and pressed at first; the search of the host keeps
  among them those that match its words. The focus of a button of the filter,
  where every door moves it, is a ring outside its box in the token
  `--textColorAccent`, since the pressed one is filled with `--primary`, on
  which an outline of that token would not show (SPEC-0006, P14). The search
  takes no focus as the list mounts, as that of the host would: the list is the
  last part of the page, and the browser would scroll down to it (SPEC-0006,
  P14). The search alone cannot keep one health, since it matches a word inside
  another, so the filter lives in the overview until the lists filter by state
  (SPEC-0006, P7). Until the first
  pass of the evaluation of the Machines has ended, the list shows the spinner
  of the host and no row, since its first filter reads their results, and so
  does every count that rests on a result of the model; then the list applies
  its filter and each count is the number of the rows that the list shows for
  its value, a Cluster that waits for an input left out of both, so that no row
  stands beside the spinner of a count (SPEC-0006, P5, P7, P12).
- **The tables of the parts.** The `Table` of the host with no virtual rows,
  eight rows at first, then a button that shows every row in its place, the page
  growing, since no part scrolls inside; a click on a row does what its door
  does, that of a provider what its label does, and a click on a button in a row
  stops at it; the rows take no stop of Tab, their buttons do (SPEC-0006, P8,
  P9, P10, P14). A column has the room of the longest of its usual words in a
  window 1728 px wide, and one of numbers that of its title in every window; the
  columns of state give their room last. "Why" and "What is changing" stand side
  by side where that leaves the state whole, and else one under the other. As in
  every table of the host, the rule of a width names the cell of the host beside
  the class of the column, since the host gives every cell one width with a rule
  that weighs more than a class (SPEC-0006, "Notes and deviations", the widths
  of the columns).
- **Live.** The parts follow the watches of the list and of the read of the
  providers, with no interval and no refresh of their own, and the model is
  evaluated at the time of its evaluation and again at the earliest time
  that a result names, so that an object passes its threshold at its instant, in
  the numbers as in the rows (SPEC-0006, P13). A source of the read of the
  providers that is not followed, or that could not be read, is read again when
  a view takes the read anew, and its part says so (SPEC-0006, P13, P20).
- **Each part its own state.** A part says in its place what it could not read
  or count, with the reason and the permission, and draws inside an error
  boundary of its own, so that an error in it leaves the others; on a cluster
  without Cluster API, the page says what it found as well as what it missed
  (SPEC-0006, P15).

## Actions

An action writes to the management cluster, after a confirmation that lists what
it writes. The rules are G1 to G12 of
[SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md), and bind the actions
of every later spec. The first are "Scale", for a control plane, a
MachineDeployment, a MachineSet and a MachinePool, "Restart rollout", for a
MachineDeployment and a KubeadmControlPlane
([SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md)), and
"Pause" and "Resume", for a Cluster, with "Pause rollouts" and "Resume rollouts",
for a MachineDeployment. "Create Cluster"
([SPEC-0024](../specs/SPEC-0024-creating-a-cluster.md)) has a form with rules of its
own, at the end of this section. What follows is what the confirmation takes,
and a part, a state or a box that an action does not give is not there.

- **Where an action is** (G11): at the field that it writes, in the details of
  the object, as a button of the extension; an action on the object as a whole is
  in the toolbar of the drawer. No action is in a cell of a list or of the tree,
  in the overview, or on many objects. The table Parts of the details of a Cluster
  is the one table with a button that writes, "Scale", since each of its rows is
  where the topology holds the number of a part (SPEC-0018, P2). An object that is
  being deleted offers none, but one that the spec of the action keeps, with its reason.
- **One confirmation for the frame**, in the `Dialog` of the host, 560 px wide,
  or 1120 px when the action has a pane beside its form, with the rows of the
  details and the color of their values; its middle scrolls, and the line of its
  state, the field of the name to type and its buttons stay in view. The form of
  an action is its own confirmation: what is written follows what is typed, and
  there is no second dialog. Neither the `ConfirmDialog` of the host, which
  closes on a failure too and shows a refusal as "Unknown error", nor its
  `Wizard`, which submits on Enter while its button is off.
- **What it says** (G3, G4), in this order: its title, which names the kind and
  the object; Namespace, Cluster and "Written in", the management cluster by its
  name in the catalog; the form; "Written already", when an action of several
  writes stopped halfway; "What is written", each write as its verb and its
  object and, for a PATCH, its field with the value before and after, "not set"
  for none and `""` for an empty text; the lists that the action gives, each
  under a title of its own; its preview, whose failure leaves the rest of the
  confirmation as it is; "What happens then", with what holds the write, as a
  pause; who else writes the field, under "Who else writes this number" or the
  title that the action gives; what is not undone; and the name to type. A part
  with no line is not drawn, nor is the row Namespace while the namespace is still
  to be chosen.
- **A list that warns** has the border and the icon of a warning, as a notice
  has, and its words keep the color of the text.
- **The confirming button** is the primary one, with no red and no icon, and its
  label says what it does, as "Scale to 5": the words carry the weight.
- **The name of the object is typed** for what takes away a workload cluster, a
  Machine that the user picked, the last instances of a part, or a member of a
  control plane (G4). Blanks around it are forgiven, its case is not (P8). In
  an action with no form the field is not drawn while a `problem` says that it
  cannot be done.
- **A box to tick** stands over the buttons, under the state, for what the user
  has to acknowledge and no name can say (SPEC-0025). It is the `Checkbox` of
  the host, whose sheet takes its input away from Tab and from a screen reader:
  ours gives it back, with an outline when it has the focus. It is never the
  first focus. The tick is for the text that was there: another text clears it.
- **A form of two panes** (SPEC-0024) has the fields at the left and what comes
  of them at the right, each with a scroll of its own; under 900 px the pane
  goes below, and the two scroll together. Namespace, Cluster and "Written in"
  stay in view over them, and what is written and the rest under them, in a part
  that scrolls by itself when it is long.
- **The permission** is asked of the API server as the confirmation opens, and
  not before; no answer in 5 seconds leaves the button on (G6).
- **After the write** (G7) no view changes by itself: it shows what the cluster
  says. A write that was accepted closes the confirmation and gives one
  notification, in words of asking and not of having done. Any other outcome
  stays in the confirmation, with what was typed and the message of the API
  server as it came, and gives no notification; when the user closed the
  confirmation meanwhile, it is the notification: an error for a refusal, an
  information for the others, and both stay until they are closed. "Nothing was
  written" is said only of a refusal. An acceptance that came with a warning is
  an information, and adds "The cluster answered with a warning."; that of an
  object that the project did not check whole is one too, in the words of the
  action.
- **A quiet action** is one whose refusal can repeat a value that the user typed
  (SPEC-0024, P13). Its message stays in the confirmation: the notification
  after a close says "The Cluster default/demo was refused, and nothing was
  written." or the words of the other outcome, with nothing of the API server.
- **Keyboard and focus.** The first field has the focus, else Cancel; Tab stays
  in the dialog; Enter is ignored while the button is off. Escape and a click
  outside close the dialog and leave the drawer open, also while the request is
  on its way, which goes on. As it closes, the button that opened it has the
  focus again.
- **The button of an action beside a field**, as "Scale", "Restart rollout" and
  "Pause rollouts" are (SPEC-0018, P2, P4; SPEC-0020, P1, P4; SPEC-0019, P7),
  ends the row of the field that it writes, after its value and who sets it, in the drawer of the page, in the panel
  of the details of Freelens and in the node of the tree: for "Scale" the row
  Desired of the section Replicas, and the cell Replicas of each row of the table
  Parts in the details of a Cluster, for "Restart rollout" the row Rollout after of
  the section Rollout, for "Pause rollouts" and "Resume rollouts" the row Rollouts
  of the same section. It has a frame, which tells it from the text buttons beside
  it that only open something. Its accessible name begins with the words that it
  shows and says the kind and the object, "Scale MachineDeployment md-md-0-x7k2p",
  which tells apart the buttons of the parts of a topology. In Parts too it is the
  name of the object, and that of the entry for a part with no object.
  It has three states:
  - **on**, when it can be written: in the object or, for "Scale" and for "Restart
    rollout", in the topology of the Cluster when that sets the number or the date;
  - **off**, when nothing can be written from there now, as while the object is
    being deleted or its Cluster was not read: it keeps its place and its stop of
    Tab, with `aria-disabled`, its frame is dashed, and its reason is its tooltip,
    on hover and on focus, and its description for a screen reader, as "Its
    MachineDeployment sets this number back. Scale the MachineDeployment.";
  - **not there**: for "Scale" on a control plane of another provider whose kind
    keeps no number to write, or whose definition was not read.
- **The form of a number** (SPEC-0018, P5) is one field, focused and selected as
  it opens, which starts at the number of now, with "3 now" beside it, or empty,
  with "not set now". What it refuses is said under the field, tied to it, from
  the first change on: "Write a whole number, 0 or more.", "It is the number of
  now." The confirming button is off from the start, since nothing would change
  yet. When the button of the action goes off while its confirmation is open, its
  reason is said there at once.
- **A hint of the form** (SPEC-0018, P5) is said in the place of what it refuses,
  tied to the field in the same way, and leaves the button on and the field valid:
  an even number for a kubeadm control plane, which only an external etcd allows.
- **A control plane that a topology sizes** is asked first (SPEC-0018, P6): half a
  second after the last change of a number that the form accepts, a dry run on the
  control plane says whether it would take it, in the states "Checking", "Refused
  by a check" and "Not checked" below. A refusal turns the button off, and nothing
  is written in the topology.
- **When who sets the number changes** while the confirmation is open, it says so
  under the field and writes nothing: what it would write is no longer what it
  showed. An entry that only moved in its list is followed to its new place. The
  same holds for the date of a restart, whose words are in the line over the
  buttons.
- **A guarded form** is a long one, and departs from that in two ways
  (SPEC-0024, "The confirmation"). Enter in a field sends nothing. A click
  outside does nothing, and Escape closes at once only while nothing was typed:
  after that the first says "Press Escape again, or Cancel, to lose what you
  wrote." and the second closes, also while the request is on its way. A change
  between the two starts again from the first, and an Escape that closes a menu
  of the form does not count; one on a Select whose menu is closed does.
- **The confirmation of a restart** (SPEC-0020, P5, P6) has no form: the focus
  starts on Cancel, or in the field of the name, and a reason that turns the
  button off is said in the line over the buttons. The new date is "now" in the
  line of the write. "What happens then" says how many Machines are replaced, how
  many can be more or fewer meanwhile, the drain, a rollout that is on, a date that
  has passed with Machines from before it, an upgrade or a control plane that
  holds the new ones, and what holds the topology that gives the date. The part on who else writes
  is "Who else writes this date". The name is typed when for a while no Machine of
  the MachineDeployment may be available, and for a control plane of one member.
- **The date of a restart** is that of the API server at the click, by the `Date`
  of its last answer under 500 to a request of the confirmation (SPEC-0020, P3). While no
  answer gave one, the confirmation says that the date is written "by the clock of
  this computer, since the cluster gave no time: if that clock is wrong, the
  restart can start minutes late, or spare the newest Machines".
- **A date in a sentence** of the extension is drawn in the time of the host, as
  in a row, also in a notification; the message of the API server stays as it came.

The words of "Scale" are those of `SCALE_WORDS` in `src/common/views/words.ts`,
below with the numbers and the names of an example. "Machines" is "replicas" for a
MachinePool that counts them, and one is said in the singular.

| Where                       | When                                                                                                                                                                | The words                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The button that is off      | A MachineDeployment controls the MachineSet                                                                                                                         | "Its MachineDeployment sets this number back. Scale the MachineDeployment."                                                                              |
| The same                    | The object, or its Cluster, is being deleted                                                                                                                        | "The MachineSet is being deleted.", "Its Cluster is being deleted."                                                                                      |
| The same                    | The Cluster of an object of a topology is loading, or was not read                                                                                                  | "Its Cluster is still loading.", "Its Cluster was not read, so who sets this number is not known."                                                       |
| The same                    | The topology has no entry for the object, also under the field while the confirmation is open                                                                       | "The topology of its Cluster has no entry for it."                                                                                                       |
| The same                    | The details still show an object that went                                                                                                                          | "The MachineSet is not there any more."                                                                                                                  |
| Under the field             | The topology began to set the number while the confirmation was open                                                                                                | "The topology of the Cluster sets this number now."                                                                                                      |
| Who else writes this number | The topology leaves the number unset                                                                                                                                | "The topology of the Cluster leaves this number unset, and does not put it back."                                                                        |
| The same                    | The annotation `replicas-managed-by` of a MachinePool, with a value or empty                                                                                        | "It is marked as set outside Cluster API: a-tool, which can write it again.", or "and what sets it can write it again."                                  |
| The same                    | Another tool wrote it last                                                                                                                                          | "a-tool wrote this number last, and can write it again."                                                                                                 |
| The same                    | The bounds of an autoscaler, and a number outside them                                                                                                              | "Autoscaler bounds: 1 to 5. An autoscaler that runs can change it again.", then "6 is outside its bounds."                                               |
| What happens then           | Up; MachineDeployment, MachineSet                                                                                                                                   | "2 more Machines are created, all together."                                                                                                             |
| The same                    | Down; MachineDeployment, MachineSet                                                                                                                                 | "2 Machines are deleted, all together: first those marked to go first, then those updating in place, then the unhealthy ones, then by the order Random." |
| The same                    | The same; a MachineDeployment that can have Machines of more than one MachineSet                                                                                    | "With Machines of more than one MachineSet, those of the older ones can go first, whatever is marked."                                                   |
| The same                    | The same; a MachineDeployment whose rollout is paused halfway, with more Machines than its number                                                                   | "With its rollout paused it has 1 Machine over its number, which can go too."                                                                            |
| The same                    | The same, for the drain                                                                                                                                             | "The Node of each is drained first, for 10 minutes at most.", or "with no limit of time."                                                                |
| The same                    | Up, in the tree or in Parts; MachineDeployment, MachineSet; the control plane provisions or upgrades                                                                | "The control plane is upgrading: new Machines can wait until it is done."                                                                                |
| The same, in its place      | The control plane waits for an upgrade of the topology                                                                                                              | "The control plane waits for its upgrade to v1.37.0: new Machines can wait until it is done."                                                            |
| The same, with neither      | The versions of the two do not go together                                                                                                                          | "It is at v1.36.4 and the control plane at v1.37.0: new Machines can wait until they are the same."                                                      |
| The same, in its place      | The rollouts of the MachineDeployment are paused, and a check refuses the version of the older MachineSet that makes the new Machines, and not that of the template | "With its rollouts paused a new Machine is at v1.36.4, and the control plane is at v1.37.0: new ones can wait until the resume."                         |
| The same                    | MachinePool, up and down                                                                                                                                            | "The infrastructure provider adds 2 Machines.", "The infrastructure provider removes 2 Machines, and chooses which."                                     |
| The same                    | Down, while a MachineDeployment rolls out                                                                                                                           | "This can leave fewer Machines available than maxUnavailable allows."                                                                                    |
| The same                    | To 0                                                                                                                                                                | "Nothing is left of this MachineDeployment: its workloads have no Node of it to run on."                                                                 |
| The same                    | Paused, by itself or with its Cluster                                                                                                                               | "The MachineDeployment is paused, by itself or with its Cluster: the number is written, and nothing moves until the pause ends."                         |
| The same                    | A MachineDeployment rolls out, or its rollout is paused                                                                                                             | "A rollout is on, and goes on with the new number.", "Its rollout is paused. Its scaling is not."                                                        |
| The same, in its place      | Up; its rollouts are paused, and an older MachineSet makes the new Machines, with no line on its version                                                            | "Its rollouts are paused: the new Machines are of an older MachineSet, and the resume replaces them."                                                    |
| The same, before the others | A MachineDeployment under `OnDelete`, its rollouts paused, with Machines of an older template                                                                       | "Its rollouts are paused, with Machines of an older template: it may scale only once they are resumed."                                                  |
| What is not undone          | Down                                                                                                                                                                | "A higher number later makes new Machines: one that is being deleted does not come back."                                                                |
| The notification            | Accepted                                                                                                                                                            | "Asked for 5 Machines for MachineDeployment md-md-0-x7k2p. Its details show how far it is."                                                              |
| The same                    | Accepted, found by the read after the write                                                                                                                         | "The cluster has the number: 5 Machines are asked for MachineDeployment md-md-0-x7k2p."                                                                  |

Those of a control plane, and of an object whose number the topology sets:

| Where                                 | When                                                                             | The words                                                                                                                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The button that is off                | An entry of Parts with no object yet, or whose object loads or was not read      | "There is no object to scale yet.", "Its object is still loading.", "Its object was not read."                                                                                |
| Under the field                       | 0, for a KubeadmControlPlane                                                     | "A kubeadm control plane has at least one Machine."                                                                                                                           |
| The same, a hint that refuses nothing | An even number, for a KubeadmControlPlane                                        | "An even number is refused, unless this control plane uses an external etcd."                                                                                                 |
| The same                              | The topology set the number as the confirmation opened, and does not any more    | "The topology of the Cluster does not set this number any more."                                                                                                              |
| The state Gone                        | The Cluster went while the confirmation of an object of its topology was open    | "The Cluster is not there any more."                                                                                                                                          |
| Who else writes this number           | The topology sets it                                                             | "The topology of the Cluster sets it, so it is written there, and the topology gives it to the MachineDeployment."                                                            |
| What happens then                     | KubeadmControlPlane, up                                                          | "2 more Machines are created, one at a time, each once the others are healthy.", or "1 more Machine is created, once the others are healthy."                                 |
| The same                              | KubeadmControlPlane, up, while it waits for an upgrade                           | "It waits for its upgrade to v1.37.0: no new Machine is made until that begins."                                                                                              |
| The same                              | KubeadmControlPlane, down                                                        | "2 members of the control plane are deleted, one at a time, while the others are healthy: first one marked to go first, else the oldest of the failure domain that has most." |
| The same                              | KubeadmControlPlane, to 1 from more than 2                                       | "On the way it has 2 members, and with an etcd of its own the loss of either stops the control plane. Then one is left, and the control plane does not survive its loss."     |
| The same                              | KubeadmControlPlane, to 1 from 2                                                 | "Then one is left, and the control plane does not survive its loss."                                                                                                          |
| The same                              | KubeadmControlPlane that is not Healthy                                          | "The control plane is degraded: a step starts only when its Machines are healthy."                                                                                            |
| The same                              | Another control plane, down, before the next line                                | "2 members of the control plane go away."                                                                                                                                     |
| The same                              | Another control plane                                                            | "Its provider brings it to 5 replicas, in its own way."                                                                                                                       |
| The same                              | Another control plane, to 0                                                      | "No member of the control plane is left: the workload cluster cannot be managed until the number goes up again."                                                              |
| The same                              | The topology sets the number, and the Cluster alone is paused, by its annotation | "The topology of the Cluster is paused: the MachineDeployment gets the number when the pause ends."                                                                           |
| The same                              | The topology sets it, and the Cluster is upgrading                               | "The Cluster is upgrading: the topology can hold the number until the turn of this MachineDeployment."                                                                        |
| The same, in its place                | That upgrade is Blocked, since a part defers it                                  | "An upgrade of the Cluster is deferred: a MachineDeployment that waits for it gets the number only when somebody lets it go on."                                              |
| The same                              | The topology sets it, and its last reconcile failed                              | "The topology of the Cluster is failing, so the number may wait: see its condition TopologyReconciled."                                                                       |

The name to type is that of the object that shrinks, also when the Cluster is what
is written: for any kind going to 0 from more, and for a control plane going to
fewer (SPEC-0018, P8). The notification too names that object and not the Cluster.
When the entry of the topology went while the write was on its way, the state "Gone"
says "The entry md-0 is not in the topology of the Cluster any more." A kubeadm
control plane has the lines of the first table on the drain and on a rollout that is
on too. In the table Parts, a Cluster that went turns every button off, with "The
Cluster is not there any more.", and a MachinePool counts "replicas", since those
details do not read whether it has Machines.

The sentences on a rollout, on or paused, are left out while the object is paused
by itself or with its Cluster, since that pause stops the rollout and the scaling
(SPEC-0018, F13). Which MachineSet makes the new Machines, and how many there are
over the number, is said where the MachineSets were read.

- **The icon of an action on the whole object**, in the toolbar of the drawer
  (SPEC-0018, G11; SPEC-0026, P1, P2), is an icon of the host inside a button of
  the extension, `ToolbarIcon` of `src/renderer/details/toolbar-icon.tsx`, with
  the size and the color of the other icons there. Its accessible name is its
  tooltip, "Delete this Cluster" for the icon `delete`, which is the leftmost;
  that of a Machine says more than its tooltip (below, "Deleting a Machine").
  Its focus is the outline of the other buttons, with the ring of the icons of
  the host around it, which shows on the title where the outline does not.
  Off, it keeps its place and its stop of Tab, with `aria-disabled`, and its
  tooltip and its description say why. The bin is not there while the Cluster is
  loading, was not found or was never read, and goes when the Cluster went.
- **What a deletion says** (SPEC-0026, "The confirmation"), after "What is
  written": "Look at this first", the one list that warns, with the management
  cluster itself, or that it was not checked, the kinds that could not be read
  and another manager that can create the Cluster again; "What goes", one line
  for each kind, in the order in which it goes; "What stays"; then "What happens
  then", "What can hold it", with three names at most and "and 2 more", and "What
  is not undone". A list with no line is not drawn. Its words are in
  `DELETION_WORDS` of `src/common/views/words.ts`.

The bin is off for the first of these that holds, and an open confirmation then
says the same words on its line of the state, with its button off:

| When                                    | Its words                                                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Cluster is being deleted            | "It is already being deleted."                                                                                                                   |
| The status model says that it is paused | "This Cluster is paused: its deletion would wait, and start by itself when somebody resumes it. Resume it first, in the toolbar of its details." |
| Its last refresh failed                 | "This Cluster could not be read again: whether it is paused or being deleted now is not known."                                                  |
- **"Upgrade"** ([SPEC-0025](../specs/SPEC-0025-upgrading-a-cluster.md), P1, P2)
  ends the row Version asked of the section Topology of a Cluster, in the drawer
  of the page, in the panel of the details of Freelens and at the root of the
  tree. It looks and behaves as "Scale" does, and its accessible name is "Upgrade
  Cluster md". It is on when a version can be asked; off, with the first reason
  of its table below; and not there without a topology, while the Cluster is
  being deleted, or once it is gone.
- **The form of a version** (SPEC-0025, P3) has "v1.35.2 now" beside it. With a
  list in the class it is a choice, a group named "Version" of the versions that
  come after the present one, in the order of the list; one that is alone is
  chosen already, and one with no plan is off, with "The class lists no version
  of v1.36, and a control plane takes one minor at a time." or "The list of the
  class gives no step to this version." beside it. Else it is
  a text field, empty as it opens, which takes a version with or without its "v",
  with a hint: "After v1.36.4, up to v1.37."; with an extension that makes the
  plan, "After v1.36.4."; with a class not read, "After v1.36.4. Which versions
  the ClusterClass allows is not known here." While the class is read, the line
  over the buttons says "Reading the ClusterClass."
- **What can hold an upgrade** (SPEC-0025, P8) is a list with the tone of a
  warning, "Look at this first", under what is written. It refuses nothing. The
  parts of which the same is said share a line, three names and "and 4 more", with
  the verbs in the plural. Of a part that an annotation keeps back it says neither
  its health nor `OnDelete`: it is not replaced.
- **The plan of an upgrade** (SPEC-0025, P5, P6) stands under the title "The
  plan, computed here from the objects of now": the steps as a numbered list,
  "Control plane" before "Workers" at one version, each with its version; then a
  table of the parts, in the order of the table Parts, with the columns "Part",
  "Now", "Machines", the number with the names folded behind it, and "What
  happens"; then one line of what is "Not known from here". With no steps the
  title is "The plan" alone, since nothing was computed, and the reason is in
  their place: "The class asks an extension for the steps: they are known once
  the upgrade starts." or "The steps are not known: the ClusterClass could not
  be read." It never says how long a step takes. The table scrolls sideways in a
  box of its own.
- **What happens to a part** (SPEC-0025, P6) is "Replaced at steps 1 and 2, one at
  a time, each new one first" for a KubeadmControlPlane, "each old one first" with
  `maxSurge` 0; "At steps 1 and 2. Its provider upgrades it in its own way." for
  another control plane; "Replaced at step 3, max surge 1, max unavailable 0" for a
  MachineDeployment, or "Waits for you to delete its Machines." under `OnDelete`;
  "Its infrastructure provider replaces its machines." for a MachinePool; and
  "Stays: its upgrade is deferred", or "Stays: its upgrade is held by md-0", for a
  part that an annotation of the topology keeps back. A part with no object, or
  not read, has "N/A" there, unless it is kept back.
- **What an upgrade says then** (SPEC-0025, "The confirmation"). "What happens
  then", each line only where it holds: "Each step waits for the one before.";
  "The workers go one MachineDeployment at a time.", by the concurrency of the
  Cluster and by the kinds that it has; "A Node is drained before its Machine
  goes: what runs there moves to other Nodes, and a Pod that may not move can hold
  the upgrade there."; "Until its turn a part gets no other change of the
  topology, and a MachineDeployment makes no new Machine: one that is lost is not
  replaced.", which ends at "topology" with no MachineDeployment; and "The control
  plane has one Machine: while it is replaced the Cluster can be shown as not
  available." Under "Who else writes this version": "another-tool wrote this version
  last. Change it there too: otherwise it goes on asking for v1.35.2, which is
  refused."
  "What is not undone": "The version cannot go back to v1.35.2, not even before the
  first Machine is replaced.", "If the control plane cannot reach v1.37.0 the
  upgrade stops there, and no other version can be asked." and "A pause of the
  Cluster stops the upgrade where it is, and takes nothing back." The notification
  of a write that was accepted is "Asked for Kubernetes v1.37.0 for Cluster md.
  The section Topology of its details shows how far it is.", and late "The cluster
  has the version: v1.37.0 is asked for Cluster md." An open confirmation of a
  Cluster that can no longer be upgraded at all says "The Cluster is not there any
  more." or "This Cluster is being deleted."
- **An upgrade asks for a tick and not for a name** (SPEC-0025, P9): what it
  replaces comes back, but the version does not. The box, over the buttons, reads
  "I know that this cannot be taken back.", is there once the form accepts a
  version, and is cleared by a change of the version of now or asked, of a step or
  of a line of "Look at this first". The confirming button reads "Upgrade to
  v1.37.0", and "Upgrade" until the form accepts a version.

One line over the buttons says the state, in a live region. When several hold,
the first of the table is said, and the button is off while one of them turns it
off. It is off too, with no words, while the input would change nothing (G1). The
numbers and the names are those of an example; the words of an outcome
are functions of `src/common/views/write-requests.ts`, so that the dialog and the
notification say the same.

| State              | When                                                                                                     | Its words                                                                                                                                                                               | Confirming button |
| ------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Sending            | The write is in flight                                                                                   | "Sent, waiting for the answer." The fields are off, and Cancel reads "Close"                                                                                                            | Off               |
| Gone               | An outcome `gone`, or the object left the store                                                          | "The MachineDeployment is not there any more.", or the Cluster, or its entry in the topology                                                                                            | Off               |
| Not allowed        | Denied                                                                                                   | "Your account may not patch machinedeployments in the namespace default."                                                                                                               | Off               |
| Not ready          | `notReady` is there: nothing can be sent, whatever the input                                             | Those of the action                                                                                                                                                                     | Off               |
| Changed            | The live value differs from the one shown, or an outcome `changed`; never for a DELETE or a create       | "This number changed while you were here: it was 3 and is now 4." and the button "Use 4"                                                                                                | Off               |
| Input refused      | `problem` is there, or `missing` has a field                                                             | Under the field, those of the form; on this line those of an action with no form or with a pane beside it, and "Still to fill in: region, zones.", each a button that goes to its field | Off               |
| Reading            | `waiting` is there: something is read before the user can confirm                                        | Those of the action, as "Reading what goes with this Cluster."                                                                                                                          | Off               |
| Asking             | The question of G6 is in flight, 5 seconds at most                                                       | "Asking the cluster whether you may do this."                                                                                                                                           | Off               |
| Checking           | From the change of the input to the end of the check                                                     | "Checking the number with the control plane. Nothing is written."                                                                                                                       | Off               |
| Refused by a check | The refusals of G10                                                                                      | "The control plane would refuse this. Nothing was written." and the message                                                                                                             | Off               |
| Unchecked          | A check of a create was accepted, and its answer shows that the project did not look at the whole object | Those of the action, and the warnings                                                                                                                                                   | Off               |
| Name to type       | `typedName`, not matched yet                                                                             | "Type md-md-0-x7k2p to confirm."                                                                                                                                                        | Off               |
| To acknowledge     | `acknowledge` is there, and its box is not ticked                                                        | "Tick the box to go on."                                                                                                                                                                | Off               |
| Refused            | An outcome `refused`                                                                                     | "The API server refused this. Nothing was written." and the message as it came                                                                                                          | On                |
| Moved              | An outcome `moved`                                                                                       | "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back."                                                        | On                |
| Not known          | An outcome `unknown`                                                                                     | "The cluster did not say whether it was written, and the object still has 3. The request may still arrive: look at the object before you send it again." and the message, if any        | On                |
| Not checked        | G10                                                                                                      | "Not checked with the control plane:" and why. "If it refuses the number, the topology of the Cluster stops, its workers included."                                                     | On                |
| Look again         | `notice` is there: something changed around the input                                                    | Those of the action, until the next change                                                                                                                                              | On                |
| Warned             | A check of a create was accepted with a warning                                                          | "The cluster warns:" and the warnings                                                                                                                                                   | On                |
| Hint               | `hint` is there, beside any other state                                                                  | Under the field, those of the form                                                                                                                                                      | On                |
| Ready              | None of the others                                                                                       | None                                                                                                                                                                                    | On                |

"Refused", "Moved" and "Not known" go away at the next change of the input. While
"Not known" stands, a live value equal to the one asked for is accepted, late,
and not "Changed". "Use 4" takes the live value as the one shown, and keeps what
was typed (SPEC-0018, "The confirmation"). What the form and the whole
confirmation say starts from the live value, the name to type included, also
while an answer of the cluster alone gave it and the view behind has the one of
before.

What the table says of a number on a control plane, another action says in its
own way:

- **The check.** An action can give the words of "Checking", "Refused by a
  check" and "Not checked", as "Checking the version with the control plane.
  Nothing is written."
- **An upgrade** that a pause kept out, before the view had that pause, is
  "Moved" too, and reads "The Cluster was paused meanwhile, and nothing was
  written." (SPEC-0025, P2).
- **A mark**, an annotation that is there or not (SPEC-0021). "Changed" reads
  "Somebody set this mark again meanwhile.", "Somebody marked it meanwhile." or
  "Somebody took the mark off meanwhile.", with the button "Use it", and with no
  button when nothing is left to do. "Moved" begins with "The Machine" in the
  place of the list, and "Not known" reads as that of a deletion.
- **A deletion.** "Not known" reads "The cluster did not say whether it was
  done, and the Machine is as it was. The request may still arrive: look at it
  before you send it again." An object of the same name with another uid is
  "Gone": the confirmation never goes over to it. After "Not known", one that is
  going, gone or replaced is a deletion that arrived, late.
- **A create.** "Not known" is not a state but a line beside the state: it
  leaves the button as it is, and stays over the changes of the input until the
  confirmation closes, since the object may be there under the name of before.
  That object is looked for once before the next send, and once when the check
  finds its name taken. When the look before the send cannot read, no create of
  another name leaves, and a second line says "Nothing was sent: the cluster did
  not say whether the Cluster default/demo is there now. Send again to look once
  more." The errors of a refusal go to their fields, and the lines of the state
  are those that no field shows.

### Restarting a rollout

The rules are P1 to P8 of [SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md).
Every word is in `RESTART_WORDS` of `src/common/views/words.ts`, but for those of the
scaling on the drain and on what holds new Machines back. A KubeadmControlPlaneTemplate
has no such button.

A restart, which writes the date of now, has words of its own in two of these
states (SPEC-0020, P8). "Changed" reads "This date changed while you were here: it
is now <instant>, so a restart may be on already.", or "This date changed while
you were here: it is not set any more.", and its button is "Go on", which takes
that date as the one shown and draws the lines again. "Not known" says "and the
date is still the one shown" in the place of "and the object still has 3". Each
date that the confirmation sent and whose end it could not tell is remembered while
it is open: when the object has one of them the restart is accepted, late, and not
"Changed".

When the topology of the Cluster sets the date, the restart is written there
(SPEC-0020, P2). The line of the write names the Cluster, and the date of the
topology with "now" after it: `spec.topology.controlPlane.rollout.after`, or that of
the entry, by its name, `spec.topology.workers.machineDeployments[md-0].rollout.after`.
The name that is typed, the title and the notification stay those of the object.
"Who else writes this date" begins with "The topology of the Cluster sets this
date, so it is written there, and the topology gives it to the MachineDeployment.",
and names the last writer of the date in the topology, not on the object. "What
happens then" says what can hold it there, each line only while it holds:

- "The Cluster is upgrading: the topology can hold the date until the turn of this
  MachineDeployment, and the restart starts by itself then.";
- in its place, when that upgrade waits for somebody, "An upgrade of the Cluster is
  deferred: a MachineDeployment that waits for it gets the date only when somebody
  lets it go on, and the restart starts by itself then.";
- "The topology of the Cluster is failing, so the date may wait until that is
  repaired, and the restart starts by itself then: see its condition
  TopologyReconciled."

Under `OnDelete`, where nothing starts by itself, each says "and its Machines count
as out of date then" in the place of "and the restart starts by itself then".

Restart rollout is off for the first of these that holds. When one begins while the
confirmation is open, its words turn the confirming button off. So does a date that
is set in another place by then, though the button of the row stays on and opens a
confirmation on the new place: "The topology of its Cluster sets this date now, and
would put it back.", or "The topology of its Cluster does not set this date any
more.". A control plane alone, whose date is taken out of the topology, has that button
off, with the words on the class, until the topology has taken the date off the object
too. When the Cluster of an object that a topology owns goes meanwhile, the
confirmation says "The Cluster is not there any more." and writes nothing, while the
button of the row says that the Cluster was not read.

| When                                                        | Its words                                                                                                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The details still show an object that is gone               | "The MachineDeployment is not there any more."                                                                                                                           |
| The object or its Cluster is being deleted                  | "It is being deleted."                                                                                                                                                   |
| Its Cluster is loading                                      | "Its Cluster is still loading."                                                                                                                                          |
| Its Cluster was not read                                    | "Its Cluster was not read, so who sets this date is not known."                                                                                                          |
| The topology has no entry for it                            | "The topology of its Cluster has no entry for it."                                                                                                                       |
| The class sets the date of a control plane                  | "The class of its Cluster sets this date, and would put it back. Set controlPlane.rollout.after once in the topology of the Cluster, and it can be restarted from here." |
| The status model says that it is paused                     | "It is paused, by itself or with its Cluster. End the pause first: a restart asked now would start by itself then."                                                      |
| `spec.paused` of a MachineDeployment is true                | "Its rollouts are paused. Resume them first: a restart asked now would start by itself then."                                                                            |
| The date is of the topology, paused by its annotation       | "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then."                                                            |
| The date of the topology, or else of the object, is ahead   | "A rollout is already set to start at <instant>."                                                                                                                        |
| `spec.replicas` is 0, or no Machine but those being deleted | "There is no Machine to replace."                                                                                                                                        |

### Pausing and resuming a Cluster

The rules are P1 to P6 of [SPEC-0019](../specs/SPEC-0019-pause-and-resume.md).
Every word is in `PAUSE_ACTION_WORDS` of `src/common/views/words.ts`; the names
and the numbers below are those of an example.

- **In the toolbar** of the drawer of a Cluster, from its list and at the root
  of its tree: the icon `pause`, "Pause this Cluster", while `spec.paused` is
  not `true`, and the icon `play_arrow`, "Resume this Cluster", while the field
  is `true` or the annotation `cluster.x-k8s.io/paused` is there, whatever its
  value. So both are there under the annotation alone, which leaves the machines
  running, and one in every other state. Each is an icon of the host inside a
  button of the extension, `ToolbarIcon` of
  `src/renderer/details/toolbar-icon.tsx`, with the size and the color of the
  other icons there, and the tooltip of each is its accessible name. When the
  icon that had the focus goes and the other takes its place, the other takes
  the focus: an interactive icon of the host did not keep it there. Neither is
  there while the Cluster is loading or was not read. The drawer of another
  kind, or of another node of the tree, has neither.
- **At the line that says how the Cluster is paused**, the text button "Resume",
  also in the panel in the details of the host. That panel has no Pause: its
  toolbar is of the host.
- **A Cluster that is being deleted keeps both**: only the pause holds a
  deletion.
- **What a Resume rests on** is two forms and not one value, and a Pause rests
  on the field. The confirmation keeps the text and the writes that it showed
  first; while the forms of now differ from those, its state is "Changed", with
  "The pause changed while you were here." and the button "Show it as it is
  now", which takes the plan of now. When nothing is left to do it reads "This
  Cluster is paused already." or "This Cluster is not paused any more.", with no
  button. When the API server found other forms than the store has, it reads
  "Changed" with no button until the store has them.
- **Who else writes** is the title of the part on the managers, since a pause is
  no number. A Pause says "<manager> wrote this field last, and can write it
  again."; a Resume says "Set by <manager>.", with "It can set it again." when
  G3 names that manager.
- **A Cluster that went or was not read** while the confirmation was open turns
  the button off: "The Cluster is not there any more." or "The Cluster could not
  be read."
- **The name is typed** for a Resume when `clusterctl` set the field, or when
  the Cluster is being deleted, and never for a Pause: it takes nothing away,
  and one click ends it.

"Pause Cluster md" says:

| When                                                             | Its words                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Always                                                           | "Cluster API stops working on this Cluster: no machine is created, replaced, repaired or deleted, and no upgrade goes on.", "The workload cluster, and what runs on it, keeps running." and "What is asked meanwhile, a deletion too, waits, and starts at the resume." |
| It has activities in progress, other than Deleting               | "Stopped halfway: Upgrading, Scaling up."                                                                                                                                                                                                                               |
| The annotation alone is there                                    | "The Cluster alone is paused: this stops its machines too."                                                                                                                                                                                                             |
| It is being deleted                                              | "Its deletion stops where it is, and goes on at the resume. What was already asked of the infrastructure goes on. The deletion is not cancelled, and nothing can cancel it."                                                                                            |
| An object of a provider is among those read                      | "What a provider runs stops only if the provider honours the pause. The details say which objects do."                                                                                                                                                                  |
| It has a ClusterResourceSet                                      | "Its ClusterResourceSets go on applying."                                                                                                                                                                                                                               |
| It has a topology                                                | "The API server may also fill in defaults of its class that this Cluster does not have yet."                                                                                                                                                                            |
| Not undone, while a Machine with a KubeadmConfig is Provisioning | "A Machine that is still starting may never join: its token lasts 15 minutes by default, and nobody renews it."                                                                                                                                                         |

"Resume Cluster md" says, its two warnings first:

| When                                                              | Its words                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clusterctl` set the field                                        | "clusterctl set this pause, as it does while it moves a Cluster to another management cluster. If a move is running, do not resume here: clusterctl resumes the Cluster by itself at its end. If a move stopped halfway, resume only in the management cluster where the Cluster is to stay, and only when all its Machines are there: 3 are here now. Resumed in both places, or with Machines missing, controllers can create and delete machines that are in use."; when they were not read, "its Machines could not be read here." in the place of the number |
| It is being deleted                                               | "This Cluster is being deleted: its deletion goes on at once, and takes its machines."                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The field is there                                                | "Cluster API works on this Cluster again. What waited starts at once, all together."                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| The annotation alone is there                                     | "The topology of the Cluster works again. Its machines were not paused: the annotation does not stop them.", or, with no topology, "Cluster API works on the Cluster object again. Its machines were not paused."; with an IPAddressClaim, "Its claims of IP addresses go on too."                                                                                                                                                                                                                                                                                |
| What waits, of what the view reads                                | "Being deleted: Machine md-1-abc, MachineDeployment md-0, with its 3 Machines.", "Goes on from where it stopped: Upgrading, Rolling out.", "Changed meanwhile: MachineDeployment md-0.", "Marked for remediation: Machine md-0-abc.", "Its date for a rollout has passed: MachineDeployment md-0."                                                                                                                                                                                                                                                                |
| What the view cannot tell                                         | "These do not say whether they changed: <kinds>.", "Not read here: bootstrap configs, infrastructure machines, IPAddressClaims. What waits there is not listed.", and outside the tree "The tree reads more."                                                                                                                                                                                                                                                                                                                                                     |
| No line on what waits holds, and the Cluster is not being deleted | "Nothing read here says that it waits. Other work can still start.", and never that nothing waits                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| It has a topology                                                 | "The topology may change more: what changed in the Cluster or in its class is not listed here.", and the line of Pause on the defaults                                                                                                                                                                                                                                                                                                                                                                                                                            |
| It has a MachineHealthCheck, and the field is there               | "A health check counts the time spent paused: a Machine that was unhealthy for longer than its limit is replaced at once."                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Objects of it have their own annotation                           | "Still paused after this, by their own annotation: Machine md-0-def."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Not undone, always                                                | "A new pause stops what has started where it is, and brings nothing back."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

More than five names of a kind end in "and 3 more". What waits is listed only
while the field is there: the annotation alone does not stop the machines, so
what they do never stopped. For the same reason a Pause over the annotation
alone names no activity that stops halfway: the conditions of the Cluster are
those of when the annotation was set, and do not say what goes on now.

The notification says "Asked to pause Cluster md. Its details say which objects
have stopped." or "Asked to resume Cluster md."; for an answer that came late,
"Cluster md is paused." or "Cluster md is not paused any more."

**The row "Paused objects"** follows the activities in the section Status of a
Cluster, while `spec.paused` is `true`, and after it while an object still says
that it is paused and nothing asks it. An object counts as paused when its own
condition `Paused` says it, and never because it was asked. There is no row
under the annotation of the Cluster alone.

| When                            | Its words                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| While the field is there        | "9 of 11 say that they are paused.", and "Not yet: Machine md-cp-1, Machine md-cp-2." |
| Some have no condition `Paused` | "2 do not say: DevCluster md, DevMachine md-1.", which are in neither number          |
| After the resume                | "2 of 11 still say that they are paused: Machine md-cp-1, Machine md-cp-2."           |
| A kind could not be read        | "Not counted: MachinePools, which could not be read."                                 |
| Outside the tree                | "The tree counts every object."                                                       |

While the field is there and a kind that it counts is loading, the row shows that
it loads.

### Pausing and resuming the rollouts of a MachineDeployment

The rule is P7 of [SPEC-0019](../specs/SPEC-0019-pause-and-resume.md). The words
are in `ROLLOUT_PAUSE_WORDS` of `src/common/views/words.ts`, and those of the
states that the pause of a Cluster has too in `PAUSE_ACTION_WORDS`; the names and
the numbers below are those of an example. The word "Pause" alone is never used
for the rollouts: it is the pause of a whole Cluster.

- **One button** ends the row Rollouts: "Pause rollouts" while `spec.paused` is
  not `true`, "Resume rollouts" while it is. It is one control whose words change,
  so that it keeps the focus as the row turns. The remarks of the row stand under
  it.
- **It is off** for two reasons alone: "It is being deleted.", while the
  MachineDeployment or its Cluster is, and "The MachineDeployment is not there any
  more.", when the details still show one that is gone. It is on under a topology,
  which does not set this field, and while its Cluster is loading or was not read:
  what is not known of the Cluster is then not said.
- **The confirmation**, "Pause the rollouts of MachineDeployment md-0" or "Resume
  the rollouts of MachineDeployment md-0", has no form and no name to type. Its
  write reads "spec.paused: not set -> true" or "spec.paused: true -> not set".
  Under "Who else writes" it says "<manager> wrote this field last, and can write
  it again.", for both, when G3 names a manager.
- **It keeps the action that it was opened with.** When the field changes
  meanwhile its state is "Changed", with "The pause changed while you were here."
  and "Show it as it is now". When nothing is left to do it reads "Its rollouts
  are paused already." or "Its rollouts are not paused any more.", with no button.
- **How many are up to date** comes from the counters of the status, those of the
  section Replicas. They are not known while one is not written, while the status
  is older than the spec, and while they are equal though a change waits. For about
  a second after a change the status can be of the new spec with the counters of
  before: the revision of the MachineDeployment, empty while no MachineSet is of
  its template, says then that a change waits, before the status model does.
  Under `OnDelete`, or paused as a whole, that they are not known is not said.
- **A date for a rollout that passes during the pause** changes no counter for some
  minutes. So the date is compared with the creation of the MachineSets, by the
  clock of the API server, and while Machines are older than it a Resume says that
  they are replaced. Where they were not read, how many are up to date is not known.
- **A number that waits for the resume** is said by a Resume beside that of the
  Machines, under `OnDelete` alone, and not while the status is older than the spec
  or while the MachineDeployment is paused as a whole too.
- **What holds back the new Machines** that a Resume asks for is said as Restart
  rollout says it, in the words of a scaling, where the view has read the control
  plane.

What it says under "What happens then":

| Action | When                                                                                | Its words                                                                                                                                                                                 |
| ------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pause  | Always                                                                              | "A change of its template waits: no Machine is replaced for it."                                                                                                                          |
| Pause  | It is not paused as a whole                                                         | "Scaling and deletions go on. Unhealthy Machines are replaced until its template is changed during the pause: from then on none is, until the resume."                                    |
| Pause  | The same, under `OnDelete`                                                          | "Scaling and deletions go on, but with Machines of an older template a new number may wait until the resume.", in the place of the first sentence                                         |
| Pause  | It is Rolling out                                                                   | "The rollout stops halfway, with Machines of two kinds. Those of the old one are not repaired."                                                                                           |
| Pause  | The same, while its current MachineSet asks for no Machine yet                      | "The rollout stops before its first new Machine: one that is going is replaced by another of the older template. Those are not repaired.", in its place                                   |
| Pause  | The same, at its last step, by what its MachineSets ask for (SPEC-0019, F12)        | "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go.", in its place                                                                        |
| Pause  | The same, while an older MachineSet still asks for some Machine                     | "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go once all the new ones are available. Until then those are not repaired.", in its place |
| Pause  | Its Cluster is Upgrading, its topology owns it, and it is not done with the upgrade | "The upgrade of the Cluster waits for it."                                                                                                                                                |
| Resume | Not all its Machines are up to date                                                 | "Its rollout starts at once: 1 of its 3 Machines is up to date."                                                                                                                          |
| Resume | How many are is not known                                                           | "Its rollout starts at once if a change of its template waits: how many of its Machines are up to date is not known here."                                                                |
| Resume | All are                                                                             | "All its Machines are as its template asks."                                                                                                                                              |
| Resume | The same, and its date for a rollout has passed over some of them                   | "Its date for a rollout has passed: its Machines are replaced once it is resumed.", in the place of that sentence                                                                         |
| Resume | A number waits for it                                                               | "It asks for 5 Machines and has 3: the scaling starts at once."                                                                                                                           |
| Resume | A rollout may start, or a higher number, and a check holds the new Machines back    | "The control plane is upgrading: new Machines can wait until it is done.", or what a scaling says in its place                                                                            |
| Both   | Its strategy is `OnDelete`                                                          | "Its strategy is OnDelete: a Machine is replaced only when somebody deletes it.", in the place of the lines on a rollout that stops or starts                                             |
| Both   | Its Cluster, or its own annotation, pauses it                                       | "The MachineDeployment is paused as a whole too: until that pause ends it neither rolls out nor scales, and its deletion waits.", in the place of the same lines                          |

It is done with the upgrade once it has the version of the topology and its status
reports all its Machines at that version, or its rollout to it still ends during the
pause. With no count of them the line is said.

The notification says "Asked to pause the rollouts of MachineDeployment md-0." or
"Asked to resume the rollouts of MachineDeployment md-0."; for an answer that
came late, "The rollouts of MachineDeployment md-0 are paused." or "The rollouts
of MachineDeployment md-0 are not paused any more."

### Deleting a Machine

The rules are P1 and P3 to P7 of
[SPEC-0021](../specs/SPEC-0021-actions-on-machines.md). Every word is in
`MACHINE_ACTION_WORDS` of `src/common/views/words.ts`; the names and the numbers
below are those of an example.

- **In the toolbar** of the drawer of a Machine, from its list and from its node
  in the tree: the icon `delete`, a sign that needs no word beside it, with
  "Delete" as its tooltip and "Delete Machine demo-cp-1" as its accessible name.
  It has three states:
  - **on**, for a worker that is not being deleted, whatever else the view did
    not read, and for a Machine of a control plane that can do without it;
  - **off**, with `aria-disabled`: it keeps its place and its stop of Tab, and
    its reason is its tooltip and its description, one of the table below;
  - **not there**, until the view has read the Machine, in the tree for a
    Machine of another Cluster, and in the panel in the details of the host,
    whose toolbar is of the host.
- **After the Machine left**, the icon stays, off, until the details close, so
  that the focus that comes back from the confirmation has a place.
- **The first reason that holds** is said, in the order of the table. All but
  the first and the last two are of a Machine of a control plane alone, and the
  three before those two are of a kubeadm control plane alone. The last two take
  the place of any other once the view no longer holds the Machine. While the
  confirmation is open the same words are its state, with the button off, and
  the field of the name is not drawn: the plan is computed again at each render
  and at the click.
- **Proven, or a warning.** A refusal takes conditions that prove it. One that
  is Unknown or missing, or a member that is still joining, leaves the icon on
  when the answer depends on it, and is a line of "What can hold it".
- **What the confirmation says**: under "What happens then", first what becomes
  of its Pods, of its Node and of its machine, then whether a new Machine takes
  its place and who makes it, as "Its Pods are moved to other Nodes. Then its
  Node and its machine go away." and "Once it is gone, its MachineSet makes a
  new one."; "What can hold it", in the place of the title on the managers, with
  the lines of the second table that hold; and "A deletion cannot be stopped
  once it has begun." What was not read is said as not known for its Pods and
  its Node and for the new Machine. "What can hold it" has only what was read: a
  pause or an upgrade of an object that the view did not read has no line there.
  Its lines on a paused MachineSet or MachineDeployment, on others that are being
  deleted already, on a rollout whose new Machines are not all available, on what
  holds the new Machine back and on the other members of its control plane are
  there only when one is made, one pause alone and, of what holds it back, only the
  first that holds. An owner with more Machines than it wants, those that are being
  deleted left out, makes none: "No new one is made: its MachineSet has more
  Machines than it wants." A kubeadm control plane that is Rolling out or Upgrading
  is the exception: "Its control plane is replacing its Machines, and can still make
  a new one." Nor is one made in the place of the last old Machines of a rollout,
  once the current MachineSet has the new ones: "No new one is made: its
  MachineDeployment has more Machines than it wants.", nor where the rollout takes
  one off the number of the older MachineSet meanwhile: "No new one is made: the
  rollout was to remove a Machine of its MachineSet anyway." Where that depends on how
  far the rollout gets before the old one is gone: "Once it is gone, its MachineSet
  makes a new one, unless the rollout goes on first."
- **The name is typed**, always (G4). The notification says "Asked to delete
  Machine demo-cp-1. Its details show how far it is.", or, for an answer that
  came late, "Machine demo-cp-1 is being deleted, or is gone already."

Why the icon is off:

| When                                                            | Its words                                                                                                                                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Being deleted                                                   | "It is already being deleted."                                                                                                                                                   |
| What this rests on is loading                                   | "Still loading what this rests on."                                                                                                                                              |
| What this rests on was not read                                 | "What would be left of its control plane is not known: it was not read."                                                                                                         |
| The Cluster does not say whether its control plane started      | "What would be left of its control plane is not known: its Cluster does not say whether it ever started."                                                                        |
| The last one                                                    | "It is the last control plane Machine: the workload cluster would be lost with it. To remove the cluster, delete the Cluster."                                                   |
| Another of the same control plane is going                      | "demo-cp-2, of the same control plane, is being deleted. Wait until it is replaced: one at a time."                                                                              |
| No other member is healthy for certain                          | "The deletion would stop halfway, with its Pods already moved: no other Machine of the control plane is healthy: demo-cp-2 and demo-cp-3."                                       |
| etcd would lose its quorum for certain                          | "The deletion would stop halfway, with its Pods already moved: etcd, the database of the control plane, would have 1 healthy of 2 members, and needs 2. Not healthy: demo-cp-3." |
| The Machine went while its details or its confirmation are open | "The Machine is not there any more."                                                                                                                                             |
| It cannot be read again meanwhile                               | "The Machine could not be read again, so what this rests on is not known."                                                                                                       |

What can hold it:

| When                                                                                                   | Its words                                                                                                                           |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| It is drained, with no limit                                                                           | "Moving the Pods has no limit of time: one that may not be moved holds it."                                                         |
| It is drained, with a limit, and its volumes are waited for next                                       | "After 10m it stops waiting for the Pods."                                                                                          |
| It is drained, with a limit, and an annotation leaves out the wait for its volumes                     | "After 10m it stops waiting for the Pods, and goes on."                                                                             |
| Its volumes are waited for, and it is not drained, or with a limit                                     | "The volumes of its Node have to be detached first, with no limit of time: a Pod that stays keeps its own."                         |
| The same, with a limit for the volumes                                                                 | "The volumes of its Node have to be detached first: it waits for 5m at most."                                                       |
| Its Cluster has "Workload cluster unreachable", and a wait, or its end, has no limit of time           | "The workload cluster does not answer: the deletion can wait for as long as that lasts."                                            |
| The same, and each wait that there is has a limit, and nothing else needs that cluster                 | "The workload cluster does not answer: the deletion can wait well past these limits, then it goes on by itself."                    |
| It has hooks that its control plane does not take off; one before the drain only if waited for         | "It waits until somebody takes off:" and the whole keys                                                                             |
| It, or its Cluster, is paused                                                                          | "It is paused, by itself or with its Cluster: nothing moves until the pause ends."                                                  |
| Its KubeadmControlPlane alone is paused                                                                | "Its control plane is paused: the deletion stops halfway, with the Pods already moved, until the pause ends."                       |
| Its MachineSet alone is paused                                                                         | "Its MachineSet is paused: no new one is made until the pause ends."                                                                |
| Its MachineSet makes no new one and its MachineDeployment does, which is paused as a whole             | "Its MachineDeployment is paused: no new one is made until the pause ends."                                                         |
| The same, and its rollouts alone are paused                                                            | "The rollouts of its MachineDeployment are paused: no new one is made until they are resumed."                                      |
| The same, and its current MachineSet alone is paused                                                   | "The current MachineSet of its MachineDeployment is paused: no new one is made until the pause ends."                               |
| Its MachineSet has more Machines than it wants only with those that are being deleted                  | "Other Machines of its MachineSet are being deleted already: the new one can wait until they are gone too."                         |
| The current MachineSet has the whole number to make, and has it only with those that are being deleted | "Other Machines of its MachineDeployment are being deleted already: the new one can wait until they are gone too."                  |
| Its MachineDeployment makes the new one by a rollout, whose new Machines are not all available         | "The new Machines of its MachineDeployment are not all available: the new one can wait until they are."                             |
| A MachineSet makes the new one, and the control plane waits for an upgrade of the topology             | "The control plane waits for its upgrade to v1.37.0: the new one can wait until it is done."                                        |
| The same; else, the control plane is provisioning or upgrading                                         | "The control plane is upgrading: the new one can wait until it is done."                                                            |
| The same; else, the versions of the two do not go together                                             | "Its MachineSet is at v1.36.4 and the control plane at v1.37.0: the new one can wait until they are the same."                      |
| Its KubeadmControlPlane makes the new one, and waits for an upgrade of the topology                    | "Its control plane waits for its upgrade to v1.37.0: no new one is made until that begins."                                         |
| The same, and another of its Machines has no Node, or is not healthy or not known to be                | "Its control plane makes a new one only once its other Machines are healthy. Not healthy, or not known: demo-cp-2."                 |
| Its control plane may refuse, by conditions that are not known                                         | "Its control plane may refuse to let it go, with its Pods already moved: whether demo-cp-2 and demo-cp-3 are healthy is not known." |
| A KubeadmControlPlane owns it, manages etcd and is initialized, and its remediation can be forced      | "Force remediation is safer here: the control plane checks its etcd before the Pods are moved, not after."                          |

Once the current MachineSet has the whole number to make, no pause of its
MachineDeployment or of the older MachineSet has a line: it waits for none of them.

That its Pods have been moved is said, here and above, only of a Machine whose Node
is drained first: the same words are there without it for one with no Node, or that is
marked not to be drained.

### Marking a Machine

The rules are P1 to P4, P6 and P7 of
[SPEC-0021](../specs/SPEC-0021-actions-on-machines.md). Every word is in
`MACHINE_MARK_WORDS` of `src/common/views/words.ts`; the names below are those of
an example.

- **An icon, or an item of the menu.** Delete is an icon, since it needs no word
  beside it and is looked for in a hurry. The three marks are rarer, and no sign
  would tell one from another: they are items, in words, of a menu beside the
  icon, whose button has the sign `more_vert` and is named "More actions". The
  menu is there where the icon is, and stays, with its items off, on a Machine
  that is being deleted, so that the reason can be read.
- **A mark that is set turns its item** into the one that takes it off: "Mark to
  go first" into "Unmark as first to go", "Force remediation" into "Withdraw the
  remediation", "Skip remediation" into "Stop skipping remediation". A mark is
  set when its annotation is there, whatever its value, "false" included.
- **An item that is off** is as faint as one that Freelens disables, and has its
  reason in a second line, which is not, and is its description for a screen
  reader. It has `aria-disabled`, never `disabled`: the
  arrows reach it, and a click, Enter or Space on it does nothing and leaves the
  menu open. The first reason that holds is said, in the order of the table
  below, and while the confirmation is open it is its state. The reasons of the
  owner count only when no health check that watches the Machine has an external
  remediation. An item that takes a mark off is off only with the first two.
- **Escape** in the open menu closes the menu alone, and the focus goes back to
  its button; the next one closes the drawer. The button has the focus again
  after a confirmation too, since its item went with the menu.
- **The confirmation** has the item as its button and at the start of its title,
  "Mark to go first: Machine demo-md-0-abc". "What is written" is one line,
  `metadata.annotations[cluster.x-k8s.io/delete-machine]: not set -> ""`, or
  back. The name is typed for Force remediation, and for Mark to go first while a
  kubeadm control plane is removing Machines, or while whether it is is not known;
  never to take a mark off.
- **Who can set it again**: "another-tool set this mark, and can set it again."
  for a manager that is neither of the project, nor Freelens, nor `kubectl`, and
  "The template of its MachineSet sets this mark, and puts it back." for one of
  the project, which writes a mark only from a template.
- **The notification** says what is so already, and not "Asked to", since the
  whole effect of a mark is there once it is accepted: "Machine demo-md-0-abc is
  marked to go first.", "Remediation is skipped for Machine demo-md-0-abc.", "The
  mark is off Machine demo-md-0-abc." Force remediation asks others to act, so it
  says "Asked to remediate Machine demo-md-0-abc. Its details show how far it
  is.", or, for an answer that came late, "Machine demo-md-0-abc is marked to be
  remediated."

Why an item is off:

| Item                            | When                                                                                      | Its words                                                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All three                       | The Machine is being deleted                                                              | "It is already being deleted."                                                                                                                                        |
| All three                       | The Machine went, or cannot be read again, while its details or its confirmation are open | The words of the icon Delete for the same                                                                                                                             |
| Force remediation               | Its Cluster, the Machines of it, its owner or the health checks are loading               | "Still loading what this rests on."                                                                                                                                   |
| Force remediation               | Its remediation is skipped                                                                | "Remediation is skipped for this Machine. Stop skipping it first."                                                                                                    |
| Force remediation               | The health checks were not read                                                           | "The health checks were not read, so who would act on it is not known."                                                                                               |
| Force remediation               | No health check watches it                                                                | "No health check watches this Machine, so nothing would act on it."                                                                                                   |
| Force remediation, by its owner | No controller owns it                                                                     | "Nothing owns this Machine, so nothing remediates it."                                                                                                                |
| Force remediation, by its owner | Its owner is being deleted                                                                | "Its KubeadmControlPlane is being deleted, and all its Machines with it."                                                                                             |
| Force remediation, by its owner | A MachinePool or a control plane of another kind owns it                                  | "Its MachinePool does not remediate its Machines."                                                                                                                    |
| Force remediation, by its owner | It is the only Machine of a kubeadm control plane that has started                        | "It is the only Machine of its control plane, which cannot replace it."                                                                                               |
| Force remediation, by its owner | Its MachineSet is not the current one                                                     | "Its MachineDeployment is replacing it already, or will when its rollouts are resumed."                                                                               |
| Force remediation, by its owner | The same, and the strategy of its MachineDeployment is `OnDelete`                         | "Its MachineSet is not the current one, and remediates none. The strategy of its MachineDeployment is OnDelete: a Machine is replaced only when somebody deletes it." |
| Force remediation, by its owner | The conditions of the other members prove that etcd or the components would not hold      | "Its control plane would refuse: no other Machine of the control plane is healthy: demo-cp-2 and demo-cp-3.", or the words on etcd of the icon Delete                 |
| Mark to go first                | No controller owns it                                                                     | "Nothing scales it down."                                                                                                                                             |
| Mark to go first                | A kubeadm control plane owns it, and that, its Cluster or the Machines of it are loading  | "Still loading what this rests on."                                                                                                                                   |
| Mark to go first                | Its owner is being deleted                                                                | "Its KubeadmControlPlane is being deleted, and all its Machines with it."                                                                                             |

What the confirmations say:

| Confirmation                       | What happens then                                                                                                                                                                                                                                                                                                                                              | What can hold it, or what else                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Mark to go first, by a MachineSet  | "Nothing is deleted now. When its MachineSet scales down, this Machine goes first."                                                                                                                                                                                                                                                                            | In a MachineDeployment, "Its MachineDeployment can take a Machine of an older MachineSet before it." |
| The same, by a KubeadmControlPlane | The same with its kind; while it is Upgrading, Rolling out or Scaling down, in its place, "Its control plane is removing Machines now: its next step can delete this one, up to date or not.", or, where that is not known, "Whether its control plane is removing Machines now is not known: if it is, its next step can delete this one, up to date or not." | "A rollout takes it first too.", but while it is removing Machines, or that is not known             |
| The same, by another owner         | "Its MachinePool may follow the mark, and need not."                                                                                                                                                                                                                                                                                                           | Nothing                                                                                              |
| Unmark as first to go              | "When its MachineSet scales down, it goes by the usual order.", or, with no controller, "Nothing scales it down."                                                                                                                                                                                                                                              | Who can set it again                                                                                 |
| Force remediation                  | The lines of the list below                                                                                                                                                                                                                                                                                                                                    | The lines of the list below                                                                          |
| Withdraw the remediation           | "The health check judges it again. A Machine that is healthy stays.", or, with none that watches it, "No health check watches it now, so taking the mark off changes nothing until one does."                                                                                                                                                                  | Who can set it again                                                                                 |
| Skip remediation                   | "Its health checks leave it out: it is not replaced when it turns unhealthy. It can still go by a scale down, a rollout or a deletion.", or, with none that watches it, "No health check watches it now. The mark counts if one does later."                                                                                                                   | While it is Remediating, "A remediation has begun already, and goes on."                             |
| Stop skipping remediation          | "Its health checks look at it again, and can replace it at once if it is unhealthy.", or, with none that watches it, the words of the row "Withdraw the remediation" for the same                                                                                                                                                                              | Who can set it again                                                                                 |

Force remediation says, under "What happens then":

- with a health check that asks the owner, for a kubeadm control plane but one
  that is not initialized yet, which checks nothing, first,
  "Its control plane checks that it can do without it. If it cannot, nothing is
  deleted, and the details say why.";
- with the same, by the owner, "The health check demo-md-0 declares it
  unhealthy, and its MachineSet deletes it, as with Delete: its Pods are moved
  first, and a new one is made." Where the view does not know both of these, or
  one is not so, the sentence ends at "as with Delete.", and the lines of the
  confirmation of Delete on the Pods, on the Node and on the new Machine follow
  it;
- when another health check has an external remediation, for an owner that would
  do nothing, its reason of the table above in the place of these lines, and no
  line for a Machine that no controller owns;
- for each health check with an external remediation, "The health check demo-ext
  asks an external controller to repair it, in its own way.";
- last, "From then on it counts as not ready and not available, until it is
  deleted or you withdraw this."

Under "What can hold it", the first and the lines of Delete only where the owner
is the one to act: "It can wait behind other remediations: the details say so.";
for each health check that is held back, the words of its row Held back, after
"The health check demo-md-0 is held back."; "With this one too many Machines are
unhealthy: demo-md-0 then starts no remediation at all, this one included, until
fewer are."; and the lines of Delete, but for those that are not true of a
remediation, where the control plane is asked before the Pods are moved, and an
owner that is paused, or whose new Machine is held back, deletes nothing: "Its
control plane may refuse to delete it: whether demo-cp-2 is healthy is not
known.", "Its control plane is paused: it deletes nothing until the pause ends.",
"Its MachineSet is paused: it deletes nothing until the pause ends.", "The
control plane waits for its upgrade to v1.37.0: its MachineSet can delete
nothing until it is done.", "The control plane is upgrading: its MachineSet can
delete nothing until it is done.", "Its MachineSet is at v1.36.4 and the control
plane at v1.37.0: it can delete nothing until they are the same." and "Its
control plane waits for its upgrade to v1.37.0: it deletes nothing until that
begins." That the other members of its control plane are not healthy has no line: in
the place of one that it remediated a control plane makes the new one all the same.
With a workload cluster that does not answer the line is always the one with no limit,
since the health check judges nothing before it answers. When the owner is not the one
to act, the line of Delete on a pause of
the Machine or of its Cluster stays, since that pause stops the health check too.
Under "What is not undone": "Until the deletion begins you can withdraw it. After
that it cannot be stopped."

### The kubeconfig of a workload cluster

The section "Access" of the details of a Cluster comes after its control plane,
in the drawer of the page, in the panel of the details of Freelens and at the
root of the tree, and nowhere else (SPEC-0022, P1). Every word of it is in
`ACCESS_WORDS` of `src/common/views/cluster-access.ts`. "md" is an example:

| Row        | When                                                               | What it says                                                                                                                                                         | Buttons              |
| ---------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Freelens   | The cluster was not added                                          | "Not added from here"                                                                                                                                                | Add to Freelens      |
| Freelens   | It was added                                                       | "In Freelens, connected", "In Freelens, connecting" or "In Freelens, not connected"                                                                                  | Open, Update, Remove |
| Freelens   | One of the same name was added, for a Cluster made before this one | "In Freelens for an earlier Cluster of this name"                                                                                                                    | Update, Remove       |
| Credential | It is in Freelens                                                  | "Client certificate, ends" with the instant and the time left, as in the section Certificates; or "Token: it can end within minutes, and Freelens cannot tell when." | None                 |
| Address    | The server of the kubeconfig is not the endpoint of the Cluster    | "10.0.0.7:6443, from the kubeconfig: it is not the endpoint of the Cluster."                                                                                         | None                 |
| Kubeconfig | Always                                                             | "Secret md-kubeconfig"                                                                                                                                               | Download             |

- **The end of the certificate** is a warning in its last 30 days and an error
  once past. It is no health of the Cluster and no issue of it.
- **Off, with why**: Add, Update and Download, with "The control plane has no
  address yet.", "The Cluster is being deleted." or "The Cluster is not there
  any more.". Open and Remove stay on then: they touch the entry of Freelens
  alone, which outlives the Cluster. They are off too, with "Freelens does not say
  which cluster this is, so nothing can be done from here.", while the frame has
  no cluster of the catalog or the Cluster has no uid.
- **The focus** goes to the first button of the section when the button that was
  pressed leaves it, as Add after an add and Remove after a removal.
- **The accessible name** of each button holds the words that it shows and names
  the cluster: "Add to Freelens: md", "Open md in Freelens", "Update the
  kubeconfig of md", "Remove md from Freelens" and "Download the kubeconfig of
  md".
- **Open** asks nothing, as a click in the catalog does. The other four open the
  shared confirmation, "Add the cluster md to Freelens", "Read the kubeconfig of
  md again", "Download the kubeconfig of md" and "Remove md from Freelens",
  whose buttons read "Add to Freelens", "Update", "Choose the file" and
  "Remove".
- **The confirmation has titles of its own** in three places: "Read from" for
  the management cluster, but for Remove, which reads nothing and says
  "Management cluster"; "What is read and written" for the list; and "Keep in
  mind" for the last part, which says that the credential is an administrator's
  and that nothing takes it back; for Add and Update also until when the file
  stays; and for Remove only that the credential still works until it ends.
- **In the catalog** the menu of an entry of this extension has "Remove from
  Freelens" and "Settings". No frame of a cluster is there, so the shared
  confirmation is not either: the `ConfirmDialog` of the host asks in the same
  words, and the outcome, a failure too, is a notification that the extension
  gives by itself. It is the one place with that dialog.
- **A cluster that left Freelens at the start**, because what was kept about it
  is not valid, is told by an error that stays until it is closed, and so are one
  that could not be read this time and a file that could not be deleted, with its
  path. A file that an earlier removal had left, and that is deleted now, is told
  by a notification that is no error.
- **When another cluster of the catalog has the name of the Cluster**, the
  confirmation of Add says "md (default, management) appears in the catalog" and
  "until you remove md (default, management) from Freelens": the name that the
  entry will have. Its title goes on naming the Cluster.

| End                                 | Where        | Its words                                                                                                                                                                                       |
| ----------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Added                               | Notification | "The cluster md is in Freelens. Open it from its details or from the catalog."; for Update "Freelens has the kubeconfig of now for md."                                                         |
| Saved                               | Notification | "The kubeconfig of md is in <path>. It is an administrator credential: keep it to yourself."                                                                                                    |
| Removed                             | Notification | "The cluster md is no longer in Freelens."; as an error, when its file stayed, "It could not delete <path>, which holds a credential: delete it yourself."                                      |
| The dialog of the system was closed | Nowhere      | None: the confirmation is as it was                                                                                                                                                             |
| Refused by the API server           | Confirmation | "The cluster did not give the Secret. Nothing was kept." and the message as it came; for a 404 also "The control plane writes it once it has an address and its certificates: try again later." |
| Not a kubeconfig that can be added  | Confirmation | "This kubeconfig runs a command, so it was not added. Nothing was kept. Download it to read it.", with one of eight reasons                                                                     |
| A Secret with no kubeconfig         | Confirmation | "The Secret md-kubeconfig holds no kubeconfig. Nothing was kept."                                                                                                                               |
| The disk refused                    | Confirmation | "The file could not be written: ENOSPC. <path> Nothing was kept."; or "<path> may hold a part of the credential: delete it."                                                                    |
| Another one is on its way           | Confirmation | "Freelens is still busy with another kubeconfig, or its window to choose a file is open. End that first, then try again."                                                                       |
| No answer                           | Confirmation | "The cluster did not answer. Nothing was kept."; of the main process, "Freelens did not answer: look at the section Access before you try again."                                               |
| Main did not take the message       | Confirmation | "Freelens did not take this request, and nothing was done. Close the details, open them again and try once more."                                                                               |
| Open, of an entry that is gone      | Notification | "The cluster md is not in Freelens any more: add it again."                                                                                                                                     |

For an Update, "The file of before is still there." stands in the place of
"Nothing was kept." Where no confirmation is there to say an end, an error that
stays until it is closed does: for "Open", which has none, for a confirmation
that was closed meanwhile, and in the catalog.

An upgrade says "version" where the table says "number": "This version changed
while you were here: it was v1.35.2 and is now v1.36.4.", "Checking the version
with the control plane. Nothing is written." and, after the why of "Not checked",
"If it refuses v1.36.4, the upgrade does not start, and the version cannot go
back." A check that cannot be made at all is not that state, but a line of "Look
at this first". A reason that turns Upgrade off while its confirmation is open is
said there with the same words, after "Changed" when the version changed too.

Upgrade is off for the first of these that holds (SPEC-0025, P2):

| When                                                                      | Its words                                                                                                                                                                         |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Cluster is paused, by its field or its annotation                     | "This Cluster is paused. It would take the version, start nothing, and could not go back to v1.36.4. Resume it first."                                                            |
| The Cluster is Provisioning, and its control plane is not initialized yet | "The control plane is still being created."                                                                                                                                       |
| Every part has the version, and the hook AfterClusterUpgrade is pending   | "Every part has v1.37.0, and the Cluster still waits for its hook AfterClusterUpgrade. Another version can be asked after it."                                                    |
| An upgrade is on, in any other case                                       | "The upgrade to v1.37.0 is not finished. Another version can be asked once every part has this one." and, for each part that is kept back, "md-1 waits: its upgrade is deferred." |
| An entry of the topology has a version of its own                         | "md-0 has a version of its own, which this release of Cluster API accepts and does not follow: the upgrade would take md-0 along."                                                |
| The class was read, and is not there                                      | "Its ClusterClass is not there, and no version can be asked without it."                                                                                                          |
| The class lists no later version                                          | "The class lists no version after v1.37.0."                                                                                                                                       |
| The version of now is no semantic version                                 | "The version of now cannot be compared with another."                                                                                                                             |
| The Cluster, its class or its parts are still loading                     | "Still reading its parts."                                                                                                                                                        |

The text field refuses, under it and with the first of these that holds
(SPEC-0025, P3):

| Typed                                                                         | Its words                                                           |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Nothing, or no whole version                                                  | "Write the whole version, such as v1.37.0."                         |
| The version of now                                                            | "It is the version of now."                                         |
| One that comes before                                                         | "It comes before v1.36.4, and a version cannot go back."            |
| Another build metadata alone, with a class not read                           | "Whether the class allows this is not known: it could not be read." |
| More than one minor up, with a class that has neither a list nor an extension | "At most one minor at a time: up to v1.37."                         |

A choice with nothing chosen says "Choose a version." as it opens, in the color of
a hint, since nobody did anything wrong yet. The lines of "Look at this
first", in their order (SPEC-0025, P8):

| When                                                                                  | Its words                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The control plane, a KubeadmControlPlane, is not Healthy                              | "The control plane is Degraded. It replaces a Machine only while the others are well, so the upgrade can wait, or stop halfway."                                                                                                                                                                      |
| It is not Healthy, and is no KubeadmControlPlane                                      | "The control plane is Degraded: the upgrade can wait, or stop halfway."                                                                                                                                                                                                                               |
| It is Rolling out, Scaling or Remediating                                             | "The control plane is rolling out already: the upgrade adds to it."                                                                                                                                                                                                                                   |
| A part of the workers is not Healthy                                                  | "md-0 is Degraded: its replacement can stop, and what comes after it waits."                                                                                                                                                                                                                          |
| A part is paused by itself, or the rollouts of a MachineDeployment are                | "md-0 is paused: it replaces nothing until its pause ends, and what comes after it can wait until then."                                                                                                                                                                                              |
| The same, of one of the workers with no Machine, or that an annotation keeps back too | "md-0 is paused: it replaces nothing until its pause ends.", in its place                                                                                                                                                                                                                             |
| `TopologyReconciled` is False, and weighs as a failure                                | "The topology of the Cluster is failing, as the row Reconciled says. The version would be taken, and nothing starts until that is solved."                                                                                                                                                            |
| The topology has MachinePools, and the workload cluster is unreachable                | "The workload cluster is not reached, and with MachinePools Cluster API refuses an upgrade then."                                                                                                                                                                                                     |
| The class has an extension for the plan                                               | "Nothing checks v1.37.0 before the write: the class asks its extension for the steps after it. If the extension or the control plane refuses, the upgrade does not go on, and the version cannot go back."                                                                                            |
| The class, or the control plane, was not read                                         | "Not checked with the control plane: the ClusterClass could not be read. If it refuses v1.37.0, the upgrade does not start, and the version cannot go back."                                                                                                                                          |
| An annotation of the topology keeps a part back                                       | "md-1 stays at v1.35.2: its upgrade is deferred. Until that annotation is removed the upgrade is not finished, no other version can be asked, and a Machine of it that is lost is not replaced." and, when the workers have a stop before the last step, "The control plane waits for it at v1.38.1." |
| A MachineDeployment replaces its Machines under `OnDelete`                            | "md-0 replaces a Machine only when you delete it. The upgrade is not finished before."                                                                                                                                                                                                                |
| An annotation can hold the start                                                      | "The annotation <key> can hold the start until somebody removes it."                                                                                                                                                                                                                                  |
| An annotation turns off the checks on the version                                     | "The annotation <key> turns off the checks of Cluster API on this version."                                                                                                                                                                                                                           |

"Create Cluster" is the form of two panes: the fields at the left, the exact
object at the right. What it adds to the rules above (SPEC-0024, "The form"):

- **Where it is** (P1). An action that makes an object is on the page of its kind
  and in the details of what it starts from. On the page of the Clusters it is
  the round button of the host, with the tooltip "Create Cluster", which is
  always there, since the host gives it no state off: the form says what is
  missing. In the drawer of a ClusterClass, over the list of the classes, it is a
  button of the toolbar, which fills the class; the node of a class in the tree
  and the panel in the details of the host have none.
- **The button of a class that is off** says why, as that of any other action:
  "This ClusterClass is not ready: <message>.", "This ClusterClass is being
  deleted.", or that Cluster API has not read the last change of the class yet. It
  is an `ActionButton`, which on the title of a drawer keeps the color of the
  title also while it is off.
- **A row** has, from the top, its label, its control, what stands beside it, then
  the words of the form, then those of the project as they came. All of them are
  tied to the control for a screen reader. A field that must be filled has an
  asterisk, and "required" for a screen reader.
- **What the form fills** (P3) is what the user did not type: it is filled again
  when the class or the namespace changes, and what was typed stays while it has
  a place. What an empty field means is said beside it, "Left empty: 1.", but not
  beside one that must be filled.
- **A missing value and a wrong one** (P7). A missing one is said under its field
  once the user left it, "Required." or "The class requires it.", and until then
  by the line over the buttons alone, "Still to fill in: region, zones.", each
  name a button that goes to its field. A wrong one is said at once, in the words
  of what is right: "Write the whole version, such as v1.36.1.", "From 10 to
  250." A hint, such as that of an even number of control plane Machines, leaves
  the button on. The mark of a problem has the tone of an error, and its words
  keep the color of the text.
- **A refusal of the project** (P9) stands under its field, whole and as it came.
  One with no field is in the list over the buttons, which says how many are at
  the fields: "2 values are refused, at region and zones." The next change takes
  both away.
- **What is closed.** The variables that the class does not require, or that have
  a default, are under "4 more variables, not set", and the network under its
  title. A problem or a refusal in a closed part opens it, once for each such
  field and for each answer, and the user can close it again, but not over a
  field that is still to fill in.
- **A variable** (P5, P6) has the control of its schema, by a closed list: a
  text, a number, a choice, a box with a field for each member; any other schema
  takes JSON, and says why. "as JSON" turns any of them into that text, with what
  was typed for another class and has no place in the field of this one, and back
  only when the value can be kept. A text of several lines, pasted in a field of
  one, does it by itself, and the field says so: "It has more than one line, so it
  is written as JSON." "Not set", an empty text and the default are three things,
  each with its words, and only what was set is sent.
- **The box of a ClusterResourceSet** (P3) adds the labels that the set looks for.
  When the labels of the form do the contrary of what the box says, a line under
  it says so, tied to the box for a screen reader. It is a hint: under a ticked
  one "It does not take the Cluster: it needs cni=calico, and the Cluster has
  cni=cilium.", with each pair that differs, and under a clear one "The labels of
  the Cluster make this set take it too."
- **The object** (P2) is YAML in a box that takes the focus and scrolls, read
  only, with the Copy of the host; a part with nothing in it is not there. Under
  it, "The cluster adds" lists the variables that the check answered with and the
  form did not send, with their values; with none it is not drawn.
- **Its words are of asking.** "What happens then" says how many Machines Cluster
  API makes, that it takes minutes and can cost money, and that only the details
  of the Cluster show whether it can. When the create was accepted with the form
  still open, those details open by themselves; no view says that the Cluster is
  made because a condition says so.

## What the details never show

The details of a KubeadmConfig, a KubeadmConfigTemplate, a KubeadmControlPlane,
a KubeadmControlPlaneTemplate, a ClusterClass, a Cluster and of every object of
a provider leave the annotations out of the metadata of the host, through
`hideFields`, and show them in a row of their own, every annotation but
`kubectl.kubernetes.io/last-applied-configuration`, whose presence alone they
say: the host shows that annotation, which copies the spec of an object applied
with `kubectl apply`, and the spec of these kinds can hold the fields that
SPEC-0001, A3 never shows (SPEC-0001, R3.36; SPEC-0005, P20). The host, which
the extension cannot change, still shows it: in the details of the host of an
object of a provider, to which the link of SPEC-0001, A6 leads, and, for a
Cluster, in its metadata in the drawer of the host that holds the panel of the
extension, just above the panel (SPEC-0005, P20). The annotations that the
template of a MachineDeployment, of a MachineSet, of a MachinePool or of a
KubeadmControlPlane gives its Machines follow the same rule in the section
Template of its details (SPEC-0010, P2), and so do those that a
KubeadmControlPlaneTemplate gives the control planes made from it and their
Machines (SPEC-0011, P13).

The kubeadm configuration of a KubeadmControlPlane and that of a
KubeadmControlPlaneTemplate never show: the details of each say so in a row of
their own, "not shown", with why (SPEC-0011, P4, P13). The managed fields of
both, and of a KubeadmConfig and a KubeadmConfigTemplate, can hold values of it
in the names of their fields, as those of an extra argument: in place of the
Managed Fields of the host, their details show who wrote the object, one line
for each manager as "kubectl: Apply" or "manager: Update (status)", and "The
fields that each wrote are not shown, since their names can hold values of the
kubeadm configuration.". The details of the host, which the extension cannot
change, still show them. The managed fields of every other kind are those of the
host (SPEC-0011, "Notes and deviations").

The kubeadm configuration of a KubeadmConfig and that of a KubeadmConfigTemplate
show, at their nodes in the tree of a Cluster alone, as a summary that the
maintainer decided on 2026-12-25: numbers, booleans and words of a closed set
("Words"). No other text of it shows, neither the path of a file, nor the name
of a user, nor the name or the key of a Secret, and nothing inside its three
kubeadm sections shows; the row Content says that it is not shown, and why. One
function, `kubeadmConfigSummaryOf` of
`src/common/views/kubeadm-config-summary.ts`, reads the spec of the two kinds,
and no other module of a view does: the check of Safety fails on any other that
names `files`, `users`, a list of commands, `ignition` or one of the three
kubeadm sections, and on that module when it names one of the members that hold
a text of theirs (SPEC-0014, P10, "Safety").

The details of a Cluster show the names of its variables, those that a part of
its topology overrides among them, and those of a ClusterClass the names of its
variables and of its patches, those that its status holds among them, never
their values, which can carry the fields of SPEC-0001, A3 and whatever a user
writes there (SPEC-0005, P20). Beside a name, the details of a ClusterClass show
the members that are a boolean, a word of a closed set or a name alone, as the
maintainer decided on 2026-12-08: whether a variable is required, its type, who
defines it and whether its definitions conflict; whether a patch is inline or
external, whether it has a condition, and what its selectors match. A default,
an example, a description, any other text of a schema, a JSON patch, the text of
an `enabledIf` and a setting of an external patch are never read there. One
module of `src/common/views/`, `variable-names.ts`, reads the variables, the
overrides and the patches for the details, and no other module of a view reads
them but the one of the form below; the check of Safety asserts both, the second
by the words, and the first by a closed list of the members that the code of that
module may name, so that any other member fails it without being listed
(SPEC-0012, P1).

There is one exception, in the form that creates a Cluster from a ClusterClass
and nowhere else (SPEC-0024, P13). It shows, of each variable of the class, the
default, the example, the entries of its enum, the description, the limits and
the messages of its rules, since without them it would be a list of names; and
what the user writes, in clear, a value whose format is `password` included,
since the object beside it shows it and the Cluster keeps it so, which the form
says. It never shows what a Cluster that exists sets, nor anything of a patch.
None of this goes to a notification, a log, an address or the storage of the
host, and it is gone when the form closes: a notification about a create that was
refused says so with none of the words of the cluster, which can repeat a value.
One module, `variable-schemas.ts`, reads those schemas, under a closed list of
members of its own.

The details of a MachineHealthCheck, and those of a ClusterClass for the health
check of a part, show what a user wrote there only when its form says that it is
a number, a word of a closed set or a name: the type of a condition to check
when it matches the pattern that the schema gives a condition of a Machine, its
status when it is `True`, `False` or `Unknown`, a range when it is `[a-b]`, a
limit when it is a whole number or a percentage. For a condition of a Node the
schema leaves the type and the status free, so any text can stand there. Any
other value reads "not shown: not <what it should be>", as "not shown: not a
condition type", in no tooltip either, and its line stays, so that the count
holds. An expression of `unhealthyExpressions` and its message are free text:
the details say how many there are, and show none (SPEC-0013, P7, F10, "Notes
and deviations").

The section Events never shows the message of an event whose reason is
`FailedInitialization` or `FailedScaleUp`, whoever wrote it: with these reasons
the controller of the KubeadmControlPlanes can repeat the refusal of a
KubeadmConfig that it makes, and in it a whole entry of `files` or of `users`,
the content of a file or the password hash of a user, among the fields that
SPEC-0001, A3 never shows (SPEC-0001, R3.36; SPEC-0017, E10). In its place the
cell reads "Not shown: it can repeat the kubeadm configuration of the control
plane. The details of the host show it." Every other message of an event is
shown whole, as the maintainer decided on 2026-12-25, in that section alone,
never in a tooltip or in a log. One function holds the cut, `shownMessage` of
`src/common/status/shown-message.ts`, which `src/common/views/events.ts` calls
where it reads the message of an event (SPEC-0014, P12; SPEC-0017, P4).

The message of a condition can repeat the error of a file of a kubeadm
configuration, which holds the path of the file or the name and the key of its
Secret, and can quote a word of its content. So a line of any condition that
holds "Failed to prepare spec.files:" shows up to that colon, then "(the rest is
not shown: it can quote a file)", the lines after it that belong to the same
error go, and the other lines of the message stay. A deprecated condition with
the reason `DataSecretGenerationFailed` holds that error alone, and "(not shown:
it can quote a file)" stands in the place of its whole message. The
KubeadmConfig, the Machine or the MachinePool that mirrors it and what sums up
that Machine then say at most that a file could not be prepared, as the
maintainer decided on 2026-12-25. `shownMessage` makes these two cuts as well,
and the status model calls it where it reads a condition, of any object and
before anything is made of the message, so that no view and no search has the
rest (SPEC-0014, P12).

The `TopologyReconciled` of a Cluster can repeat the refusal of a
KubeadmConfigTemplate, or of another object of the kubeadm kinds, that the
patches of its class made not valid, with a whole entry of `files` or of `users`
in it, and what sums that condition up can repeat it too. The same function
takes the refused value out of the message of any condition, for an entry of
`files`, of `users` or of `bootstrapTokens` and for a field of
`joinConfiguration.discovery`: "(not shown: it can hold a file, a password or a
token)" stands in its place, after the path of the field and before why it was
refused, which show as written. Where the end of the value is not found, "(the
rest is not shown: it can hold a file, a password or a token)" stands in the
place of the rest of the line (SPEC-0014, P12, and its "Notes and deviations",
"A refusal that a topology repeats").

The message of a condition of a kind of the Cluster API Operator shows each
address in it, from its scheme to the quote that closes it or to the next space,
as its scheme, its host and its port alone, or as its scheme alone when it does
not parse or when an `@` stands in its path, its query or its fragment, and the
rest as written: an error of the operator can repeat an address that a user
wrote, with a password in it. The same function makes that cut, and the status
model calls it where it reads the condition, before anything is made of the
message, so that no cell, no tooltip, no section and no search has the whole one
(SPEC-0014, P12; SPEC-0016, P7). A piece of a refused address that the error
quotes after it, as a port, reads "(not shown)".

The details of an ExtensionConfig, its list and its search never show the path
of a service, the user, the password, the path, the query or the fragment of a
URL, the CA bundle or the value of a setting: whether a path and a bundle are
set, the host, the port and the keys of the settings stand in their place, as
the maintainer decided on 2026-12-25. One module,
`src/common/parsers/extension-config.ts`, reads the two fields that hold them,
and the check of Safety fails on any other that names them (SPEC-0015, P14). The
message of its `Discovered` can repeat the URL that the controller called: it
has each address cut as that of a kind of the operator, by the same function in
the same place, and what that cut can still let through is what SPEC-0014, P12
says of it, a part of a user or of a password written in a form that hides where
the address ends. A condition of any other object that says that a call to an
extension failed, as those of a ClusterClass, of a Cluster and of a Machine can,
has its addresses cut in the same way (SPEC-0014, P12). The annotations of an
ExtensionConfig are in a row of their own, as those of a ClusterClass, above,
since the one that `kubectl apply` leaves copies all of these. The Secret of the
CA is a name, never a link and never read. The details of the host, which the
extension cannot change, still show the object whole.

A resource of a ClusterResourceSet, a Secret or a ConfigMap, is its kind and its
name as text in every view: no link, no read and no count of its keys, since
both hold the manifests that the set applies, which can hold credentials. The
hash that a binding keeps of a resource never shows: the extension reads whether
there is one, which tells an apply that failed from a content that could not be
read. The message of the deprecated condition of a set, the text of an error,
which can repeat a value of what was applied, never shows either, and its reason
shows in the words of the extension (SPEC-0014, P6, P8, "Safety").

Of the spec of an object of the Cluster API Operator, the details of a provider
show the settings of a closed list alone. The value of an argument and of an
environment variable, a patch and its target, the address or the selector that
the components are fetched by, an image and a command never show: names and
numbers stand in their place. A Secret and a ConfigMap that it names are text
with a copy control, and are never read. That the names of the feature gates, of
the arguments and of the environment variables show was decided by the
maintainer on 2026-12-25. One module, `src/common/views/operator-settings.ts`,
reads these members, and the check of Safety holds it to them, so that one that
a later release adds is not shown until a spec lists it (SPEC-0016, P9). The
link of the Deployment of a controller opens the details of the host, which do
show the values of its environment variables, as the maintainer decided the same
day (SPEC-0016, P10).

The kubeconfig of a workload cluster never shows, nor any part of its key, of
its certificate or of its token, also not in a refusal: a kubeconfig that cannot
be added is said with a reason of a closed list, since the message of a parser
can quote what it could not read. The section Access and the labels of the entry
in the catalog say three facts of it alone: the host and the port of its server,
whether its credential is a certificate or a token, and when the certificate
ends (SPEC-0022, P3, P9).

## Time and duration

- An instant is the date component of the host, in the time zone that the
  user chose
  (freelens:packages/core/src/renderer/components/locale-date/locale-date.tsx:14-24).
- A duration is the duration component of the host, in its compact form,
  from its start, and it updates as time passes
  (freelens:packages/core/src/renderer/components/duration/reactive-duration.tsx:11-55).
  Its tooltip gives the instant of its start.
- An age is the age component of the host
  (freelens:packages/core/src/renderer/components/kube-object/age.tsx:10-25).
- A duration runs from the time that the project wrote for its start, and is
  never longer than the age of the object. It is `0s` while the start is
  after the clock of the desktop, as the host shows it
  (freelens:packages/utility-features/utilities/src/formatDuration.ts:55-61),
  and there is none where the project wrote no start (SPEC-0003, P34).
- A time that the parser of SPEC-0003 reads as Absent hides its row; one that
  it reads as Unavailable shows N/A, whose tooltip says that the project
  wrote a time that is not valid (SPEC-0003, P30).
- The time at which an event was last seen is the last time of its series, else
  its last time, its first time or its own time, the first of them that is set,
  as the host reads it. The section Events shows the duration since then, with
  the instant in the tooltip; an event with no time, or with one that is not
  valid, keeps its row, reads N/A and sorts last (SPEC-0017, P3, P4).
- A threshold reads as a duration in the same form, as "a warning after
  10m". Where something else gives the instant of the warning, the first 30
  minutes of its Cluster or a wait of `minReadySeconds` (SPEC-0003, P2), the
  instant is said and the duration is not.
- A time that is still ahead and that the view works out, as that at which a
  target of a MachineHealthCheck can turn unhealthy, reads "not before
  <duration>", counted from now, and "due" once it has passed, since only the
  next pass of the controller changes the state (SPEC-0013, P6).

## Departures from the kit

| Directive of the kit                                                                                                                                                                             | This extension                                                                                                                                                                                                                                                                                   | Why                                                                                                                                                                                                                                                                                                                                                                | Decided in                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| A list shows state in two columns ("Status")                                                                                                                                                     | Three: Activity, Condition, Status                                                                                                                                                                                                                                                               | The status model keeps the activities apart from the health, and the activity sets the tone of the health, so they stand side by side                                                                                                                                                                                                                              | SPEC-0004, P7                                |
| What the host already renders is not rendered again ("Details")                                                                                                                                  | In the details of the host, the counters and the conditions show twice: in the panel of the extension and in the section of the host                                                                                                                                                             | The host's section cannot be taken away, and its badges paint a negative condition at rest as an error; the panel carries the weights and the notes                                                                                                                                                                                                                | SPEC-0004, P16                               |
| Pending, waiting and in progress take `--colorWarning` ("Status")                                                                                                                                | The tone of progress takes `--colorInfo`; `--colorWarning` is kept for a warning past a threshold and for Blocked                                                                                                                                                                                | The warning of a change that has lasted too long must stand apart from progress, and the words carry the meaning                                                                                                                                                                                                                                                   | SPEC-0003, P31                               |
| Only real timestamps; a time that makes no sense is unavailable ("Status")                                                                                                                       | A start before the creation of the object counts from the creation, and a start after the clock of the desktop gives zero                                                                                                                                                                        | The times of a condition come from the clock of a controller and the creation from that of the API server; the host shows zero for a start in the future                                                                                                                                                                                                           | SPEC-0003, P34                               |
| Stale keeps the last data, with their time and the failure of the refresh ("States that are not the happy one"); nothing important only in a tooltip ("Interaction and performance")             | Stale as the host shows it: its mark of a cluster that it cannot reach, in a tooltip with no time; after a reload of a watch that failed, the rows of the store, with when and why over them; after a refresh of the tree that failed, when and why, and no data                                 | The page reads through the subscription of the host and reads no protected member of a store; these are the signals that the host gives                                                                                                                                                                                                                            | SPEC-0004, P26                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | In the details of the extension, the namespace of an object is the namespace badge, which selects it in the filter, and an owner of Cluster API that the tree does not hold is text; so is an owner of a provider whose kind the tree does not read, as an IPAM pool                             | The metadata of the host would link them to its own details, with their menu and the Delete of a Namespace, which SPEC-0001, A7 keeps away; the owners that the tree holds link to their nodes from SPEC-0005; the tree does not read such an owner of a provider and cannot tell whether it exists; the section Pool of an address links its pool (SPEC-0015, P7) | SPEC-0004, P32; SPEC-0005, P5                |
| Stale keeps the last data, with their time ("States that are not the happy one")                                                                                                                 | The page of the tree has no mark of a cluster that cannot be reached                                                                                                                                                                                                                             | The host draws that mark in the header of its list layout alone, from a dependency that the extension API does not give, and the tree has no list layout                                                                                                                                                                                                           | SPEC-0005, P19                               |
| A list inside an ad hoc view is still the list of the host ("Ad hoc views"); a list stays live through the subscription of the layout of the host, not a reader of the extension's own ("Lists") | The tree is the `Table` of the host, not its list layout, and stays live through the reads of a view of one Cluster, stores of its own that it loads and watches                                                                                                                                 | A tree of many kinds is no list of one kind: the store, the sort and the search of the layout would reorder and cut the hierarchy; the reads of SPEC-0004, P31 say every refusal and failure of their loads, and the refresh of the tree reads again what a watch can lose                                                                                         | SPEC-0005, P6, P9, P23                       |
| Live data are polled at an interval that the panel shows, with a manual refresh ("Interaction and performance")                                                                                  | The tree follows the watches of its stores, with no interval, and has a manual refresh in its header                                                                                                                                                                                             | The stores of the tree, its own, bring each change through their watches, as the stores of every view of the extension do; the refresh reads again what a watch can lose, as the reload after a 410 does                                                                                                                                                           | SPEC-0005, P23                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | The remediation template of a MachineHealthCheck is text, in the tree and in the details of the check: its kind, its name and its group. The IPAM pool of a claim or of an address is a link in the tree, though the tree does not know that it exists                                           | The views read neither the template nor the definition of its kind, so they have no version for a link (SPEC-0013, P7). Of a pool the tree reads the definition of the kind alone, which gives the link; its tooltip says so, and the details that it opens say when it is not there                                                                               | SPEC-0005, P17; SPEC-0013, P7; SPEC-0015, P7 |
| Every tile and every mark is a door: a count opens the filtered list ("Ad hoc views")                                                                                                            | The counts of a node of the tree are words of its cell Condition, and no control: the row is the door, which opens its details or expands it                                                                                                                                                     | A count that opened something else would be a second target inside a row; the search of the tree keeps the nodes whose health is the word searched                                                                                                                                                                                                                 | SPEC-0005, P11                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | The tenant of a KamajiControlPlane, which the Kamaji extension of the organization shows, is text while that extension is not enabled                                                                                                                                                            | Its view is the panel of the Kamaji extension in the details of the host; without it, nothing of this extension needs the tenant, and no permission on a kind of Kamaji is asked                                                                                                                                                                                   | SPEC-0028, P17                               |
| A form the project has deprecated is shown with a label that says so ("Status")                                                                                                                  | The version that a control plane reports in `status.version` has the label "deprecated" in the details and in the tooltip of the cell of a list, not in the cell                                                                                                                                 | In a cell of one line the label would read as a word on the version, which is the version that the control plane runs                                                                                                                                                                                                                                              | SPEC-0028, P11                               |
| Every tile and every mark is a door: a count opens the filtered list ("Ad hoc views")                                                                                                            | The counts of a card or of a ring of the overview are words of it: the card, or the title of the ring, opens the Clusters that hold an object of its kind that needs a look, and the Clusters of each health have the buttons of the filter of the list; a button under each opens its list      | The card of the host is one button and its legend no control, and a ring is a canvas that the keyboard does not reach; and no page of a kind filters by health, which a count would open                                                                                                                                                                           | SPEC-0006, P4, "Notes and deviations"        |
| Live data are polled at an interval that the panel shows, with a manual refresh ("Interaction and performance")                                                                                  | The overview follows the watches of its list, and those of the read of the providers where that read is followed, with no interval and no refresh                                                                                                                                                | Its reads are those of a list, through the subscription of the host, which reloads a watch that expired, and stores of its own that the host watches; the adapters of the stores report a refresh that failed, and the page says it; an interval would read the same objects again                                                                                 | SPEC-0006, P13                               |
| One entry for each resource ("Navigation")                                                                                                                                                       | One entry and one page for the control planes of every provider, the KubeadmControlPlanes and the kinds of the other providers that the Clusters name, with the Clusters as the store of its list                                                                                                | The kinds of the other providers are known only at run time, so that no page can be registered for each, and the question of the list, which control planes need a look, crosses the providers                                                                                                                                                                     | SPEC-0011, P1                                |
| One entry for each resource ("Navigation")                                                                                                                                                       | One entry and one page for the IPAddressClaims and the IPAddresses: the address of a claim is in its row, and those with no claim are in a notice over the list                                                                                                                                  | A claim and its address are a request and its answer, so one row answers who holds an address and who waits for one; the IPAddress, with no page, stays in the Custom Resources tree of the host                                                                                                                                                                   | SPEC-0015, P1                                |
| A list stays live through the subscription of the layout of the host, not a reader of the extension's own ("Lists"); one entry for each resource ("Navigation")                                  | The list of the providers is the `Table` of the host with a header of its own, fed by the read of the providers and by two stores of the page, and its entry stands for no kind                                                                                                                  | A row is a provider, which the definitions, the inventory, the objects of the operator or the Deployments name, and no object of a store that the layout could show; the notices of the page say every refusal and failure of its reads                                                                                                                            | SPEC-0016, P12, P13                          |
| Restricted names what the user cannot read and the permission that it takes, and every page handles it ("States that are not the happy one")                                                     | A refusal of the read of the controllers of the providers, and what that read did not cover, is said in the part of the providers of the overview, over the table of the page of the providers, and in the details of a Cluster and of a node, and by no notice over another list or over a tree | It takes no row and changes no cell; it is the standing state of a user whose rights stop at some namespaces, whom a notice on every page would teach to pass over notices; and the same lack of knowledge had no notice before (SPEC-0004, P2)                                                                                                                    | SPEC-0006, P20                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | The KubeadmConfig that a Machine or a MachinePool names is a button that opens its node in the tree of their Cluster, shown with no read of the object, so also for one that does not exist, which the tree then says                                                                            | The list of the kind returns join tokens in clear, and the details of the host hold its edit, its delete and its whole content: the tree is the one view that lists it, as the maintainer decided on 2026-12-08; SPEC-0014 gives the kind no page (SPEC-0014, P9)                                                                                                  | SPEC-0010, P11                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | The KubeadmConfigTemplate that a MachineDeployment names is a button that opens its node in the tree of its Cluster, shown with no read of the object, so also for one that does not exist, which the tree then says                                                                             | The list of the kind returns, in clear, the content of the files that the spec of each holds, and a page would list it over every namespace of the filter to draw one link: the tree, which reads it in the namespace of one Cluster, is the one view that lists it; SPEC-0014 gives the kind no page (SPEC-0014, P9)                                              | SPEC-0009, P12                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | The ClusterClass of a row of the page of the Clusters is a button that opens the details of that class, shown with no read of the class, so also for one that does not exist, which the details then say                                                                                         | A Cluster can name a class of a namespace that the filter does not select, which the page does not read: by the directive the reference would be text there, with no way from the Cluster to its class                                                                                                                                                             | SPEC-0012, P9                                |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | The ExtensionConfig that the upgrade plan of a ClusterClass names is a button that opens the details of that extension, shown with no read of it, so also for one that does not exist, which the details then say                                                                                | The kind has no namespace: to read it for one link, every view of a ClusterClass would need a permission over the whole cluster, and a class names it by a free text that nothing checks                                                                                                                                                                           | SPEC-0015, P13                               |
| A reference to another object is a link when its target exists ("Details")                                                                                                                       | A resource of a ClusterResourceSet, a Secret or a ConfigMap, is text: its kind and its name                                                                                                                                                                                                      | The two hold the manifests that the set applies, which can hold credentials: no view reads them, so none can tell whether they exist, and none leads to them                                                                                                                                                                                                       | SPEC-0014, P8                                |
| A write mode, off until the user turns it on, enforced in the main process (`docs/safety.md`, "Write mode, recommended")                                                                         | None: a write goes out with the rights of the user, after its confirmation                                                                                                                                                                                                                       | The kit asks it for writes that the API server does not see or that the main process sends, and no write to a cluster is one (SPEC-0001, A1); the host offers Edit on the same objects with no switch, and the API server decides                                                                                                                                  | SPEC-0018, G5                                |
