// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, serve } from "../../../test/host-stores";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects, sourceOf as readSourceOf, readsOf } from "../../../test/view-sources";
import { machineDrainRuleDetailsOf } from "../../common/views/drain-rule-details";
import { DRAIN_RULE_DETAIL_WORDS, DRAIN_RULE_WORDS } from "../../common/views/words";
import { publishPageSource } from "../reads/cluster-source";
import { MachineDrainRulePanel, SourcedMachineDrainRuleView } from "./machine-drain-rule-details";
import { MachineDrainRuleDetailsDrawer } from "./machine-drain-rule-details-drawer";
import { permissionSentence } from "./reference-sections";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { HostObject } from "../../../test/host-stores";
import type { SourceOptions } from "../../../test/view-sources";
import type { MachineDrainRule } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachineDrainRuleSource } from "./machine-drain-rule-details";

// The cases of SPEC-0013, "Tests", "Unit", for the details of a MachineDrainRule: the sections of P10 and their order
// from the rules of `health-check-states`, and from copies of them for the states that no set holds; each inside its
// error boundary; the sections equal between the page and the panel in the details of the host; the doors of P12; whose
// reads a view takes (P13); its states; and its events (SPEC-0017, P1, P7). What the sections hold is the case of
// `drain-rule-details.test.ts`.

// The function of the details, as the view imports it, which a case makes give what throws.
vi.mock("../../common/views/drain-rule-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/drain-rule-details")>();

  return { ...actual, machineDrainRuleDetailsOf: vi.fn(actual.machineDrainRuleDetailsOf) };
});

const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const WORDS = DRAIN_RULE_DETAIL_WORDS;
const ID = "capi-machine-drain-rule";
// The namespace of the set, and its Cluster.
const STATES = "freelens-capi-health-check-states";

type Writable = Record<string, any>;
type Change = (objects: Writable[], rule: Writable) => void;

interface View {
  readonly name: string;
  readonly held: readonly HostObject[];
  readonly source: MachineDrainRuleSource;
}

function named(objects: readonly Writable[], kind: string, name: string): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`No ${kind} ${name} in the set`);
  return found;
}

// A rule of the set with the change of the case, over the reads that the case gives. The rule has an identity and a
// version of its own, which it keeps from one reading of the set to the next.
function viewOf(name: string, change: Change = () => undefined, options: SourceOptions = {}): View {
  const objects = structuredClone(fixtureSet("health-check-states")) as unknown as Writable[];
  const rule = named(objects, "MachineDrainRule", name);

  Object.assign(rule.metadata, { uid: "the-rule", resourceVersion: "1" });
  change(objects, rule);

  const held = hostObjects(objects as unknown as KubeObject[]);
  const read = readSourceOf(held, options);

  return {
    name,
    held,
    source: {
      ...read,
      drainRules: () => read.objects().drainRules as ReturnType<MachineDrainRuleSource["drainRules"]>,
      providerObjects: () => new Map(),
    },
  };
}

function pageOf({ source, name }: View, viewHost: ViewHost = viewHostOfMocks()) {
  return <SourcedMachineDrainRuleView page={source} namespace={STATES} name={name} host={viewHost} metadata={true} />;
}

const page = (view: View, viewHost?: ViewHost) => render(pageOf(view, viewHost));

// Publishes the reads of a mounted page until the function that it gives is called, or until the case ends.
function published(source: Parameters<typeof publishPageSource>[0]): () => void {
  const withdraw = publishPageSource(source);

  onTestFinished(withdraw);
  return withdraw;
}

// The panel in the details of the host, given the object that the host holds.
function panelOf(view: View, viewHost: ViewHost = viewHostOfMocks()) {
  const object = named(view.held as unknown as Writable[], "MachineDrainRule", view.name);

  return render(<MachineDrainRulePanel object={object as unknown as MachineDrainRule} {...viewHost} />);
}

// The words of an element, without those of its tooltips and of what is closed, with the spinner of the host as one.
function wordsOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;

  for (const hidden of copy.querySelectorAll("[hidden]")) hidden.remove();
  for (const spinner of copy.querySelectorAll('[data-testid="capi-details-spinner"]')) {
    spinner.textContent = "(spinner)";
  }
  return copy.textContent ?? "";
}

const wordsById = (testId: string) => screen.queryAllByTestId(`${ID}-${testId}`).map(wordsOf);

const OWN = {
  rule: `${ID}-section-rule`,
  machines: `${ID}-section-machines`,
  pods: `${ID}-section-pods`,
  "order-among": `${ID}-section-order-among`,
} as const;
const EVENTS = "capi-details-section-events";
const SECTIONS = ["capi-details-section-metadata", ...Object.values(OWN), EVENTS];

