/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import {
  accessOf,
  accessPlanOf,
  credentialChangesOf,
  droppedWordsOf,
  probeOf,
  removalOf,
  removalPlanOf,
  toldOf,
} from "./cluster-access";

import type { DroppedCopy, KubeconfigAct, KubeconfigOutcome, UnusableReason } from "../kubeconfig/messages";
import type { ClusterObject, ConditionsResult } from "../status/index";
import type { AccessButton, AccessFacts, CatalogCluster, ShownOfAccess } from "./cluster-access";

// The section Access and its confirmations (SPEC-0022, U4): every row and every word of the tables "The section Access",
// "What the confirmation says" and "The outcomes", each against a text written here by hand.

const NOW = Date.parse("2026-12-28T10:00:00Z");
const DAY = 86_400_000;

const LABELS = {
  "cluster-api/management": "management-id",
  "cluster-api/namespace": "default",
  "cluster-api/cluster": "md",
  "cluster-api/uid": "uid-md",
  "cluster-api/server": "10.10.0.20:6443",
  "cluster-api/credential": "2027-12-28T10:31:00Z",
};

function clusterWith({ metadata = {}, spec = {} }: { metadata?: object; spec?: object } = {}): ClusterObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name: "md", namespace: "default", uid: "uid-md", ...metadata },
    spec,
  } as unknown as ClusterObject;
}

const CLUSTER = clusterWith();

function entryWith(over: Partial<CatalogCluster> = {}, labels: Readonly<Record<string, string>> = {}): CatalogCluster {
  return { id: "entry", name: "md", status: "disconnected", labels: { ...LABELS, ...labels }, ...over };
}

function factsWith(over: Partial<AccessFacts> = {}): AccessFacts {
  return {
    management: { id: "management-id", name: "management" },
    clusters: [],
    gone: false,
    endpoint: "10.10.0.20:6443",
    initialized: "Yes",
    probe: "True",
    windows: false,
    now: NOW,
    ...over,
  };
}

const ADDED = factsWith({ clusters: [entryWith()] });

// The buttons of the section, each as its label with why it is off, those of the row Freelens first.
function buttonsOf(cluster: ClusterObject, facts: AccessFacts): [string, string | undefined][] {
  const { freelens, kubeconfig } = accessOf(cluster, facts);

  return [...freelens.buttons, ...kubeconfig.buttons].map(({ label, off }) => [label, off]);
}

function buttonOf(facts: AccessFacts, act: KubeconfigAct, cluster = CLUSTER): AccessButton {
  const { freelens, kubeconfig } = accessOf(cluster, facts);
  const found = [...freelens.buttons, ...kubeconfig.buttons].find((button) => button.act === act);

  if (found === undefined) throw new Error(`no button ${act}`);
  return found;
}

const planOf = (act: KubeconfigAct, facts: AccessFacts, cluster = CLUSTER) =>
  accessPlanOf(buttonOf(facts, act, cluster), cluster, facts);

