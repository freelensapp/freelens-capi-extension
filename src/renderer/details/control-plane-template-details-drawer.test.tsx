// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { Common, host } from "../../../test/freelens-extensions";
import { hostObject } from "../../../test/host-stores";
import { at } from "../../../test/status-objects";
import { viewHostOfMocks } from "../../../test/view-host";
import { MANAGED_FIELDS_NOT_SHOWN } from "../../common/views/managed-fields";
import { CONTROL_PLANE_TEMPLATE_WORDS } from "../../common/views/words";
import { ControlPlaneTemplateDrawerBody } from "./control-plane-template-details-drawer";

// The cases of SPEC-0011, "Tests", "Unit", for the details of a KubeadmControlPlaneTemplate in the drawer (P7, P13, P15,
// "Safety"): the one `get` of each opening, with no list, no watch and no store; the state of the read, each with its
// words; the time of the read; the ClusterClass among its owners, a button that reads nothing, and any other owner as
// text (SPEC-0012, P9); its events around the sections (SPEC-0017); and the kubeadm configuration, which the answer holds
// in clear and which nothing shows. The sections are the cases of `control-plane-template-details.test.tsx`, the address
// and the drawer around this body those of `control-planes-page.test.tsx`.

const GROUP = "controlplane.cluster.x-k8s.io";
const KIND = "KubeadmControlPlaneTemplate";
const NAMESPACE = "freelens-capi-healthy";
const NAME = "quick-start-control-plane";
const ADDRESS = { group: GROUP, kind: KIND, namespace: NAMESPACE, name: NAME };
const OWNERS = "capi-details-owners";

type Fields = Record<string, any>;

const [HEALTHY] = ofKind<Fields>(fixtureSet("healthy"), KIND);

const viewHost = viewHostOfMocks();

// The template of `healthy` as the host gives it, with the metadata and the spec of the case.
const templateOf = (metadata: Fields = {}, spec: Fields = HEALTHY.spec) =>
  hostObject({ ...HEALTHY, metadata: { ...HEALTHY.metadata, uid: "uid-of-template", ...metadata }, spec });

// The API of the kind as the host registers it, whose answer the case gives; its list and its watch are never called.
function apiOf(answer: () => Promise<unknown>) {
  const api = {
    kind: KIND,
    apiVersionWithGroup: `${GROUP}/v1beta2`,
    apiBase: `/apis/${GROUP}/v1beta2/kubeadmcontrolplanetemplates`,
    apiResource: "kubeadmcontrolplanetemplates",
    isNamespaced: true,
    get: vi.fn(answer),
    list: vi.fn(),
    watch: vi.fn(),
  };

  return api;
}

function serving(answer: () => Promise<unknown>) {
  const api = apiOf(answer);

  host.registerApi(api);
  return api;
}

const settled = async () => {
  for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
};

async function opened(answer: () => Promise<unknown>) {
  const api = serving(answer);
  const view = render(<ControlPlaneTemplateDrawerBody address={ADDRESS} host={viewHost} />);

  await settled();
  return { api, ...view };
}

const linesOf = (testId: string) => [...screen.getByTestId(testId).children].map((line) => line.textContent);

