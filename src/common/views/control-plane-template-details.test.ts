import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { at } from "../../../test/status-objects";
import { controlPlaneTemplateDetailsOf } from "./control-plane-template-details";
import { CONTROL_PLANE_DETAIL_WORDS, CONTROL_PLANE_TEMPLATE_WORDS, MACHINE_DETAIL_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";

// The cases of SPEC-0011, "Tests", "Unit", for the sections of a KubeadmControlPlaneTemplate (P13): over the template of
// every set of the fixtures, that of `healthy`, which sets nothing of them, that of `machine-states`, which sets a
// threshold of the certificates, and those that set a strategy or a remediation; and over made-up templates, for what no
// fixture sets. The components that draw them are the cases of `control-plane-template-details.test.tsx`.

const KIND = "KubeadmControlPlaneTemplate";
const SETS = STATES.filter((state) => ofKind(fixtureSet(state), KIND).length > 0);
const HELD = "kubectl.kubernetes.io/last-applied-configuration";
const { notSet } = CONTROL_PLANE_TEMPLATE_WORDS;

type Fields = Record<string, unknown>;

function templatesOf(state: string): KubeObjectData[] {
  return ofKind<KubeObjectData>(fixtureSet(state), KIND);
}

// The details of a template whose `spec.template` is given, at the capture.
function detailsOf(template: unknown, metadata: Fields = {}, now = CAPTURE) {
  return controlPlaneTemplateDetailsOf(
    {
      apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
      kind: KIND,
      metadata: { name: "some-template", namespace: "some-namespace", ...metadata },
      spec: { template },
    } as unknown as KubeObjectData,
    now,
  );
}

const withSpec = (spec: Fields, now = CAPTURE) => detailsOf({ spec }, {}, now);

// Every row of the rollout and of the remediation while the template sets none of them.
const UNSET = {
  rollout: {
    strategy: { text: notSet, tooltip: [CONTROL_PLANE_TEMPLATE_WORDS.strategyUnset] },
    surge: undefined,
    after: undefined,
    threshold: { text: notSet, tooltip: [CONTROL_PLANE_TEMPLATE_WORDS.thresholdUnset] },
  },
  remediation: {
    maxRetries: { text: notSet, tooltip: [CONTROL_PLANE_TEMPLATE_WORDS.maxRetriesUnset] },
    retryPeriod: { seconds: undefined, tooltip: [CONTROL_PLANE_TEMPLATE_WORDS.retryPeriodUnset] },
    minHealthyPeriod: { seconds: undefined, tooltip: [CONTROL_PLANE_TEMPLATE_WORDS.minHealthyPeriodUnset] },
  },
};

describe("the sections of a KubeadmControlPlaneTemplate of the fixtures (SPEC-0011, P13)", () => {
  it("are checked over many sets", () => {
    expect(SETS.length).toBeGreaterThan(10);
  });

  // The fields that the templates of the fixtures set, each read back as written, and not set for every other.
  it.each(SETS)("say of each template of %s what it sets, not set for the rest, and no activity", (state) => {
    for (const template of templatesOf(state)) {
      const { rollout, remediation, ...details } = controlPlaneTemplateDetailsOf(template, CAPTURE);
      const spec = (template.spec as any).template.spec;
      const { type, rollingUpdate } = spec.rollout?.strategy ?? {};
      const days = spec.rollout?.before?.certificatesExpiryDays;
      const { maxRetry, retryPeriodSeconds, minHealthyPeriodSeconds } = spec.remediation ?? {};

      expect([rollout.strategy.text, rollout.surge?.text, rollout.after, rollout.threshold.text]).toEqual([
        type ?? notSet,
        type === undefined ? undefined : `max surge ${rollingUpdate.maxSurge}`,
        spec.rollout?.after,
        days === undefined ? notSet : MACHINE_DETAIL_WORDS.rolledBefore(days),
      ]);
      expect([
        remediation.maxRetries.text,
        remediation.retryPeriod.seconds,
        remediation.minHealthyPeriod.seconds,
      ]).toEqual([maxRetry === undefined ? notSet : String(maxRetry), retryPeriodSeconds, minHealthyPeriodSeconds]);
      expect(details.activities).toEqual([]);
      expect(details.nextChange).toBeUndefined();
      expect(details.template.machineNames).toBe(spec.machineNaming?.template);
    }
  });

  it("read not set in every row of the template of healthy, and the threshold of that of machine-states", () => {
    const [healthy] = templatesOf("healthy");
    const [states] = templatesOf("machine-states");
    const days = (states.spec as any).template.spec.rollout.before.certificatesExpiryDays;

    expect(controlPlaneTemplateDetailsOf(healthy, CAPTURE)).toMatchObject(UNSET);
    expect(days).toBeGreaterThan(0);
    expect(controlPlaneTemplateDetailsOf(states, CAPTURE).rollout.threshold).toEqual({
      text: MACHINE_DETAIL_WORDS.rolledBefore(days),
      tooltip: [],
    });
  });
});

describe("the Rollout of a KubeadmControlPlaneTemplate (SPEC-0011, P13, 3)", () => {
  it.each([
    ["a strategy set whole", { type: "RollingUpdate", rollingUpdate: { maxSurge: 1 } }, "max surge 1"],
    ["a surge of 0, which is set", { type: "RollingUpdate", rollingUpdate: { maxSurge: 0 } }, "max surge 0"],
    ["a surge written as a text", { type: "RollingUpdate", rollingUpdate: { maxSurge: "1" } }, "max surge 1"],
    ["a type that is set alone", { type: "RollingUpdate" }, "max surge not set"],
  ])("shows the type as written and the surge of %s", (_name, strategy, surge) => {
    const { rollout } = withSpec({ rollout: { strategy } });

    expect(rollout.strategy).toEqual({ text: "RollingUpdate", tooltip: [] });
    expect(rollout.surge).toEqual({ text: surge, tooltip: [CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote] });
  });

  it("shows no surge while no type is set", () => {
    const { rollout } = withSpec({ rollout: { strategy: { rollingUpdate: { maxSurge: 1 } } } });

    expect(rollout.strategy.text).toBe(notSet);
    expect(rollout.surge).toBeUndefined();
  });

  it("holds the instant after which a rollout starts, still to come, which is the next change, and once it has passed", () => {
    const after = at(60);
    const ahead = withSpec({ rollout: { after } });
    const passed = withSpec({ rollout: { after } }, CAPTURE + 60_000);

    expect(ahead.rollout.after).toMatchObject({ passed: false, at: CAPTURE + 60_000 });
    expect(ahead.nextChange).toBe(CAPTURE + 60_000);
    expect(passed.rollout.after).toMatchObject({ passed: true, at: undefined });
    expect(passed.nextChange).toBeUndefined();
  });
});

describe("the Remediation of a KubeadmControlPlaneTemplate (SPEC-0011, P13, 4)", () => {
  it.each([
    ["Max retries", { maxRetry: 5 }, { maxRetries: { text: "5", tooltip: [] } }],
    ["Max retries of 0", { maxRetry: 0 }, { maxRetries: { text: "0", tooltip: [] } }],
    ["Retry period", { retryPeriodSeconds: 90 }, { retryPeriod: { seconds: 90, tooltip: [] } }],
    [
      "Retry period of 0, which starts a retry at once",
      { retryPeriodSeconds: 0 },
      { retryPeriod: { seconds: 0, tooltip: [CONTROL_PLANE_DETAIL_WORDS.retryPeriodNote] } },
    ],
    [
      "Min healthy period",
      { minHealthyPeriodSeconds: 7200 },
      { minHealthyPeriod: { seconds: 7200, tooltip: [CONTROL_PLANE_DETAIL_WORDS.minHealthyPeriodNote] } },
    ],
    [
      "Min healthy period of 0",
      { minHealthyPeriodSeconds: 0 },
      { minHealthyPeriod: { seconds: 0, tooltip: [CONTROL_PLANE_DETAIL_WORDS.minHealthyPeriodNote] } },
    ],
  ])("shows %s that the template sets, and not set for the two others", (_name, remediation, set) => {
    expect(withSpec({ remediation }).remediation).toEqual({ ...UNSET.remediation, ...set });
  });
});

describe("the Template of a KubeadmControlPlaneTemplate (SPEC-0011, P13, 5)", () => {
  it("holds the labels and the annotations of a control plane made from it apart from those of its Machines, each with the annotation that is never shown by its presence alone", () => {
    const metadataOf = (whose: string) => ({
      labels: { whose },
      annotations: { note: whose, [HELD]: "marked-held-back" },
    });
    const { template } = detailsOf({
      metadata: metadataOf("control-plane"),
      spec: { machineTemplate: { metadata: metadataOf("machine") } },
    });
    const viewOf = (whose: string) => ({
      labels: [{ key: "whose", value: whose }],
      annotations: [{ key: "note", value: whose }],
      heldAnnotations: [HELD],
    });

    expect(template.controlPlane).toEqual(viewOf("control-plane"));
    expect(template.fields).toMatchObject(viewOf("machine"));
    expect(JSON.stringify(template)).not.toContain("marked-held-back");
  });

  it("holds none of them while neither metadata sets one", () => {
    const { template } = detailsOf({ spec: {} });
    const none = { labels: [], annotations: [], heldAnnotations: [] };

    expect(template.controlPlane).toEqual(none);
    expect(template.fields).toMatchObject(none);
  });

  it("holds the limits of the deletion, the taints and the template of the names of the Machines", () => {
    const { template } = withSpec({
      machineTemplate: {
        spec: {
          deletion: { nodeDrainTimeoutSeconds: 60, nodeVolumeDetachTimeoutSeconds: 0, nodeDeletionTimeoutSeconds: 10 },
          taints: [{ key: "dedicated", value: "etcd", effect: "NoSchedule", propagation: "Always" }],
        },
      },
      machineNaming: { template: "{{ .kubeadmControlPlane.name }}-{{ .random }}" },
    });

    expect(template.fields).toMatchObject({
      nodeDrainTimeoutSeconds: 60,
      nodeVolumeDetachTimeoutSeconds: 0,
      nodeDeletionTimeoutSeconds: 10,
      taints: [{ key: "dedicated", value: "etcd", effect: "NoSchedule", propagation: "Always" }],
    });
    expect(template.machineNames).toBe("{{ .kubeadmControlPlane.name }}-{{ .random }}");
  });
});

describe("the state of a KubeadmControlPlaneTemplate (SPEC-0011, P13, 2)", () => {
  it("is Deleting, from its deletion timestamp, for one that is deleting", () => {
    const { activities } = detailsOf({ spec: {} }, { deletionTimestamp: at(-30), finalizers: ["example.com/held"] });

    expect(activities.map(({ name }) => name)).toEqual(["Deleting"]);
    expect(activities[0].since).toMatchObject({ state: "written", text: at(-30) });
  });
});

describe("a KubeadmControlPlaneTemplate that lacks what the schema requires, or holds it in another type", () => {
  it.each([
    ["no spec of its template", {}],
    ["an empty spec", { spec: {} }],
    ["a spec that is a text", { spec: "text" }],
    ["a template that is a list", []],
    ["no template", undefined],
    [
      "fields of other types",
      { metadata: 1, spec: { rollout: "text", remediation: [], machineTemplate: 1, machineNaming: 2 } },
    ],
  ])("reads as one that sets nothing, with %s", (_name, template) => {
    expect(detailsOf(template)).toMatchObject({ ...UNSET, activities: [], nextChange: undefined });
  });

  it("reads as one that sets nothing, with no spec at all", () => {
    expect(
      controlPlaneTemplateDetailsOf(
        { apiVersion: "controlplane.cluster.x-k8s.io/v1beta2", kind: KIND, metadata: {} } as unknown as KubeObjectData,
        CAPTURE,
      ),
    ).toMatchObject(UNSET);
  });
});

describe("the kubeadm configuration of a KubeadmControlPlaneTemplate (SPEC-0011, P4, Safety)", () => {
  it("leaves no value of it in what the function gives, nor of the annotations that copy it", () => {
    const marked = ["marked-content-of-a-file", "marked-hash-of-a-password", "marked-command"];
    const kubeadmConfigSpec = {
      files: [{ path: "/etc/kubernetes/some-file", content: marked[0] }],
      users: [{ name: "some-user", passwd: marked[1] }],
      preKubeadmCommands: [marked[2]],
    };
    const copy = { annotations: { [HELD]: JSON.stringify({ spec: { kubeadmConfigSpec } }) } };
    const template = {
      metadata: copy,
      spec: {
        kubeadmConfigSpec,
        rollout: { before: { certificatesExpiryDays: 21 } },
        machineTemplate: { metadata: copy },
      },
    };
    const given = JSON.stringify(detailsOf(template, copy));

    expect(JSON.stringify(template)).toContain(marked[0]);
    expect(given).toContain("21");
    for (const text of [...marked, "kubeadmConfigSpec"]) expect(given).not.toContain(text);
  });
});