describe("the rows of the section (SPEC-0022, The section Access)", () => {
  it("say that a Cluster was not added from here, with Add to Freelens and Download alone", () => {
    const view = accessOf(CLUSTER, factsWith());

    expect(view.freelens.words).toBe("Not added from here");
    expect(view.kubeconfig.words).toBe("Secret md-kubeconfig");
    expect([view.entry, view.credential, view.address]).toEqual([undefined, undefined, undefined]);
    expect(buttonsOf(CLUSTER, factsWith())).toEqual([
      ["Add to Freelens", undefined],
      ["Download", undefined],
    ]);
    expect(view.place).toEqual({ management: "management-id", namespace: "default", name: "md", uid: "uid-md" });
  });

  it.each([
    ["connected", "In Freelens, connected"],
    ["connecting", "In Freelens, connecting"],
    ["disconnecting", "In Freelens, not connected"],
    ["disconnected", "In Freelens, not connected"],
  ])("say of an entry that is %s %s, with Open, Update and Remove", (status, words) => {
    const facts = factsWith({ clusters: [entryWith({ status })] });

    expect(accessOf(CLUSTER, facts).freelens.words).toBe(words);
    expect(buttonsOf(CLUSTER, facts)).toEqual([
      ["Open", undefined],
      ["Update", undefined],
      ["Remove", undefined],
      ["Download", undefined],
    ]);
  });

  it("find the entry by the uid of the Cluster when its management cluster has another id", () => {
    const facts = factsWith({ clusters: [entryWith({}, { "cluster-api/management": "the-id-of-before" })] });

    expect(accessOf(CLUSTER, facts).freelens.words).toBe("In Freelens, not connected");
  });

  it("say that an entry of the same names with another uid is of an earlier Cluster, with Update and Remove and no Open", () => {
    const facts = factsWith({ clusters: [entryWith({}, { "cluster-api/uid": "uid-before" })] });

    expect(accessOf(CLUSTER, facts).freelens.words).toBe("In Freelens for an earlier Cluster of this name");
    expect(buttonsOf(CLUSTER, facts).map(([label]) => label)).toEqual(["Update", "Remove", "Download"]);
    expect(buttonOf(facts, "add").updating).toBe(true);
  });

  it("take the entry of the uid before the one of the names, whichever comes first", () => {
    const byNames = entryWith({ id: "by-names", status: "connected" }, { "cluster-api/uid": "uid-before" });
    const byUid = entryWith({ id: "by-uid" }, { "cluster-api/management": "the-id-of-before" });

    for (const clusters of [
      [byNames, byUid],
      [byUid, byNames],
    ]) {
      expect(accessOf(CLUSTER, factsWith({ clusters })).entry?.id).toBe("by-uid");
    }
  });

  it.each([
    ["of a kubeconfig of the user with the same name", {}],
    ["with the names of the Cluster and no uid", { ...LABELS, "cluster-api/uid": "" }],
    ["of another management cluster", { ...LABELS, "cluster-api/uid": "x", "cluster-api/management": "another" }],
    ["of another namespace", { ...LABELS, "cluster-api/uid": "x", "cluster-api/namespace": "another" }],
    ["of another name", { ...LABELS, "cluster-api/uid": "x", "cluster-api/cluster": "another" }],
  ])("take no cluster %s", (_what, labels) => {
    const facts = factsWith({ clusters: [{ id: "c", name: "md", status: "connected", labels }] });

    expect(accessOf(CLUSTER, facts).freelens.words).toBe("Not added from here");
  });

  it("name each button by its cluster: that of the catalog, and the Cluster of a download", () => {
    const facts = factsWith({ clusters: [entryWith({ name: "md (default, management)" })] });
    const names = (each: AccessFacts, acts: readonly KubeconfigAct[]) => acts.map((act) => buttonOf(each, act).name);

    expect(names(factsWith(), ["add", "save"])).toEqual(["Add to Freelens: md", "Download the kubeconfig of md"]);
    expect(names(facts, ["open", "add", "remove", "save"])).toEqual([
      "Open md (default, management) in Freelens",
      "Update the kubeconfig of md (default, management)",
      "Remove md (default, management) from Freelens",
      "Download the kubeconfig of md",
    ]);
  });

  it.each([
    ["not added", [], ["Add to Freelens", "Download"]],
    ["added", [entryWith()], ["Open", "Update", "Remove", "Download"]],
    ["of an earlier Cluster", [entryWith({}, { "cluster-api/uid": "uid-before" })], ["Update", "Remove", "Download"]],
  ])(
    "hold in the name of each button the words that it shows, for who says them or looks for them: %s",
    (_state, clusters, words) => {
      const { freelens, kubeconfig } = accessOf(CLUSTER, factsWith({ clusters }));
      const buttons = [...freelens.buttons, ...kubeconfig.buttons];

      expect(buttons.map(({ label }) => label)).toEqual(words);
      for (const { label, name } of buttons) expect(name).toContain(label);
    },
  );
});