function sectionIds(root: Element = document.body): (string | null)[] {
  return [...root.querySelectorAll("[data-testid*='-section-']")].map((section) => section.getAttribute("data-testid"));
}

// The words of each section of the rule, those of its tooltips among them, and what its controls open.
function ownSections(): [string, string | null, string[]][] {
  return Object.values(OWN).map((id) => {
    const section = screen.getByTestId(id);

    return [
      id,
      section.textContent,
      [...section.querySelectorAll<HTMLElement>("[data-capi-opens]")].map((door) => door.dataset.capiOpens ?? ""),
    ];
  });
}

const settle = async () => {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
};

// Keeps what React writes of an error that a boundary catches out of the console until the case ends.
function quietConsole() {
  const written = vi.spyOn(console, "error").mockImplementation(() => undefined);

  onTestFinished(() => written.mockRestore());
}

// A copy of a rule with a selector that Kubernetes refuses.
const notValid: Change = (_objects, rule) => {
  rule.spec.pods = [{ selector: { matchLabels: { "a b": "c" } } }];
};

// Every Machine of the set but one is gone, and there are as many of its copies as a case says, each of a Cluster of its
// own that is not in the namespace.
const machinesOf =
  (count: number): Change =>
  (objects) => {
    const machine = objects.find((object) => object.kind === "Machine") as Writable;
    const rest = objects.filter((object) => object.kind !== "Machine");
    const copies = Array.from({ length: count }, (_, at) => ({
      ...machine,
      metadata: { ...machine.metadata, name: `machine-${at}`, uid: `machine-${at}` },
      spec: { ...machine.spec, clusterName: `cluster-${String(at).padStart(2, "0")}` },
    }));

    objects.splice(0, objects.length, ...rest, ...copies);
  };

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the sections of the details of a MachineDrainRule (SPEC-0013, P10)", () => {
  it.each(["10-logging-first", "20-skip-monitoring", "30-wait-jobs", "40-drain-rest"])(
    "show every section of %s in its order, the metadata first and the events last, and no Status",
    (name) => {
      page(viewOf(name));
      expect(sectionIds()).toEqual(SECTIONS);
      expect(Common.logger.error).not.toHaveBeenCalled();
    },
  );

  it("show of 30-wait-jobs what it does, that one of its entries is enough, what it applies to and what comes before it", () => {
    page(viewOf("30-wait-jobs"));

    expect(wordsById("behavior-word")).toEqual(["WaitCompleted"]);
    expect(wordsById("behavior-note")).toEqual([WORDS.behaviors.WaitCompleted]);
    expect(wordsById("order-number")).toEqual(["0"]);
    expect(wordsById("order-note")).toEqual([WORDS.orderOfWait]);
    expect(wordsById("deleting")).toEqual([]);
    expect(wordsById("machines-enough")).toEqual([WORDS.enough]);
    expect(wordsById("machines-entry")).toEqual([
      "Machines all of Clusters stage=production",
      "Machines all of Clusters stage=staging",
    ]);
    expect(wordsById("open-machines")[0]).toMatch(/^\d+ Machines of 1 Cluster$/);
    expect(wordsById("cluster")).toEqual([STATES]);
    // One entry alone has no words over it.
    expect(wordsById("pods-enough")).toEqual([]);
    expect(wordsById("pods-entry")).toEqual(["Pods batch.kubernetes.io/job-name in Namespaces all"]);
    expect(wordsById("pods-not-read")).toEqual([WORDS.podsNotRead]);
    expect([wordsById("decided-before"), wordsById("first-by-name"), wordsById("not-drained")]).toEqual([
      [WORDS.decidedBefore],
      [WORDS.firstByName],
      [WORDS.notDrained],
    ]);
    expect(wordsById("tried-before-rule")).toEqual(["10-logging-first", "20-skip-monitoring"]);
  });

  it("show of a rule with no entry that it is of every Machine and of every Pod, and of the first that none comes before it", () => {
    page(viewOf("40-drain-rest"));
    expect([wordsById("every-machines"), wordsById("every-pods")]).toEqual([[WORDS.everyMachine], [WORDS.everyPod]]);
    expect([wordsById("machines-entry"), wordsById("pods-entry")]).toEqual([[], []]);
    cleanup();

    page(viewOf("10-logging-first"));
    expect(wordsById("tried-before")[0]).toContain(WORDS.triedFirst);
  });

  it("say that the rule is deleting beside its behavior", () => {
    page(
      viewOf("40-drain-rest", (_objects, rule) => {
        rule.metadata.deletionTimestamp = new Date(CAPTURE).toISOString();
      }),
    );
    expect(wordsById("deleting")[0]).toContain("Deleting");
  });

  it("name ten Clusters and count the others, one that was not found as text", () => {
    page(viewOf("40-drain-rest", machinesOf(11)));
    expect(wordsById("open-machines")).toEqual(["11 Machines of 11 Clusters"]);
    expect(wordsById("cluster")).toEqual(
      Array.from({ length: 10 }, (_, at) => `cluster-${String(at).padStart(2, "0")}`),
    );
    expect(wordsById("clusters-more")).toEqual(["and 1 more"]);
    expect(within(screen.getByTestId(`${ID}-clusters`)).queryByRole("button")).toBeNull();
    cleanup();

    page(viewOf("40-drain-rest", machinesOf(10)));
    expect(wordsById("cluster")).toHaveLength(10);
    expect(wordsById("clusters-more")).toEqual([]);
  });

  it("have no row Clusters for a rule that applies to no Machine, whose number is still a door, and say that no drain tries it", () => {
    page(viewOf("40-drain-rest", machinesOf(0)));
    expect(wordsById("open-machines")).toEqual(["0 Machines of 0 Clusters"]);
    expect(wordsById("clusters")).toEqual([]);
    expect(wordsById("tried-before")[0]).toContain(WORDS.triedByNone);
  });
});

