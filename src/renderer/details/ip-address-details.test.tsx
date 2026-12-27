// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { ipamPoolDefinitions } from "../../../e2e/scripts/manifests.mts";
import { parseDocuments } from "../../../e2e/scripts/yaml.mts";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, DEV_DEFINITIONS, hostObject, serve, TREE_APIS } from "../../../test/host-stores";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects, IPAM_KEYS, ipamObjectsOf, POOL_DEFINITIONS, POOL_GROUP } from "../../../test/view-sources";
import { indexContext } from "../../common/views/context";
import { definitionOf } from "../../common/views/references";
import { publishPageSource } from "../reads/cluster-source";
import {
  IPAddressClaimPanel,
  IPAddressPanel,
  SourcedIPAddressClaimView,
  SourcedIPAddressView,
} from "./ip-address-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { IpamOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../../common/status/index";
import type { KindObjects } from "../../common/views/context";
import type { ReadsState } from "../../common/views/read-state";
import type { IPAddress } from "../api/ip-address/ip-address-v1beta2";
import type { IPAddressClaim } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { IPAddressSource } from "./ip-address-details";

// The cases of SPEC-0015, "Tests", "Unit", of the details of an IPAddressClaim and of an IPAddress (P7), from the set of
// the fixtures and from copies of it for the states that no fixture holds: the sections of each in their order, and what
// each leaves out; Place, with the Cluster, the Machine and the owner of a claim, and the claim of an address; the pool
// in its forms; the address with its copy control; the doors (P13); the owners in the metadata; what a view keeps of an
// object that is not there any more; whose reads it takes; its clock; and its error boundaries. What the sections hold is
// the case of `ip-address-details.test.ts`, the sections of the nodes of the tree those of `object-details.test.tsx`.

const NAMESPACE = "freelens-capi-ip-addresses";
const MACHINE = `${NAMESPACE}-control-plane-q7m4t`;
const IPAM = "ipam.cluster.x-k8s.io";
const CLAIM = "capi-ip-address-claim";
const ADDRESS = "capi-ip-address";

type Writable = Record<string, any>;
type Change = (named: (kind: string, name: string) => Writable, objects: Writable[]) => void;
type Kind = "IPAddressClaim" | "IPAddress";

// The objects of the set, as the stores of the host hold them, with the change of the case.
function heldOf(change: Change = () => undefined, state = "ip-addresses"): readonly KubeObjectData[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  change((kind, name) => {
    const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

    if (found === undefined) throw new Error(`No ${kind} ${name}`);
    return found;
  }, objects);
  return hostObjects(objects as unknown as KubeObject[]) as unknown as KubeObjectData[];
}

// The reads of the page of the IP addresses over those objects.
function sourceOf(held: readonly KubeObjectData[] = heldOf(), options: IpamOptions = {}): IPAddressSource {
  const objects = ipamObjectsOf(held, options);
  const index = indexContext(objects);
  const { ipam } = objects;

  if (ipam === undefined) throw new Error("No IPAM in the context");
  return {
    reads: objects.reads,
    definitions: undefined as unknown as IPAddressSource["definitions"],
    clusters: () => objects.clusters as ReturnType<IPAddressSource["clusters"]>,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      {
        kind: "IPAddressClaim",
        noun: "IPAddressClaims",
        resource: "ipaddressclaims",
        group: IPAM,
        feeds: "rows",
        key: IPAM_KEYS.claims,
      },
      {
        kind: "IPAddress",
        noun: "IPAddresses",
        resource: "ipaddresses",
        group: IPAM,
        feeds: "parts",
        key: IPAM_KEYS.addresses,
      },
    ],
    ipAddressClaims: () => ipam.claims as KindObjects<never>,
    ipAddresses: () => ipam.addresses,
    providerObjects: () => new Map(),
  };
}

function viewOf(kind: Kind, name: string, page: IPAddressSource, viewHost: ViewHost = viewHostOfMocks()) {
  const View = kind === "IPAddress" ? SourcedIPAddressView : SourcedIPAddressClaimView;

  return <View page={page} namespace={NAMESPACE} name={name} host={viewHost} metadata={true} />;
}

function shown(kind: Kind, name: string, page: IPAddressSource = sourceOf(), viewHost?: ViewHost) {
  return render(viewOf(kind, name, page, viewHost));
}

function sectionIds(): (string | null)[] {
  return [...document.querySelectorAll("[data-testid*='-section-']")].map((each) => each.getAttribute("data-testid"));
}

// The words of an element, the spinner of the host as one, and without those of its tooltips.
function wordsOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;

  for (const hidden of copy.querySelectorAll('[data-testid$="-tooltip"]')) hidden.remove();
  for (const spinner of copy.querySelectorAll('[data-testid="capi-details-spinner"]')) {
    spinner.textContent = "(spinner)";
  }
  return (copy.textContent ?? "").replace(/\s+\(spinner\)/, " (spinner)");
}