describe("the credential (SPEC-0022, P10)", () => {
  const credentialAt = (label: string) =>
    accessOf(CLUSTER, factsWith({ clusters: [entryWith({}, { "cluster-api/credential": label })] })).credential;
  const inMs = (ms: number) => new Date(NOW + ms).toISOString();

  it.each([
    ["more than 30 days before its end", 30 * DAY + 1000, undefined],
    ["30 days before its end", 30 * DAY, undefined],
    ["less than 30 days before its end", 30 * DAY - 1000, "warning"],
    ["a second before its end", 1000, "warning"],
    ["at its end", 0, "error"],
    ["past its end", -DAY, "error"],
  ])("of a certificate %s has its end and its tone", (_when, left, tone) => {
    expect(credentialAt(inMs(left))).toEqual({
      kind: "certificate",
      expiresAt: { state: "written", text: inMs(left) },
      tone,
    });
  });

  it("of a token has no end, and that of a label with nothing in it is not shown", () => {
    expect(credentialAt("token")).toEqual({ kind: "token" });
    expect(credentialAt("")).toBeUndefined();
  });

  it("is shown for the entry of an earlier Cluster too", () => {
    const facts = factsWith({
      clusters: [entryWith({}, { "cluster-api/uid": "uid-before", "cluster-api/credential": "token" })],
    });

    expect(accessOf(CLUSTER, facts).credential).toEqual({ kind: "token" });
  });

  it("changes its tone at the two instants that it gives, and at no other", () => {
    const end = inMs(40 * DAY);
    const toneAt = (now: number) => {
      const { credential } = accessOf(
        CLUSTER,
        factsWith({ now, clusters: [entryWith({}, { "cluster-api/credential": end })] }),
      );

      return credential?.kind === "certificate" ? credential.tone : "none";
    };
    const changes = credentialChangesOf(credentialAt(end));

    expect(changes).toHaveLength(2);
    expect(changes.map((at) => [toneAt(at - 1), toneAt(at)])).toEqual([
      [undefined, "warning"],
      ["warning", "error"],
    ]);
    expect([credentialChangesOf({ kind: "token" }), credentialChangesOf(undefined)]).toEqual([[], []]);
  });
});

describe("the address (SPEC-0022, The section Access)", () => {
  const addressWith = (server: string, endpoint: string | undefined) =>
    accessOf(CLUSTER, factsWith({ endpoint, clusters: [entryWith({}, { "cluster-api/server": server })] })).address;

  it.each([
    ["another host", "10.10.0.21:6443", "10.10.0.20:6443"],
    ["another port", "10.10.0.20:443", "10.10.0.20:6443"],
  ])("is said when the server has %s than the endpoint", (_what, server, endpoint) => {
    expect(addressWith(server, endpoint)).toBe(
      `${server}, from the kubeconfig: it is not the endpoint of the Cluster.`,
    );
  });

  it.each([
    ["the same", "10.10.0.20:6443", "10.10.0.20:6443"],
    ["the same in another case", "api.example.com:6443", "API.Example.com:6443"],
    ["an IPv6 with its brackets", "[fd00::20]:6443", "fd00::20:6443"],
    ["the port of https with none in the endpoint", "api.example.com:443", "api.example.com"],
    ["any, while the Cluster has no endpoint", "10.10.0.20:6443", undefined],
  ])("is not said for %s", (_what, server, endpoint) => {
    expect(addressWith(server, endpoint)).toBeUndefined();
  });
});

describe("the buttons that are off (SPEC-0022, P2)", () => {
  const DELETED = clusterWith({ metadata: { deletionTimestamp: "2026-12-28T09:59:00Z" } });

  it.each([
    ["with no address", CLUSTER, { endpoint: undefined }, "The control plane has no address yet."],
    ["that is being deleted", DELETED, {}, "The Cluster is being deleted."],
    [
      "that is being deleted and has no address",
      DELETED,
      { endpoint: undefined },
      "The control plane has no address yet.",
    ],
    ["that is not there any more", DELETED, { gone: true }, "The Cluster is not there any more."],
  ])("are Add, Update and Download for a Cluster %s, and never Open and Remove", (_what, cluster, over, why) => {
    expect(buttonsOf(cluster, factsWith(over))).toEqual([
      ["Add to Freelens", why],
      ["Download", why],
    ]);
    expect(buttonsOf(cluster, { ...ADDED, ...over })).toEqual([
      ["Open", undefined],
      ["Update", why],
      ["Remove", undefined],
      ["Download", why],
    ]);
  });

  it.each([
    ["Freelens names no cluster of the frame", CLUSTER, { management: undefined }],
    ["the Cluster has no uid", clusterWith({ metadata: { uid: undefined } }), {}],
  ])("are all of them while %s", (_what, cluster, over) => {
    const why = "Freelens does not say which cluster this is, so nothing can be done from here.";

    expect(accessOf(cluster, factsWith(over)).place).toBeUndefined();
    expect(buttonsOf(cluster, factsWith(over)).map(([, off]) => off)).toEqual([why, why]);
    expect(new Set(buttonsOf(CLUSTER, { ...ADDED, management: undefined }).map(([, off]) => off))).toEqual(
      new Set([why]),
    );
  });
});