describe("a rule with a selector that is not valid (SPEC-0013, P10, 6)", () => {
  it("has the notice before everything else, in the two places, and no other rule has it", () => {
    const view = viewOf("40-drain-rest", notValid);
    const { container } = page(view);

    expect(container.firstElementChild?.firstElementChild).toBe(screen.getByTestId(`${ID}-not-valid`));
    expect(screen.getByTestId(`${ID}-not-valid`).textContent).toContain(WORDS.notValid);
    expect(sectionIds()).toEqual(SECTIONS);
    cleanup();

    published(view.source);

    const panel = panelOf(view).container;

    expect(panel.firstElementChild?.firstElementChild).toBe(screen.getByTestId(`${ID}-not-valid`));
    cleanup();

    page(viewOf("40-drain-rest"));
    expect(screen.queryByTestId(`${ID}-not-valid`)).toBeNull();
  });

  it("gives the words of the selector in the place of what rests on it, and no door", () => {
    page(viewOf("40-drain-rest", notValid));
    expect(wordsById("applies-to")[0]).toBe(`${WORDS.appliesTo}${DRAIN_RULE_WORDS.selectorNotValid}`);
    expect(wordsById("tried-before")[0]).toBe(`${WORDS.triedBefore}${DRAIN_RULE_WORDS.selectorNotValid}`);
    expect(ownSections().flatMap(([, , doors]) => doors)).toEqual([]);
  });
});

describe("the two places and the doors of the details (SPEC-0013, P10, P12)", () => {
  it("are the same sections, with the same doors, in the panel of the host, without the metadata and the events", async () => {
    const view = viewOf("30-wait-jobs");

    page(view);

    const inPage = ownSections();

    cleanup();
    published(view.source);

    const built = host.builtStores.length;

    panelOf(view);
    await settle();
    expect(ownSections()).toEqual(inPage);
    expect(sectionIds()).toEqual(Object.values(OWN));
    expect(host.builtStores).toHaveLength(built);
  });

  it("open the Machines of the rule, a Cluster and another rule, each by what it says that it opens", () => {
    const viewHost = viewHostOfMocks();

    page(viewOf("20-skip-monitoring"), viewHost);

    const doors = [...document.querySelectorAll<HTMLElement>("[data-capi-opens]")];

    expect(doors.map((door) => door.dataset.capiOpens)).toEqual([
      `drain-rule:${STATES}/20-skip-monitoring`,
      `cluster:${STATES}/${STATES}`,
      `machine-drain-rule:${STATES}/10-logging-first`,
    ]);
    for (const door of doors) fireEvent.click(door);
    expect(viewHost.openDrainRuleMachines.mock.calls).toEqual([[STATES, "20-skip-monitoring"]]);
    expect(viewHost.openCluster.mock.calls).toEqual([[STATES, STATES]]);
    expect(viewHost.openMachineDrainRule.mock.calls).toEqual([[STATES, "10-logging-first"]]);
    expect(screen.getByTestId(`${ID}-open-machines`).getAttribute("aria-label")).toMatch(
      /^Open the \d+ Machines of 1 Cluster of MachineDrainRule 20-skip-monitoring$/,
    );
  });
});