beforeEach(() => {
  host.reset();
  for (const way of Object.values(viewHost)) way.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the read of the details of a KubeadmControlPlaneTemplate (SPEC-0011, P13, P15, Safety)", () => {
  it("is one get by the name and the namespace, once for each opening, with no list, no watch and no store", async () => {
    const { api, rerender, unmount } = await opened(() => Promise.resolve(templateOf()));

    expect(api.get.mock.calls).toEqual([[{ name: NAME, namespace: NAMESPACE }]]);

    // A render, and the time that passes, read nothing again.
    rerender(<ControlPlaneTemplateDrawerBody address={{ ...ADDRESS }} host={viewHost} />);
    await settled();
    expect(api.get).toHaveBeenCalledTimes(1);

    unmount();
    await settled();
    expect(api.get).toHaveBeenCalledTimes(1);

    render(<ControlPlaneTemplateDrawerBody address={ADDRESS} host={viewHost} />);
    await settled();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.list).not.toHaveBeenCalled();
    expect(api.watch).not.toHaveBeenCalled();
    expect(host.registerStore).not.toHaveBeenCalled();
  });

  it("shows the spinner until the answer, then the template as it was read, with the time of the answer and that it is not followed", async () => {
    let answer: (object: unknown) => void = () => undefined;

    const { rerender } = await opened(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    expect(screen.getByTestId("capi-details-spinner")).toBeDefined();
    expect(screen.queryByTestId("capi-template-details-view")).toBeNull();

    vi.setSystemTime(CAPTURE + 5000);
    answer(templateOf());
    await settled();
    // The time stays that of the read, whatever the time of the render.
    vi.setSystemTime(CAPTURE + 60_000);
    rerender(<ControlPlaneTemplateDrawerBody address={{ ...ADDRESS }} host={viewHost} />);
    await settled();

    expect(screen.queryByTestId("capi-details-spinner")).toBeNull();
    expect(screen.getByTestId("capi-template-details-read-at").textContent).toBe(
      `Shown as it was read at ${new Date(CAPTURE + 5000).toISOString()}. It is not followed: these details read it again when they open again.`,
    );
    expect(
      [...document.querySelectorAll("[data-testid*='-section-']")].map((section) =>
        section.getAttribute("data-testid"),
      ),
    ).toEqual([
      "capi-details-section-metadata",
      "capi-template-details-section-status",
      "capi-template-details-section-rollout",
      "capi-template-details-section-remediation",
      "capi-template-details-section-template",
      "capi-details-section-events",
    ]);
  });

  it("waits for the API of the kind, which the host registers late, and reads nothing once closed before it", async () => {
    const api = apiOf(() => Promise.resolve(templateOf()));
    const { unmount } = render(<ControlPlaneTemplateDrawerBody address={ADDRESS} host={viewHost} />);

    await settled();
    expect(screen.getByTestId("capi-details-spinner")).toBeDefined();

    unmount();
    host.registerApi(api);
    await settled();
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe("the read of a KubeadmControlPlaneTemplate where React runs an effect twice (SPEC-0011, P15)", () => {
  it("is one get all the same, for an API of the kind that the host registers late", async () => {
    const api = apiOf(() => Promise.resolve(templateOf()));

    render(
      <StrictMode>
        <ControlPlaneTemplateDrawerBody address={ADDRESS} host={viewHost} />
      </StrictMode>,
    );
    await settled();
    host.registerApi(api);
    await settled();

    expect(api.get).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("capi-template-details-view")).toBeDefined();
  });
});

describe("the states of the read of a KubeadmControlPlaneTemplate (SPEC-0011, P7, P15, The states that are not the happy one)", () => {
  it("says that it is not there in two sentences, always both, and nothing else", async () => {
    await opened(() => Promise.reject(Object.assign(new Error("not found"), { code: 404 })));

    expect(linesOf("capi-details-not-found")).toEqual([
      `No KubeadmControlPlaneTemplate ${NAME} in the namespace ${NAMESPACE}.`,
      CONTROL_PLANE_TEMPLATE_WORDS.goneSince,
    ]);
    expect(screen.queryByTestId("capi-template-details-permission")).toBeNull();
    expect(screen.queryByTestId("capi-details-section-events")).toBeNull();
  });

  it("says a refusal, with the message of the answer and the permission that the read takes, and nothing else", async () => {
    const message = `kubeadmcontrolplanetemplates.${GROUP} "${NAME}" is forbidden`;

    await opened(() => Promise.reject({ kind: "Status", code: 403, message }));

    expect(linesOf("capi-details-unread")).toEqual([
      `The KubeadmControlPlaneTemplate ${NAME} of the namespace ${NAMESPACE} could not be read.`,
      message,
      `Reading it takes get on kubeadmcontrolplanetemplates of ${GROUP}, in that namespace or over the whole cluster.`,
    ]);
    expect(screen.queryByTestId("capi-template-details-view")).toBeNull();
    expect(screen.queryByTestId("capi-details-not-found")).toBeNull();
  });

  it.each([
    ["any other failure, with its message", () => Promise.reject(new Error("the server broke")), "the server broke"],
    ["an answer with no object", () => Promise.resolve(null), CONTROL_PLANE_TEMPLATE_WORDS.noObject],
  ])("says %s, with no permission", async (_name, answer, message) => {
    await opened(answer);

    expect(linesOf("capi-details-unread")).toEqual([
      `The KubeadmControlPlaneTemplate ${NAME} of the namespace ${NAMESPACE} could not be read.`,
      message,
    ]);
    expect(screen.queryByTestId("capi-template-details-permission")).toBeNull();
  });
});

describe("the ClusterClass among the owners of a KubeadmControlPlaneTemplate (SPEC-0011, P13, 1; SPEC-0012, P9)", () => {
  it.each(["cluster.x-k8s.io/v1beta2", "cluster.x-k8s.io/v1beta1"])(
    "is a button to the details of the class in the namespace of the template, whatever its version, %s, with no read of it",
    async (apiVersion) => {
      const { api } = await opened(() =>
        Promise.resolve(templateOf({ ownerReferences: [{ apiVersion, kind: "ClusterClass", name: "quick-start" }] })),
      );
      const button = within(screen.getByTestId(OWNERS)).getByRole("button", { name: "Open ClusterClass quick-start" });

      expect(screen.getByTestId(OWNERS).textContent).toContain("ClusterClass quick-start");
      expect(button.textContent).toBe("quick-start");
      expect(button.getAttribute("data-capi-opens")).toBe(`cluster-class:${NAMESPACE}/quick-start`);
      fireEvent.click(button);
      expect(viewHost.openClusterClass.mock.calls).toEqual([[NAMESPACE, "quick-start"]]);
      expect(api.get).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ["a ClusterClass of another group", { apiVersion: "example.com/v1", kind: "ClusterClass", name: "other" }],
    ["another kind of Cluster API", { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "other" }],
  ])("is not %s, which is text", async (_name, owner) => {
    await opened(() => Promise.resolve(templateOf({ ownerReferences: [owner] })));

    expect(screen.getByTestId(OWNERS).textContent).toContain(`${owner.kind} other`);
    expect(document.querySelectorAll("[data-capi-opens]")).toHaveLength(0);
  });

  it("is not there for a template with no owner, and nothing looks for one", async () => {
    await opened(() => Promise.resolve(templateOf({ ownerReferences: undefined })));

    expect(screen.queryByTestId(OWNERS)).toBeNull();
    expect(document.documentElement.textContent).not.toContain("ClusterClass");
  });
});

describe("the events of a KubeadmControlPlaneTemplate (SPEC-0017, P1, P4)", () => {
  it("are around the sections, once: the line of the newest Warning first, and the section last", async () => {
    host.cluster.set("/api/v1/events", {
      items: [
        {
          apiVersion: "v1",
          kind: "Event",
          metadata: { name: "warned", namespace: NAMESPACE, uid: "uid-of-warned" },
          involvedObject: { kind: KIND, name: NAME, uid: "uid-of-template" },
          type: "Warning",
          reason: "SomeReason",
          message: "about the template",
        },
      ],
      failures: [],
    });
    await opened(() => Promise.resolve(templateOf()));

    const [line, ...lines] = screen.getAllByTestId("capi-events-newest-warning");
    const view = screen.getByTestId("capi-template-details-view");

    expect(lines).toEqual([]);
    expect(line.textContent).toBe("Newest warning: SomeReason");
    expect(view.firstElementChild).toBe(line.parentElement);
    expect(screen.getAllByTestId("capi-details-section-events")).toEqual([view.lastElementChild]);
    expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual([
      "about the template",
    ]);
  });
});

describe("the clock of the details of a KubeadmControlPlaneTemplate (SPEC-0003, How a view uses it)", () => {
  it("says that the instant of the rollout has passed as it passes, with no other read", async () => {
    vi.useFakeTimers({ now: CAPTURE, toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });

    const spec = { template: { spec: { rollout: { after: at(10) } } } };
    const { api } = await opened(() => Promise.resolve(templateOf({}, spec)));
    const after = () => screen.getByTestId("capi-template-details-rollout-after").textContent;

    expect(after()).not.toContain(", passed");
    act(() => vi.advanceTimersByTime(10_000));
    expect(after()).toContain(", passed");
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});

describe("the kubeadm configuration of a KubeadmControlPlaneTemplate, never shown (SPEC-0011, P4, Safety)", () => {
  const marked = ["marked-content-of-a-file", "marked-hash-of-a-password", "marked-command", "marked-extra-argument"];
  const kubeadmConfigSpec = {
    files: [{ path: "/etc/kubernetes/some-file", content: marked[0] }],
    users: [{ name: "some-user", passwd: marked[1] }],
    preKubeadmCommands: [marked[2]],
  };
  // The API server names an extra argument by its name and its value in the managed fields.
  const managedFields = [
    {
      manager: "kubectl",
      operation: "Apply",
      fieldsV1: { "f:spec": { "f:template": { [`k:{"name":"a","value":"${marked[3]}"}`]: {} } } },
    },
  ];
  const copy = { "kubectl.kubernetes.io/last-applied-configuration": JSON.stringify({ spec: { kubeadmConfigSpec } }) };

  it("leaves no value of it in the details, their tooltips and the logs, nor of the annotations and the managed fields that copy it", async () => {
    const logs = [
      ...(["log", "info", "debug", "warn", "error"] as const).map((name) =>
        vi.spyOn(console, name).mockImplementation(() => undefined),
      ),
      ...Object.values(Common.logger),
    ];
    const template = templateOf(
      { annotations: copy, managedFields },
      { template: { metadata: { annotations: copy }, spec: { kubeadmConfigSpec } } },
    );

    onTestFinished(() => void vi.restoreAllMocks());
    for (const log of logs) log.mockClear();
    await opened(() => Promise.resolve(template));

    const shown = document.documentElement.outerHTML;
    const logged = JSON.stringify(logs.map((log) => log.mock.calls));

    for (const text of [marked[0], marked[3]]) expect(JSON.stringify(template)).toContain(text);
    expect(screen.getByTestId("capi-template-details-kubeadm-configuration").textContent).toContain("not shown");
    for (const text of marked) {
      expect(shown).not.toContain(text);
      expect(logged).not.toContain(text);
    }
    expect(screen.getByTestId("capi-details-managed-fields").textContent).toContain(
      `kubectl: Apply${MANAGED_FIELDS_NOT_SHOWN}`,
    );
  });
});