describe("the confirmations (SPEC-0022, What the confirmation says)", () => {
  const KEEP = [
    "This is an administrator credential, with full control of the cluster md.",
    "It is meant for a first access: give it to nobody, and for lasting access make a certificate of your own.",
    "It cannot be taken back before it ends: deleting the file revokes nothing.",
  ];
  const STAYS =
    "The file stays until you remove md from Freelens, also when this extension is turned off or uninstalled.";

  it("of Add", () => {
    expect(planOf("add", factsWith())).toEqual({
      title: "Add the cluster md to Freelens",
      lines: [
        "GET Secret default/md-kubeconfig",
        "A file in the data folder of Freelens, on this computer, for you alone",
      ],
      writesTitle: "What is read and written",
      placeTitle: "Read from",
      notUndoneTitle: "Keep in mind",
      then: [
        "md appears in the catalog. Freelens connects to it when you open it, from this computer, at the address in its kubeconfig, expected 10.10.0.20:6443.",
      ],
      others: [],
      notUndone: [...KEEP, STAYS],
      confirm: "Add to Freelens",
      accepted: "The cluster md is in Freelens. Open it from its details or from the catalog.",
      acceptedLate: "The cluster md is in Freelens. Open it from its details or from the catalog.",
    });
  });

  it("of Update", () => {
    expect(planOf("add", ADDED)).toEqual({
      ...planOf("add", factsWith()),
      title: "Read the kubeconfig of md again",
      then: ["The file that Freelens keeps is replaced. If md is connected, it is disconnected: open it again."],
      confirm: "Update",
      accepted: "Freelens has the kubeconfig of now for md.",
      acceptedLate: "Freelens has the kubeconfig of now for md.",
    });
  });

  it("of Download, with nothing of the catalog", () => {
    const { title, lines, then, notUndone, confirm, placeTitle } = planOf("save", factsWith());

    expect({ title, lines, then, notUndone, confirm, placeTitle }).toEqual({
      title: "Download the kubeconfig of md",
      lines: ["GET Secret default/md-kubeconfig", "The file that you choose next, for you alone"],
      then: [
        "The kubeconfig is saved as it is, unchecked. It connects to the cluster from where the address in it can be reached.",
      ],
      notUndone: KEEP,
      confirm: "Choose the file",
      placeTitle: "Read from",
    });
  });

  it("of Remove, the same from the section and from the catalog", () => {
    const plan = {
      title: "Remove md from Freelens",
      lines: ["The file of its kubeconfig, on this computer: deleted"],
      writesTitle: "What is read and written",
      placeTitle: "Management cluster",
      notUndoneTitle: "Keep in mind",
      then: ["md is disconnected and leaves the catalog. The workload cluster is not touched."],
      others: [],
      notUndone: ["Its credential still works until it ends, for who has another copy."],
      confirm: "Remove",
      accepted: "The cluster md is no longer in Freelens.",
      acceptedLate: "The cluster md is no longer in Freelens.",
    };

    expect(removalPlanOf("md")).toEqual(plan);
    expect(planOf("remove", ADDED)).toEqual(plan);
    // It needs no Cluster: neither its end nor its deletion stops it.
    expect(planOf("remove", { ...ADDED, gone: true, endpoint: undefined })).toEqual(plan);
  });

  it("say on Windows that a file has the permissions of its folder", () => {
    const windows = { windows: true };

    expect(planOf("add", factsWith(windows)).lines[1]).toBe(
      "A file in the data folder of Freelens, on this computer, with the permissions of its folder",
    );
    expect(planOf("save", factsWith(windows)).lines[1]).toBe(
      "The file that you choose next, with the permissions of its folder",
    );
  });

  it("name the entry where they are about the catalog, and the Cluster in a download and in the Secret", () => {
    const facts = factsWith({ clusters: [entryWith({ name: "md (default, management)" })] });

    expect(planOf("add", facts).title).toBe("Read the kubeconfig of md (default, management) again");
    expect(planOf("add", facts).lines[0]).toBe("GET Secret default/md-kubeconfig");
    expect(planOf("remove", facts).title).toBe("Remove md (default, management) from Freelens");
    expect(planOf("save", facts).title).toBe("Download the kubeconfig of md");
  });

  it("name the entry that a first Add makes when another cluster of the catalog has the name of the Cluster", () => {
    const other: CatalogCluster = { id: "of-a-file", name: "md", status: "connected", labels: {} };
    const { title, then, notUndone, accepted } = planOf("add", factsWith({ clusters: [other] }));
    const entry = `md (default, ${factsWith().management?.name})`;

    expect(title).toBe("Add the cluster md to Freelens");
    expect(then[0].startsWith(`${entry} appears in the catalog.`)).toBe(true);
    expect(notUndone).toEqual([...KEEP, STAYS.replace("remove md", `remove ${entry}`)]);
    expect(accepted).toContain(`The cluster ${entry} is in Freelens.`);
  });

  describe("what can keep the cluster from answering", () => {
    const NOT_UP = "The control plane is not up yet: md does not answer until it is.";
    const NOT_REACHED = "Cluster API itself cannot reach this cluster now, so Freelens may not either.";
    const DOCKER =
      "The docker provider gives an address that answers only on a computer with Docker Engine on Linux. Elsewhere, download the file and change its server as the book of Cluster API says.";
    const over = (kind: string, apiGroup = "infrastructure.cluster.x-k8s.io") =>
      clusterWith({ spec: { infrastructureRef: { apiGroup, kind, name: "md" } } });

    it.each([
      ["Initialized reads No", { initialized: "No" }, CLUSTER, [NOT_UP]],
      ["Initialized reads No and the probe is False", { initialized: "No", probe: "False" }, CLUSTER, [NOT_UP]],
      ["Initialized reads Unknown", { initialized: "Unknown" }, CLUSTER, []],
      ["the probe is False", { probe: "False" }, CLUSTER, [NOT_REACHED]],
      ["the probe is Unknown", { probe: "Unknown" }, CLUSTER, []],
      ["the probe is not written", { probe: undefined }, CLUSTER, []],
      ["the infrastructure is a DevCluster", {}, over("DevCluster"), [DOCKER]],
      ["the infrastructure is a DockerCluster", { probe: "False" }, over("DockerCluster"), [NOT_REACHED, DOCKER]],
      ["the infrastructure is of another kind", {}, over("AWSCluster"), []],
      ["the infrastructure is a DevCluster of another group", {}, over("DevCluster", "example.com"), []],
    ])("is said after what happens then, in Add, Update and Download, when %s", (_when, facts, cluster, lines) => {
      const thenOf = (act: KubeconfigAct, given: AccessFacts) => planOf(act, given, cluster).then.slice(1);

      expect(thenOf("add", factsWith(facts))).toEqual(lines);
      expect(thenOf("add", { ...ADDED, ...facts })).toEqual(lines);
      expect(thenOf("save", factsWith(facts))).toEqual(lines);
      expect(thenOf("remove", { ...ADDED, ...facts })).toEqual([]);
    });
  });

  it("follow the Cluster while they are open: gone, or a button that went off, with nothing said of it before", () => {
    for (const facts of [factsWith(), ADDED]) {
      for (const act of ["add", "save"] as const) {
        const opened = buttonOf(facts, act);
        const now = (over: Partial<AccessFacts>, cluster = CLUSTER) => {
          const { gone, problem } = accessPlanOf(opened, cluster, { ...facts, ...over });

          return [gone, problem];
        };

        expect(now({})).toEqual([undefined, undefined]);
        expect(now({ gone: true })).toEqual(["The Cluster is not there any more.", undefined]);
        expect(now({ endpoint: undefined })).toEqual([undefined, "The control plane has no address yet."]);
        expect(now({}, clusterWith({ metadata: { deletionTimestamp: "2026-12-28T09:59:00Z" } }))).toEqual([
          undefined,
          "The Cluster is being deleted.",
        ]);
      }
    }
  });

  it("stay what they were opened as when the entry comes or goes meanwhile", () => {
    expect(accessPlanOf(buttonOf(factsWith(), "add"), CLUSTER, ADDED).title).toBe("Add the cluster md to Freelens");
    expect(accessPlanOf(buttonOf(ADDED, "add"), CLUSTER, factsWith()).title).toBe("Read the kubeconfig of md again");
  });
});