describe("an error in the view of one MachineDrainRule", () => {
  // Makes the row of a name throw as it renders, until the function that it gives is called or the case ends.
  function breakRow(broken: string, message: string): () => void {
    const item = Renderer.Component.DrawerItem;
    const draw = item.getMockImplementation();
    const restore = () => {
      if (draw !== undefined) item.mockImplementation(draw);
    };

    quietConsole();
    onTestFinished(restore);
    item.mockImplementation((props) => {
      if (props.name === broken) throw new Error(message);
      return draw?.(props) ?? null;
    });
    return restore;
  }

  it.each<[string, keyof typeof OWN, string, Change]>([
    ["the rule", "rule", "Behavior", (_objects, rule) => void (rule.metadata.resourceVersion = "2")],
    ["the number of its Machines", "machines", WORDS.appliesTo, machinesOf(3)],
    [
      "the name of a rule before it",
      "order-among",
      WORDS.triedBefore,
      (objects) => void (named(objects, "MachineDrainRule", "10-logging-first").metadata.name = "11-logging"),
    ],
  ])("draws again once %s changes the section %s, alone in its error", (_what, id, broken, change) => {
    const restore = breakRow(broken, `the ${id} broke`);
    const errors = () => screen.queryAllByText(`Error: the ${id} broke`);
    const { rerender } = page(viewOf("30-wait-jobs"));

    expect(errors()).toHaveLength(1);
    expect(sectionIds()).toEqual(SECTIONS.filter((section) => section !== OWN[id]));
    restore();
    rerender(pageOf(viewOf("30-wait-jobs")));
    expect(errors()).toHaveLength(1);
    rerender(pageOf(viewOf("30-wait-jobs", change)));
    expect(errors()).toEqual([]);
    expect(sectionIds()).toEqual(SECTIONS);
  });

  it("stands in the place of the Pods alone too, and nothing of the error of one rule is kept for the next that the same drawer opens", async () => {
    const detailsOf = vi.mocked(machineDrainRuleDetailsOf);
    const real = detailsOf.getMockImplementation() as typeof machineDrainRuleDetailsOf;

    quietConsole();
    onTestFinished(() => {
      detailsOf.mockImplementation(real);
    });
    detailsOf.mockImplementation((index, row) => {
      const details = real(index, row);

      // A line that React cannot draw.
      return row.rule.metadata.name === "10-logging-first"
        ? { ...details, pods: { lines: [{} as unknown as string] } }
        : details;
    });

    const { source } = viewOf("10-logging-first");
    const drawer = (name: string) => (
      <MachineDrainRuleDetailsDrawer
        address={{ state: "cluster", namespace: STATES, name }}
        page={source}
        host={viewHostOfMocks()}
        close={vi.fn()}
        focusName={vi.fn()}
      />
    );
    const { rerender } = render(drawer("10-logging-first"));

    await settle();
    expect(document.querySelectorAll(".ErrorBoundary")).toHaveLength(1);
    expect(sectionIds()).toEqual(SECTIONS.filter((section) => section !== OWN.pods));
    rerender(drawer("20-skip-monitoring"));
    await settle();
    expect(document.querySelector(".ErrorBoundary")).toBeNull();
    expect(sectionIds()).toEqual(SECTIONS);
    expect(screen.getByTestId(`${ID}-details`).textContent).toContain("MachineDrainRule: 20-skip-monitoring");
  });
});

describe("whose reads a view of one MachineDrainRule takes (SPEC-0013, P13)", () => {
  // Whether the view shows the object at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = published(source);
    const { unmount } = panelOf(viewOf("30-wait-jobs"));

    await settle();

    const taken = screen.queryByTestId(OWN.rule) !== null;

    expect(screen.queryByTestId("capi-details-loading") === null).toBe(taken);
    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the MachineDrainRules that reads its namespace, never those of another page or of another namespace", async () => {
    const { source, held } = viewOf("30-wait-jobs");
    const { drainRules: _rules, ...ofOthers } = source;

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(takesReadsOf({ ...source, reads: readsOf(held, { filter: ["default"], loaded: [] }) })).resolves.toBe(
      false,
    );
    await expect(takesReadsOf(ofOthers as never)).resolves.toBe(false);
  });

  it("are stores of its own with no page mounted, of the rules, the Clusters and the Machines, and of no other kind", async () => {
    const view = viewOf("30-wait-jobs");
    const built = host.builtStores.length;

    serve(undefined, DEFINITIONS);
    for (const api of Object.values(APIS)) {
      host.registerApi(api);
      host.cluster.set(api.apiBase, { items: view.held.filter((object) => object.kind === api.kind), failures: [] });
    }
    panelOf(view);
    await settle();

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map((store) => store.api.kind);

    expect(wordsById("tried-before-rule")).toEqual(["10-logging-first", "20-skip-monitoring"]);
    expect(wordsById("open-machines")[0]).toMatch(/^\d+ Machines of 1 Cluster$/);
    // The Deployments and the CoreProviders are the read of the providers of the frame (SPEC-0006, P20).
    expect([...new Set(kinds)].filter((kind) => !["Deployment", "CoreProvider"].includes(kind)).sort()).toEqual([
      "Cluster",
      "Machine",
      "MachineDrainRule",
    ]);
  });
});