// The rows of a section, each by its name and its words.
function rows(section: string): string[] {
  return [...screen.getByTestId(section).querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${wordsOf(row.querySelector(".value") ?? row)}`,
  );
}

// What the controls of an element open: what a button says that it opens, or the address of a link.
function targetsOf(testId: string): string[] {
  return [...screen.getByTestId(testId).querySelectorAll("a, button[data-capi-opens]")].map(
    (control) => control.getAttribute("data-capi-opens") ?? decodeURIComponent(control.getAttribute("href") ?? ""),
  );
}

const buttonIn = (testId: string) => within(screen.getByTestId(testId)).getByRole("button") as HTMLButtonElement;

const poolLink = (kind: string, name: string) => `?kube-details=/apis/test/${kind}/${NAMESPACE}/${name}`;
const OWNER_LINK = `?kube-details=/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}/devmachines/${MACHINE}`;
const permission = (resource: string, group: string) =>
  `Reading it takes get, list and watch on ${resource} of ${group}, in that namespace or over the whole cluster.`;

const settle = async () => {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
};

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the sections (SPEC-0015, P7)", () => {
  it("of a claim: the metadata, Status, Place, Pool, Address, Conditions and the events, in this order", () => {
    shown("IPAddressClaim", "fulfilled");

    expect(sectionIds()).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      `${CLAIM}-section-place`,
      `${CLAIM}-section-pool`,
      `${CLAIM}-section-address`,
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
  });

  it("of a claim with no condition, unset or empty: no Conditions, and the others", () => {
    const empty = heldOf((named) => {
      named("IPAddressClaim", "waiting").status = { conditions: [] };
    });

    for (const source of [sourceOf(), sourceOf(empty)]) {
      const { unmount } = shown("IPAddressClaim", "waiting", source);

      expect(sectionIds()).toEqual([
        "capi-details-section-metadata",
        "capi-details-section-status",
        `${CLAIM}-section-place`,
        `${CLAIM}-section-pool`,
        `${CLAIM}-section-address`,
        "capi-details-section-events",
      ]);
      unmount();
    }
  });

  it("of an address: the metadata, Place, Address and the events, with no Status, which one that is deleting alone has", () => {
    const { unmount } = shown("IPAddress", "fulfilled");

    expect(sectionIds()).toEqual([
      "capi-details-section-metadata",
      `${ADDRESS}-section-place`,
      `${ADDRESS}-section-address`,
      "capi-details-section-events",
    ]);
    unmount();

    shown(
      "IPAddress",
      "fulfilled",
      sourceOf(
        heldOf((named) => {
          named("IPAddress", "fulfilled").metadata.deletionTimestamp = "2025-12-31T23:58:00Z";
        }),
      ),
    );
    expect(sectionIds()).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      `${ADDRESS}-section-place`,
      `${ADDRESS}-section-address`,
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-section-status").textContent).toContain("Deleting");
  });
});

describe("Place of a claim (P5, P7, P13)", () => {
  const place = `${CLAIM}-section-place`;

  it("holds the Cluster and the Machine, buttons to their pages, and the owner that the Machine names, a link to the details of the host that says what it rests on", () => {
    const doors = viewHostOfMocks();

    shown("IPAddressClaim", "fulfilled", sourceOf(), doors);

    expect(rows(place)).toEqual([`Cluster: ${NAMESPACE}`, `Machine: ${MACHINE}`, `Owner: DevMachine ${MACHINE}`]);
    expect(targetsOf(place)).toEqual([
      `cluster:${NAMESPACE}/${NAMESPACE}`,
      `machine:${NAMESPACE}/${MACHINE}`,
      OWNER_LINK,
    ]);
    expect(screen.getByTestId(`${CLAIM}-owner-tooltip`).textContent).toBe(
      "infrastructure.cluster.x-k8s.io" +
        "The link rests on the definition of its kind: this view does not read the owner.",
    );

    fireEvent.click(buttonIn(`${CLAIM}-place-cluster`));
    fireEvent.click(buttonIn(`${CLAIM}-place-machine`));
    expect(doors.openCluster.mock.calls).toEqual([[NAMESPACE, NAMESPACE]]);
    expect(doors.openMachine.mock.calls).toEqual([[NAMESPACE, MACHINE]]);
  });

  it("says N/A of what a claim does not name, and why, with no row of an owner that it has not", () => {
    shown("IPAddressClaim", "no-cluster");

    // Each with why in its tooltip.
    expect(rows(place)).toEqual(["Cluster: N/AThis claim names no Cluster", "Machine: N/ANo controller owner"]);
    expect(targetsOf(place)).toEqual([]);
  });

  it("says once that no Machine names the owner, whose own row has its name", () => {
    shown(
      "IPAddressClaim",
      "fulfilled",
      sourceOf(
        heldOf((_named, objects) =>
          objects.splice(
            objects.findIndex(({ kind }) => kind === "Machine"),
            1,
          ),
        ),
      ),
    );

    expect(rows(place).slice(1)).toEqual([
      "Machine: No Machine names the owner of this claim",
      `Owner: DevMachine ${MACHINE}`,
    ]);
  });

  it("says of the kinds that could not be read what the cluster answered and the permission, each once, and shows the spinner while they load", () => {
    const { unmount } = shown("IPAddressClaim", "fulfilled", sourceOf(heldOf(), { held: ["clusters", "machines"] }));

    expect(rows(place)[0]).toMatch(new RegExp(`^Cluster: ${NAMESPACE}Not read\\. .*clusters is forbidden`));
    expect(rows(place)[1]).toBe(`Machine: Not read.machines is forbidden${permission("machines", "cluster.x-k8s.io")}`);
    expect(targetsOf(place)).toEqual([OWNER_LINK]);
    unmount();

    shown("IPAddressClaim", "fulfilled", sourceOf(heldOf(), { pending: ["clusters", "machines"] }));
    expect(rows(place).slice(0, 2)).toEqual([`Cluster: ${NAMESPACE} (spinner)`, "Machine: (spinner)"]);
  });
});

describe("the pool (P4, P7)", () => {
  const pool = `${CLAIM}-section-pool`;

  it.each([
    [
      "that is ready, a link to the details of the host, with its health and its Ready",
      "fulfilled",
      [`Pool: AddressPool ready${POOL_GROUP}`, "Health: Healthy", "Ready: True, Ready since 2025-12-31T23:15:01Z"],
      [poolLink("AddressPool", "ready")],
    ],
    [
      "that is not ready, with its message under its Ready",
      "pool-not-ready",
      [
        `Pool: AddressPool not-ready${POOL_GROUP}`,
        "Health: Unhealthy",
        "Ready: False, NoPrefix since 2025-12-31T23:15:01ZThe range of the pool has no prefix",
      ],
      [poolLink("AddressPool", "not-ready")],
    ],
    [
      "that writes no Ready, with no such row",
      "fulfilled-v6",
      [`Pool: PrefixPool unreported${POOL_GROUP}`, "Health: Unknown"],
      [poolLink("PrefixPool", "unreported")],
    ],
    [
      "that is not there, with no health and no link",
      "no-pool",
      [`Pool: AddressPool gone${POOL_GROUP}Pool gone not found`],
      [],
    ],
    [
      "of a kind that the cluster does not serve",
      "no-kind",
      [`Pool: RetiredPool retired${POOL_GROUP}Not read. This cluster serves no such kind.`],
      [],
    ],
  ])("%s", (_what, claim, words, targets) => {
    shown("IPAddressClaim", claim);

    expect(rows(pool)).toEqual(words);
    expect(targetsOf(pool)).toEqual(targets);
  });

  it("that could not be read, with what the cluster answered and the permission, and the spinner while it loads", () => {
    const { unmount } = shown("IPAddressClaim", "fulfilled", sourceOf(heldOf(), { held: ["addressPools"] }));

    expect(rows(pool)).toEqual([
      `Pool: AddressPool ready${POOL_GROUP}Not read. Its kind could not be read in this namespace.` +
        `addressPools is forbidden${permission("addresspools", POOL_GROUP)}`,
    ]);
    // Why is in sight under the pool, and not in a tooltip a second time.
    expect(screen.getByTestId(`${CLAIM}-pool-reference`).textContent).toBe("AddressPool ready");
    expect(screen.queryByTestId(`${CLAIM}-pool-reference-tooltip`)).toBeNull();
    unmount();

    shown("IPAddressClaim", "fulfilled", sourceOf(heldOf(), { pending: ["addressPools"] }));
    expect(rows(pool)).toEqual([`Pool: AddressPool ready (spinner)${POOL_GROUP}`]);
  });

  it("of a kind with no namespace, a link by its definition alone, which its tooltip says, with no health", () => {
    const clusterWide = structuredClone(POOL_DEFINITIONS.AddressPool) as Writable;

    clusterWide.spec.scope = "Cluster";

    const definition = definitionOf(clusterWide as KubeObjectData);

    if (definition === undefined) throw new Error("No definition of the pool");
    shown(
      "IPAddressClaim",
      "fulfilled",
      sourceOf(heldOf(), { definitions: { AddressPool: { state: "read", definition } } }),
    );

    expect(rows(pool)).toEqual([`Pool: AddressPool ready${POOL_GROUP}`]);
    expect(targetsOf(pool)).toEqual([`?kube-details=/apis/${POOL_GROUP}/v1alpha1/addresspools/ready`]);
    // The group is under the pool, and not in the tooltip a second time.
    expect(screen.getByTestId(`${CLAIM}-pool-reference-tooltip`).textContent).toBe(
      "Its kind has no namespace: the link rests on its definition, and this view does not read the pool.",
    );
  });
});

describe("the address (P7, P8)", () => {
  const section = `${CLAIM}-section-address`;

  it("of a claim: its IPAddress, a button to its details, the address with its prefix, and its gateway where it has one", () => {
    const doors = viewHostOfMocks();
    const { unmount } = shown("IPAddressClaim", "fulfilled", sourceOf(), doors);

    expect(rows(section)).toEqual(["IPAddress: fulfilled", "Address: 10.10.0.11/24copy", "Gateway: 10.10.0.1"]);
    expect(targetsOf(section)).toEqual([`ip-address:address/${NAMESPACE}/fulfilled`]);
    fireEvent.click(buttonIn(`${CLAIM}-address-object`));
    expect(doors.openIPAddress.mock.calls).toEqual([[NAMESPACE, "fulfilled"]]);
    unmount();

    shown("IPAddressClaim", "fulfilled-v6");
    expect(rows(section)).toEqual(["IPAddress: fulfilled-v6", "Address: fd00:10:10::11/64copy"]);
  });

  it("of a claim that has none yet, names one that is not there, or whose IPAddresses load or could not be read: the words, with nothing to open or to copy", () => {
    const cases: [IPAddressSource, string, string][] = [
      [sourceOf(), "waiting", "No address yet"],
      [
        sourceOf(
          heldOf((_named, objects) =>
            objects.splice(
              objects.findIndex(({ kind, metadata }) => kind === "IPAddress" && metadata.name === "fulfilled"),
              1,
            ),
          ),
        ),
        "fulfilled",
        "IPAddress fulfilled not found",
      ],
      [sourceOf(heldOf(), { pending: ["addresses"] }), "fulfilled", "(spinner)"],
      [
        sourceOf(heldOf(), { held: ["addresses"] }),
        "fulfilled",
        `Not read.addresses is forbidden${permission("ipaddresses", IPAM)}`,
      ],
    ];

    for (const [source, name, words] of cases) {
      const { unmount } = shown("IPAddressClaim", name, source);

      expect(rows(section)).toEqual([`Address: ${words}`]);
      expect(within(screen.getByTestId(section)).queryByRole("button")).toBeNull();
      unmount();
    }
  });

  it("of an IPAddress: the address, the gateway or N/A with why, and the family, with no button to itself", () => {
    const { unmount } = shown("IPAddress", "fulfilled");

    expect(rows(`${ADDRESS}-section-address`)).toEqual([
      "Address: 10.10.0.11/24copy",
      "Gateway: 10.10.0.1",
      "Family: IPv4",
    ]);
    expect(targetsOf(`${ADDRESS}-section-address`)).toEqual([]);
    unmount();

    shown("IPAddress", "fulfilled-v6");
    expect(rows(`${ADDRESS}-section-address`)).toEqual([
      "Address: fd00:10:10::11/64copy",
      // Why in its tooltip.
      "Gateway: N/Anot set",
      "Family: IPv6",
    ]);
  });

  it("is copied to the clipboard by a button with its label, and selected, with nothing thrown, where the frame has no clipboard or refuses it", async () => {
    const writeText = vi.fn(async (_text: string) => undefined);
    const copy = () => screen.getByTestId(`${CLAIM}-address-copy`) as HTMLButtonElement;
    const selected = () => window.getSelection()?.toString();

    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    shown("IPAddressClaim", "fulfilled");
    expect(copy().tagName).toBe("BUTTON");
    expect(copy().type).toBe("button");
    expect(copy().getAttribute("aria-label")).toBe("Copy the address");
    await act(async () => {
      fireEvent.click(copy());
    });
    expect(writeText.mock.calls).toEqual([["10.10.0.11/24"]]);
    expect(copy().textContent).toBe("copied");
    cleanup();

    for (const clipboard of [undefined, { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) }]) {
      vi.stubGlobal("navigator", { ...navigator, clipboard });
      shown("IPAddressClaim", "fulfilled");
      window.getSelection()?.removeAllRanges();
      await act(async () => {
        fireEvent.click(copy());
      });
      expect(selected()).toBe("10.10.0.11/24");
      expect(copy().textContent).toBe("copy");
      cleanup();
    }
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("that is not written has nothing to copy", () => {
    shown(
      "IPAddress",
      "fulfilled",
      sourceOf(
        heldOf((named) => {
          named("IPAddress", "fulfilled").spec.address = "";
        }),
      ),
    );

    expect(screen.getByTestId(`${ADDRESS}-address-text`).textContent).toBe("N/A");
    expect(screen.queryByTestId(`${ADDRESS}-address-copy`)).toBeNull();
  });
});

describe("Place of an address (P7, P9, P13)", () => {
  const place = `${ADDRESS}-section-place`;
  const POOL = [
    `Pool: AddressPool ready${POOL_GROUP}`,
    "Pool health: Healthy",
    "Pool Ready: True, Ready since 2025-12-31T23:15:01Z",
  ];

  it("holds the claim that it names, a button to its details, through it the Cluster and the Machine, and its pool", () => {
    const doors = viewHostOfMocks();

    shown("IPAddress", "fulfilled", sourceOf(), doors);

    expect(rows(place)).toEqual(["Claim: fulfilled", `Cluster: ${NAMESPACE}`, `Machine: ${MACHINE}`, ...POOL]);
    expect(targetsOf(place)).toEqual([
      `ip-address:${NAMESPACE}/fulfilled`,
      `cluster:${NAMESPACE}/${NAMESPACE}`,
      `machine:${NAMESPACE}/${MACHINE}`,
      poolLink("AddressPool", "ready"),
    ]);
    expect(screen.queryByTestId(`${ADDRESS}-no-claim`)).toBeNull();
    fireEvent.click(buttonIn(`${ADDRESS}-place-claim`));
    expect(doors.openIPAddressClaim.mock.calls).toEqual([[NAMESPACE, "fulfilled"]]);
  });

  it("says that the claim is not there, once, with no Cluster and no Machine", () => {
    shown("IPAddress", "orphan");

    expect(rows(place)).toEqual(["Claim: Claim released not found", ...POOL]);
    expect(screen.queryByTestId(`${ADDRESS}-no-claim`)).toBeNull();
  });

  it("says why it is the address of no claim when the claim that it names has another", () => {
    shown("IPAddress", "other");

    expect(rows(place)[0]).toBe("Claim: fulfilled");
    expect(screen.getByTestId(`${ADDRESS}-no-claim`).textContent).toBe(
      "It is the address of no claim: claim fulfilled has another address.",
    );
  });

  it("names the claim that could not be read, with what the cluster answered and the permission, and the spinner after its name while the claims load", () => {
    const { unmount } = shown("IPAddress", "fulfilled", sourceOf(heldOf(), { held: ["claims"] }));

    expect(rows(place)).toEqual([
      `Claim: fulfilledNot read.claims is forbidden${permission("ipaddressclaims", IPAM)}`,
      ...POOL,
    ]);
    unmount();

    shown("IPAddress", "fulfilled", sourceOf(heldOf(), { pending: ["claims"] }));
    expect(rows(place)).toEqual(["Claim: fulfilled (spinner)", ...POOL]);
    expect(targetsOf(place)).toEqual([poolLink("AddressPool", "ready")]);
  });

  it("holds the pool of the claim too when the claim names another", () => {
    shown(
      "IPAddress",
      "fulfilled",
      sourceOf(
        heldOf((named) => {
          named("IPAddressClaim", "fulfilled").spec.poolRef.name = "not-ready";
        }),
      ),
    );

    expect(rows(place).slice(-1)).toEqual([`Pool of the claim: AddressPool not-ready${POOL_GROUP}`]);
    expect(targetsOf(`${ADDRESS}-pool-of-claim`)).toEqual([poolLink("AddressPool", "not-ready")]);
  });
});

describe("the owners in the metadata (P7; SPEC-0004, P32)", () => {
  it("of a claim: its controller, a link to the details of the host", () => {
    shown("IPAddressClaim", "fulfilled");

    expect(targetsOf("capi-details-owners")).toEqual([OWNER_LINK]);
  });

  it("of a claim that a Cluster owns: a button to the details of that Cluster, and any other as text", () => {
    const owner = (kind: string, name: string) => ({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind,
      name,
      uid: name,
    });

    shown(
      "IPAddressClaim",
      "waiting",
      sourceOf(
        heldOf((named) => {
          named("IPAddressClaim", "waiting").metadata.ownerReferences = [
            owner("Cluster", NAMESPACE),
            owner("Machine", "another"),
          ];
        }),
      ),
    );

    expect(targetsOf("capi-details-owners")).toEqual([`cluster:${NAMESPACE}/${NAMESPACE}`]);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain("another");
  });

  it("of an address: its claim, a button to its details, and its pool, a link to the details of the host; a claim that is not read, as text", () => {
    const doors = viewHostOfMocks();
    const { unmount } = shown("IPAddress", "fulfilled", sourceOf(), doors);

    expect(targetsOf("capi-details-owners")).toEqual([
      `ip-address:${NAMESPACE}/fulfilled`,
      poolLink("AddressPool", "ready"),
    ]);
    fireEvent.click(buttonIn("capi-details-owners"));
    expect(doors.openIPAddressClaim.mock.calls).toEqual([[NAMESPACE, "fulfilled"]]);
    unmount();

    shown("IPAddress", "fulfilled", sourceOf(heldOf(), { held: ["claims"] }));
    expect(targetsOf("capi-details-owners")).toEqual([poolLink("AddressPool", "ready")]);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain("IPAddressClaim fulfilled");
  });
});

describe("the states of a view (P7; SPEC-0004, P25)", () => {
  it.each([
    ["IPAddressClaim", "ipaddressclaims", "IPAddressClaims", "claims"],
    ["IPAddress", "ipaddresses", "IPAddresses", "addresses"],
  ] as const)(
    "says that the namespace has no such %s, that it loads, and that it could not be read, with the permission",
    (kind, resource, plural, key) => {
      const { unmount } = shown(kind, "nothing");

      expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
        `No ${kind} ${NAMESPACE}/nothing is in the namespace ${NAMESPACE}, which was read.`,
      );
      unmount();

      // A load that has not ended and one that was refused leave the store empty.
      const none = heldOf().filter((object) => object.kind !== kind);
      const loading = shown(kind, "fulfilled", sourceOf(none, { loaded: [NAMESPACE], pending: [key] }));

      expect(screen.getByTestId("capi-details-loading")).toBeDefined();
      loading.unmount();

      const refused = shown(kind, "fulfilled", sourceOf(none, { loaded: [NAMESPACE], held: [key] }));

      expect(refused.container.textContent).toContain(plural);
      expect(refused.container.textContent).toContain(`get, list and watch on ${resource} of ${IPAM}`);
      expect(sectionIds()).toEqual([]);
    },
  );

  it.each(["IPAddressClaim", "IPAddress"] as const)(
    "keeps what it showed of an %s that is not there any more, says so, and shows nothing of it under another name",
    (kind) => {
      const without = sourceOf(
        heldOf((_named, objects) =>
          objects.splice(
            objects.findIndex((object) => object.kind === kind && object.metadata.name === "fulfilled"),
            1,
          ),
        ),
      );
      const { rerender } = shown(kind, "fulfilled");
      const before = sectionIds();

      rerender(viewOf(kind, "fulfilled", without));
      expect(screen.getByTestId("capi-details-gone").textContent).toBe(
        `This ${kind} is not there any more: what it showed is kept until the details close.`,
      );
      expect(sectionIds()).toEqual(before);

      rerender(viewOf(kind, "nothing", without));
      expect(screen.queryByTestId("capi-details-gone")).toBeNull();
      expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
    },
  );

  // The reads of the page after a refresh of a kind that failed, whose store keeps what it held.
  const afterFailure = (source: IPAddressSource, key: string): IPAddressSource => ({
    ...source,
    reads: {
      ...source.reads,
      kinds: {
        ...source.reads.kinds,
        [key]: {
          ...source.reads.kinds[key],
          refreshHold: {
            namespaces: [NAMESPACE],
            failures: [{ refused: false, message: "the list after the watch expired failed" }],
            at: CAPTURE,
          },
        },
      } as ReadsState["kinds"],
    },
  });

  it("says a refresh of the IPAddresses that failed before the sections of an address, which has no Status, and in the Status of one that is deleting; and one of the claims in the Status of a claim", () => {
    const words = `The IPAddresses could not be read again, at ${new Date(CAPTURE).toISOString()}the list after the watch expired failed`;
    const first = shown("IPAddress", "fulfilled", afterFailure(sourceOf(), IPAM_KEYS.addresses));

    expect(screen.getByTestId(`${ADDRESS}-reads`).textContent).toContain(words);
    expect(screen.getByTestId(`${ADDRESS}-reads`).getAttribute("role")).toBe("status");
    first.unmount();

    const deleting = heldOf((named) => {
      named("IPAddress", "fulfilled").metadata.deletionTimestamp = "2025-12-31T23:58:00Z";
    });
    const second = shown("IPAddress", "fulfilled", afterFailure(sourceOf(deleting), IPAM_KEYS.addresses));

    expect(screen.queryByTestId(`${ADDRESS}-reads`)).toBeNull();
    expect(screen.getByTestId("capi-details-freshness").textContent).toContain(words);
    second.unmount();

    shown("IPAddressClaim", "fulfilled", afterFailure(sourceOf(), IPAM_KEYS.claims));
    expect(screen.getByTestId("capi-details-freshness").textContent).toContain(
      "The IPAddressClaims could not be read again",
    );
    cleanup();

    // The refresh of the other kind is not one of the object.
    shown("IPAddress", "fulfilled", afterFailure(sourceOf(), IPAM_KEYS.claims));
    expect(screen.queryByTestId(`${ADDRESS}-reads`)).toBeNull();
  });
});

describe("the panels in the details of the host, and whose reads a view takes (P7; SPEC-0004, P16, P31; SPEC-0017, P7)", () => {
  // The cluster of the objects of the set, whose APIs the host registered, for a view with stores of its own.
  function serveObjects(held: readonly KubeObjectData[]) {
    const pools = ipamPoolDefinitions().map((text) => hostObject((parseDocuments(text) as Writable[])[0]));

    serve(undefined, [...DEFINITIONS, ...DEV_DEFINITIONS, ...pools] as Parameters<typeof serve>[1]);

    const poolApis = Object.values(POOL_DEFINITIONS).map(({ spec }) => {
      const { kind, plural } = (spec as Writable).names;

      return {
        kind,
        apiVersionWithGroup: `${POOL_GROUP}/v1alpha1`,
        apiBase: `/apis/${POOL_GROUP}/v1alpha1/${plural}`,
        isNamespaced: true,
      };
    });
    const apis = [TREE_APIS.ipAddressClaims, TREE_APIS.ipAddresses, ...poolApis];

    for (const api of apis) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...apis]) {
      host.cluster.set(api.apiBase, { items: held.filter(({ kind }) => kind === api.kind), failures: [] });
    }
  }

  function published(source: Parameters<typeof publishPageSource>[0]) {
    onTestFinished(publishPageSource(source));
  }

  function panelOf(kind: Kind, held: readonly KubeObjectData[], viewHost: ViewHost = viewHostOfMocks()) {
    const object = held.find((each) => each.kind === kind && each.metadata.name === "fulfilled");

    return render(
      kind === "IPAddress" ? (
        <IPAddressPanel object={object as unknown as IPAddress} {...viewHost} />
      ) : (
        <IPAddressClaimPanel object={object as unknown as IPAddressClaim} {...viewHost} />
      ),
    );
  }

  const OF_PANEL = {
    IPAddressClaim: [
      "capi-details-section-status",
      `${CLAIM}-section-place`,
      `${CLAIM}-section-pool`,
      `${CLAIM}-section-address`,
      "capi-details-section-conditions",
    ],
    IPAddress: [`${ADDRESS}-section-place`, `${ADDRESS}-section-address`],
  };

  it.each(["IPAddressClaim", "IPAddress"] as const)(
    "the panel of an %s has the sections with neither the metadata nor the events, which are the host's, from the reads of the page of the IP addresses while it is mounted, with no store of its own",
    (kind) => {
      const held = heldOf();
      const built = host.builtStores.length;

      published(sourceOf(held));
      panelOf(kind, held);

      expect(sectionIds()).toEqual(OF_PANEL[kind]);
      expect(host.builtStores).toHaveLength(built);
    },
  );

  it.each(["IPAddressClaim", "IPAddress"] as const)(
    "the panel of an %s reads with stores of its own what the page shows, while the page that is mounted lists another kind or does not read the namespace, and opens the pages of the extension",
    async (kind) => {
      const held = heldOf();

      serveObjects(held);
      const { ipAddressClaims, ipAddresses, ...others } = sourceOf(held);
      const page = render(viewOf(kind, "fulfilled", { ...others, ipAddressClaims, ipAddresses }));
      // The Status ends with the lines of the read of the providers, which the frame starts with those stores.
      const words = () =>
        OF_PANEL[kind]
          .filter((id) => id !== "capi-details-section-status")
          .map((id) => screen.getByTestId(id).textContent);
      const ofPage = words();

      page.unmount();

      for (const mounted of [others, sourceOf(held, { loaded: ["elsewhere"] })]) {
        const withdraw = publishPageSource(mounted);
        const built = host.builtStores.length;
        const doors = viewHostOfMocks();
        const { unmount } = panelOf(kind, held, doors);

        await settle();
        expect(host.builtStores.length).toBeGreaterThan(built);
        expect(sectionIds()).toEqual(OF_PANEL[kind]);
        expect(words()).toEqual(ofPage);
        fireEvent.click(buttonIn(kind === "IPAddress" ? `${ADDRESS}-place-claim` : `${CLAIM}-address-object`));
        expect((kind === "IPAddress" ? doors.openIPAddressClaim : doors.openIPAddress).mock.calls).toEqual([
          [NAMESPACE, "fulfilled"],
        ]);
        unmount();
        withdraw();
      }
    },
  );
});

describe("the clock of a view (SPEC-0004, P19)", () => {
  it("renders a claim that waits again by itself at the time at which its wait passes the threshold of the model, and runs no clock for one that is gone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    // It waits seven seconds less than the ten minutes of the threshold, which end on no tick of the view.
    const recent = heldOf((named) => {
      named("IPAddressClaim", "no-cluster").metadata.creationTimestamp = new Date(CAPTURE - 593_000).toISOString();
    });
    const source = sourceOf(recent);
    const index = vi.fn(source.index);
    const { rerender } = shown("IPAddressClaim", "no-cluster", { ...source, index });
    const status = () => screen.getByTestId("capi-details-section-status").innerHTML;
    const before = status();

    act(() => vi.advanceTimersByTime(6_999));
    expect(status()).toBe(before);
    index.mockClear();
    act(() => vi.advanceTimersByTime(1));
    expect(index).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(status()).not.toBe(before);

    rerender(
      viewOf("IPAddressClaim", "no-cluster", sourceOf(recent.filter(({ metadata }) => metadata.name !== "no-cluster"))),
    );
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the error boundaries of the sections (P7)", () => {
  // Makes the row of a test id throw as it renders, until the function that it gives is called or the case ends.
  function breakRow(testId: string): () => void {
    const item = Renderer.Component.DrawerItem;
    const draw = item.getMockImplementation();
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const restore = () => {
      if (draw !== undefined) item.mockImplementation(draw);
    };

    onTestFinished(() => {
      restore();
      written.mockRestore();
    });
    item.mockImplementation((props) => {
      if ((props as Writable)["data-testid"] === testId) throw new Error("the row failed");
      return draw?.(props) ?? null;
    });
    return restore;
  }

  // The set with the version of an object of it raised.
  const raised = (kind?: string, name = "") =>
    sourceOf(
      heldOf((named, objects) => {
        for (const object of objects) Object.assign(object.metadata, { uid: `${object.kind}/${object.metadata.name}` });
        for (const object of objects) object.metadata.resourceVersion = "1";
        if (kind !== undefined) named(kind, name).metadata.resourceVersion = "2";
      }),
    );

  it.each([
    ["IPAddressClaim", `${CLAIM}-place-cluster`, `${CLAIM}-section-place`],
    ["IPAddressClaim", `${CLAIM}-pool`, `${CLAIM}-section-pool`],
    ["IPAddressClaim", `${CLAIM}-address-value`, `${CLAIM}-section-address`],
    ["IPAddress", `${ADDRESS}-place-claim`, `${ADDRESS}-section-place`],
    ["IPAddress", `${ADDRESS}-address-value`, `${ADDRESS}-section-address`],
  ] as const)("of an %s: one whose row %s throws leaves the others", (kind, row, section) => {
    breakRow(row);

    const first = shown(kind, "fulfilled");
    const left = sectionIds();

    expect(left).not.toContain(section);
    expect(left).toContain("capi-details-section-metadata");
    expect(left).toContain("capi-details-section-events");
    expect(left.length).toBeGreaterThan(2);
    first.unmount();
  });

  it.each([
    ["IPAddressClaim", "fulfilled", "the claim", "IPAddressClaim", "fulfilled"],
    ["IPAddressClaim", "fulfilled", "its address", "IPAddress", "fulfilled"],
    ["IPAddressClaim", "fulfilled", "its pool", "AddressPool", "ready"],
    // One whose claim is not there: that of a claim shows the version of its address too.
    ["IPAddress", "orphan", "the address", "IPAddress", "orphan"],
    ["IPAddress", "fulfilled", "its claim", "IPAddressClaim", "fulfilled"],
    ["IPAddress", "fulfilled", "its pool", "AddressPool", "ready"],
  ] as const)(
    "of the %s %s: a section that threw stays so while nothing that it shows changes, and is drawn again with another version of %s",
    (kind, shownName, _what, changed, name) => {
      const [row, section] =
        kind === "IPAddress"
          ? [`${ADDRESS}-place-claim`, `${ADDRESS}-section-place`]
          : [`${CLAIM}-pool`, `${CLAIM}-section-pool`];
      const restore = breakRow(row);
      const { rerender } = shown(kind, shownName, raised());

      expect(sectionIds()).not.toContain(section);
      restore();
      rerender(viewOf(kind, shownName, raised()));
      expect(sectionIds()).not.toContain(section);
      rerender(viewOf(kind, shownName, raised(changed, name)));
      expect(sectionIds()).toContain(section);
    },
  );

  it("draws whole the object that opens after one whose section threw, whatever the versions of the two", () => {
    // Two claims with no address, of one pool, that no version tells apart.
    const source = sourceOf(
      heldOf((named) => {
        for (const name of ["waiting", "no-cluster"]) {
          Object.assign(named("IPAddressClaim", name).metadata, { uid: "the-same", resourceVersion: "1" });
        }
      }),
    );
    const restore = breakRow(`${CLAIM}-pool`);
    const { rerender } = shown("IPAddressClaim", "waiting", source);

    expect(sectionIds()).not.toContain(`${CLAIM}-section-pool`);
    restore();
    rerender(viewOf("IPAddressClaim", "no-cluster", source));
    expect(sectionIds()).toContain(`${CLAIM}-section-pool`);
  });
});