describe("the message of a removal (SPEC-0022, P12)", () => {
  it("is made of the labels of the entry", () => {
    expect(removalOf(entryWith())).toEqual({
      verb: "kubeconfig",
      act: "remove",
      management: "management-id",
      namespace: "default",
      name: "md",
      uid: "uid-md",
    });
  });

  it.each(["management", "namespace", "cluster", "uid"])("is none for a cluster with no label %s", (label) => {
    expect(removalOf(entryWith({}, { [`cluster-api/${label}`]: "" }))).toBeUndefined();
    expect(removalOf({ labels: {} })).toBeUndefined();
  });
});

describe("the outcomes (SPEC-0022, The outcomes)", () => {
  const ADD: ShownOfAccess = { act: "add", name: "md", secret: "md-kubeconfig", updating: false };
  const UPDATE: ShownOfAccess = { ...ADD, updating: true };
  const SAVE: ShownOfAccess = { ...ADD, act: "save" };
  const REMOVE: ShownOfAccess = { ...ADD, act: "remove" };
  const OPEN: ShownOfAccess = { ...ADD, act: "open" };

  it.each<[string, KubeconfigOutcome, ShownOfAccess, string, string]>([
    ["opened", { state: "opened" }, OPEN, "done", ""],
    [
      "added, by the name of its entry",
      { state: "added", entry: "md (default, management)", updated: false },
      ADD,
      "done",
      "The cluster md (default, management) is in Freelens. Open it from its details or from the catalog.",
    ],
    [
      "updated",
      { state: "added", entry: "md", updated: true },
      UPDATE,
      "done",
      "Freelens has the kubeconfig of now for md.",
    ],
    [
      "added by an Update whose entry had left",
      { state: "added", entry: "md", updated: false },
      UPDATE,
      "done",
      "The cluster md is in Freelens. Open it from its details or from the catalog.",
    ],
    [
      "saved",
      { state: "saved", path: "/home/u/md.yaml" },
      SAVE,
      "done",
      "The kubeconfig of md is in /home/u/md.yaml. It is an administrator credential: keep it to yourself.",
    ],
    ["closed", { state: "closed" }, SAVE, "back", ""],
    ["removed", { state: "removed" }, REMOVE, "done", "The cluster md is no longer in Freelens."],
    [
      "removed with a file that stayed",
      { state: "removed", left: "/data/e.yaml" },
      REMOVE,
      "warned",
      "It could not delete /data/e.yaml, which holds a credential: delete it yourself.",
    ],
    [
      "removed with a file and a record that stayed",
      { state: "removed", left: "/data/e.yaml", back: true },
      REMOVE,
      "warned",
      "It could not delete /data/e.yaml, which holds a credential: delete it yourself, or the cluster is in the catalog again the next time that Freelens starts.",
    ],
    ["no value", { state: "no-value" }, ADD, "kept", "The Secret md-kubeconfig holds no kubeconfig. Nothing was kept."],
    [
      "not written",
      { state: "not-written", code: "ENOSPC", path: "/data/e.yaml", partial: false },
      ADD,
      "kept",
      "The file could not be written: ENOSPC. /data/e.yaml Nothing was kept.",
    ],
    [
      "not written, and not undone",
      { state: "not-written", code: "ENOSPC", path: "/home/u/md.yaml", partial: true },
      SAVE,
      "kept",
      "The file could not be written: ENOSPC. /home/u/md.yaml may hold a part of the credential: delete it.",
    ],
    [
      "busy",
      { state: "busy" },
      ADD,
      "kept",
      "Freelens is still busy with another kubeconfig, or its window to choose a file is open. End that first, then try again.",
    ],
    [
      "no answer of the cluster",
      { state: "no-answer", of: "cluster" },
      SAVE,
      "kept",
      "The cluster did not answer. Nothing was kept.",
    ],
    [
      "no answer of the cluster to an Update",
      { state: "no-answer", of: "cluster" },
      UPDATE,
      "kept",
      "The cluster did not answer. The file of before is still there.",
    ],
    [
      "no answer of main",
      { state: "no-answer", of: "freelens" },
      ADD,
      "kept",
      "Freelens did not answer: look at the section Access before you try again.",
    ],
    ["not there", { state: "not-there" }, OPEN, "kept", "The cluster md is not in Freelens any more: add it again."],
    [
      "not taken",
      { state: "not-taken" },
      ADD,
      "kept",
      "Freelens did not take this request, and nothing was done. Close the details, open them again and try once more.",
    ],
  ])("%s", (_what, outcome, shown, end, words) => {
    expect(toldOf(outcome, shown)).toEqual({ end, words });
  });

  it("refused, with the message as it came, what was kept, and for a 404 when the Secret comes", () => {
    const refused = (code: number, message: string): KubeconfigOutcome => ({ state: "refused", code, message });

    expect(toldOf(refused(403, "secrets is forbidden"), ADD)).toEqual({
      end: "kept",
      words: "The cluster did not give the Secret. Nothing was kept.",
      message: "secrets is forbidden",
    });
    expect(toldOf(refused(404, "not found"), UPDATE)).toEqual({
      end: "kept",
      words:
        "The cluster did not give the Secret. The file of before is still there. The control plane writes it once it has an address and its certificates: try again later.",
      message: "not found",
    });
    expect(toldOf(refused(403, ""), ADD)).not.toHaveProperty("message");
  });

  it.each<[UnusableReason, string]>([
    ["unreadable", "cannot be read"],
    ["context", "has no usable context"],
    ["address", "has no usable address"],
    ["file", "names a file"],
    ["unchecked", "does not check who answers"],
    ["command", "runs a command"],
    ["no-credential", "holds no credential"],
    ["unknown", "has a setting that this extension does not know"],
  ])("not usable for %s, with what was kept", (reason, words) => {
    expect(toldOf({ state: "not-usable", reason }, ADD)).toEqual({
      end: "kept",
      words: `This kubeconfig ${words}, so it was not added. Nothing was kept. Download it to read it.`,
    });
    expect(toldOf({ state: "not-usable", reason }, UPDATE).words).toBe(
      `This kubeconfig ${words}, so it was not added. The file of before is still there. Download it to read it.`,
    );
  });

  it.each<[string, DroppedCopy, string, string]>([
    [
      "an entry",
      { name: "md", was: "entry" },
      "warned",
      "The cluster md left Freelens: what was kept about it could not be read, so its kubeconfig was deleted. Add it again from its details.",
    ],
    [
      "an entry with no name",
      { name: "", was: "entry" },
      "warned",
      "A cluster that was added from its details left Freelens: what was kept about it could not be read, so its kubeconfig was deleted. Add it again.",
    ],
    [
      "an entry whose copy stays",
      { name: "md", was: "entry", left: "/a.yaml" },
      "warned",
      "The cluster md left Freelens: what was kept about it could not be read. /a.yaml could not be deleted, and it holds a credential: delete it yourself.",
    ],
    [
      "a copy that a removal left",
      { name: "md", was: "file" },
      "done",
      "The kubeconfig of md was still on this computer, with no entry in Freelens: it is deleted now.",
    ],
    [
      "one that still cannot be deleted",
      { name: "", was: "file", left: "/a.yaml" },
      "warned",
      "A kubeconfig is still on this computer, with no entry in Freelens. /a.yaml could not be deleted, and it holds a credential: delete it yourself.",
    ],
    [
      "an entry that the disk did not give",
      { name: "md", was: "unread", left: "/a.yaml" },
      "warned",
      "The cluster md is not in the catalog now: what is kept about it could not be read this time. Its kubeconfig stays in /a.yaml: start Freelens again, or delete that file.",
    ],
  ])("of the start, for %s", (_what, copy, end, words) => {
    expect(droppedWordsOf({ state: "dropped", copies: [copy] })).toEqual([{ end, words }]);
  });

  it("not written, with no path when the system said none", () => {
    expect(toldOf({ state: "not-written", code: "EACCES", path: "", partial: false }, ADD).words).toBe(
      "The file could not be written: EACCES. Nothing was kept.",
    );
  });
});

describe("the probe of the controllers", () => {
  it("is the condition RemoteConnectionProbe of the status model, and none that was not read", () => {
    const conditions = [
      { type: "Available", status: "True" },
      { type: "RemoteConnectionProbe", status: "False" },
    ];

    expect(probeOf({ state: "read", conditions } as unknown as ConditionsResult)).toBe("False");
    expect(probeOf({ state: "read", conditions: [] } as unknown as ConditionsResult)).toBeUndefined();
    expect(probeOf({ state: "unknown", notes: [] })).toBeUndefined();
  });
});