describe("the states of a view of one MachineDrainRule (SPEC-0013, The states that are not the happy one)", () => {
  // The same reads with no rule left in the namespace.
  const withoutIt = (view: View): View => ({
    ...view,
    source: { ...view.source, drainRules: () => ({ ...view.source.drainRules(), items: [] }) },
  });

  it("keeps what it showed of a rule that is not there any more, with a line that says so, and nothing of it for another address", () => {
    const view = viewOf("30-wait-jobs");
    const { rerender } = page(view);
    const shown = ownSections();

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(pageOf(withoutIt(view)));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineDrainRule is not there any more: what it showed is kept until the details close.",
    );
    expect(ownSections()).toEqual(shown);
    expect(screen.getByTestId(EVENTS)).toBeDefined();

    rerender(pageOf({ ...withoutIt(view), name: "no-such" }));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineDrainRule ${STATES}/no-such is in the namespace ${STATES}, which was read.`,
    );
    expect(screen.queryByTestId(OWN.rule)).toBeNull();
  });

  it("says a namespace whose rules the user may not read, with the permission", () => {
    page(withoutIt(viewOf("30-wait-jobs", undefined, { failures: { drainRules: [FORBIDDEN] } })));
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The namespace ${STATES} cannot be read: you may not list its MachineDrainRules.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on machinedrainrules of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  it("shows the spinner in the two rows that rest on the Machines while they load, and what the rule says at once", () => {
    page(viewOf("30-wait-jobs", undefined, { pending: ["machines"] }));
    expect(wordsById("applies-to")).toEqual([`${WORDS.appliesTo}(spinner)`]);
    expect(wordsById("tried-before")).toEqual([`${WORDS.triedBefore}(spinner)`]);
    expect(wordsById("clusters")).toEqual([]);
    expect(wordsById("machines-entry")).toHaveLength(2);
  });

  it.each([
    ["machines", "Machines"],
    ["clusters", "Clusters"],
  ] as const)(
    "says of the %s that the user may not read that they are not read, with the answer and the permission once in the row, and in the tooltip of the other",
    (kind, noun) => {
      page(viewOf("30-wait-jobs", undefined, { failures: { [kind]: [FORBIDDEN] } }));

      const permission = `get, list and watch on ${kind} of cluster.x-k8s.io`;
      const applies = screen.getByTestId(`${ID}-applies-to`);

      expect(wordsById("unread")).toEqual([`Not read. The ${noun} of this namespace could not be read.`]);
      expect(applies.textContent).toContain(FORBIDDEN.message);
      expect(applies.textContent).toContain(permission);
      expect(wordsById("tried-before")).toEqual([`${WORDS.triedBefore}Not read.`]);
      expect(screen.getByTestId(`${ID}-tried-before`).textContent).toContain(permissionSentence(permission));
      expect(wordsById("open-machines")).toEqual([]);
    },
  );
});

describe("the events of a MachineDrainRule (SPEC-0017, P1, P7)", () => {
  const written = (view: View) =>
    host.cluster.set("/api/v1/events", {
      items: [
        {
          apiVersion: "v1",
          kind: "Event",
          metadata: { name: "refused", namespace: STATES, uid: "uid-of-refused" },
          involvedObject: { kind: "MachineDrainRule", name: view.name, uid: "the-rule" },
          type: "Warning",
          reason: "Refused",
          message: "refused",
        },
      ],
      failures: [],
    });

  it("are the last section of the details of the extension", async () => {
    const view = viewOf("30-wait-jobs");

    written(view);

    const { container } = page(view);

    await settle();
    expect(container.firstElementChild?.lastElementChild).toBe(screen.getByTestId(EVENTS));
    expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual(["refused"]);
  });

  it("are not in the panel in the details of the host, neither the section nor the line", async () => {
    const view = viewOf("30-wait-jobs");

    published(view.source);
    written(view);
    panelOf(view);
    await settle();
    expect(screen.getByTestId(OWN.pods)).toBeDefined();
    expect(screen.queryByTestId(EVENTS)).toBeNull();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
  });
});
