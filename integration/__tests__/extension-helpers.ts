/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The code the integration test sessions share. The sessions attach to
// Freelens started with `pnpm dev` from a freelensapp/freelens checkout, over
// the Chrome DevTools Protocol port that script opens, and drive its renderer
// with Playwright. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a test file.

import { execFile, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import {
  definitionOf,
  hostViewAt,
  keysRepeatedBy,
  PRINTER_FIELDS,
  printerFieldsOf,
  repeatedKeyOf,
} from "./definition-fields";
import { API_KUBE_PREFIX, ExpectedAnswers, isExpectedNetworkChange, isRefusedModuleLoad } from "./expected-refusals";
import { cardProvenance, cardVersion } from "./extension-cards";
import { CLUSTER_SIDEBAR, entryBeforeOpening, extensionName, extensionPageAddress } from "./extension-pages";
import { attemptWithin, SharedMemoryWatch, untilHostAnswers } from "./frame-recovery";
import { errorsOf, ReportedOnce } from "./reported-errors";
import { isQuiet, requestLines, requestsBetween, waitingWatches } from "./request-checks";

import type { Browser, CDPSession, ConsoleMessage, Frame, Locator, Page, Request } from "playwright";

import type { HostView, PrinterFields } from "./definition-fields";
import type {
  ExpectedNetworkChange,
  ExpectedNotFound,
  ExpectedRefusal,
  ExpectedThrottling,
  ExpectedWriteAnswer,
  FailedResponse,
} from "./expected-refusals";

// The name of the extension and the address of a page of an extension, which the sessions import from here too.
export { extensionName, extensionPageAddress };

// The root of this checkout, installed in place and read for the manifests.
const extensionDir = path.resolve(import.meta.dirname, "..", "..");

// The CDP endpoint of Freelens dev: `pnpm dev` of Freelens starts Electron
// with `--remoteDebuggingPort 9223`.
const cdpUrl = process.env.FREELENS_CDP_URL || "http://127.0.0.1:9223";

// The log of the main process, which CDP does not carry: the output of
// `pnpm dev` of Freelens, or its `lens.log`. Without it only the renderer's
// errors are checked.
const mainLogFile = process.env.FREELENS_MAIN_LOG;

// The kind cluster the sessions run against.
export const kindClusterName = process.env.TEST_KIND_CLUSTER_NAME || "kind";

const viewTimeout = { timeout: 60 * 1000 };

// Connecting a cluster starts its proxy and loads its frame.
const clusterTimeout = { timeout: 120 * 1000 };

const ansiEscapePattern = /\u001b\[[0-9;]*m/g;

// The Kubernetes proxy of Freelens logs a request that the renderer aborts as
// an error. Freelens dev renders in React.StrictMode, which mounts every view
// twice and aborts the requests of the first mount, so the line comes and goes
// with the timing of a run. It names no request, and says nothing about the
// extension.
const abortedProxyRequestPattern = /proxy_server\.go:\d+\] Error while proxying request: context canceled$/;

// Freelens dev serves the renderer's modules from the Vite dev server through
// a route of its main process, which logs a request that fails as a warning:
// its keep-alive agent at times reuses a socket that the dev server is closing,
// and the request fails with ECONNRESET. The route answers it with a 502, which
// Chromium logs as "Failed to load resource"; such an error is left out when
// the main log has the failed request for its URL. When the module belongs to
// Monaco's editor worker, which a YAML view starts, the worker does not load,
// and Monaco rethrows its `error` event, an `Event` without a stack. Such a
// page error is left out when the main log has a failed request. When the
// module belongs to the cluster frame, the frame does not render, and
// `openKindCluster` loads it again. None of it says anything about the
// extension.
const devFileRouteFailurePattern = /\[DEV-FILE-ROUTE\]: request for (\S+) failed: /;

const badGatewayPattern = /^Failed to load resource: the server responded with a status of 502\b/;

/** The path of a URL, without its query, as the dev file route logs it. */
const urlPath = (url: string) => (URL.canParse(url) ? new URL(url).pathname : url.replace(/[?#].*$/, ""));

// Chromium logs every response that is not a success as "Failed to load resource", with its status and with the
// address of the request as the location of the message.
const failedResourcePattern = /^Failed to load resource: the server responded with a status of (\d{3})\b/;

/** An address in one form, so that the location of a message and the address of its request compare. */
const sameAddress = (url: string) => (URL.canParse(url) ? new URL(url).href : url);

/**
 * A connection to Freelens dev, with the errors that either process logs.
 */
// A failure of the environment, which the helpers and the walks raise where the environment and not a view failed, by
// where it is raised and never by its text (SPEC-0007, P16): the application, its cluster or its theme that are not the
// ones of the run, or a width of a column that the walk could not give back. Its `name` is that of its class, so that
// the reporter of the pass, which gets an error of a worker as a plain object, classes it by its name (F14).
export class EnvironmentFailure extends Error {
  name = "EnvironmentFailure";

  // The error that it wraps keeps its stack as the cause, which Vitest prints after it.
  constructor(message: string, options?: { readonly cause?: unknown }) {
    super(message, options);
    if (options?.cause instanceof Error && options.cause.stack !== undefined) {
      this.stack = `${this.stack ?? message}\nCaused by: ${options.cause.stack}`;
    }
  }
}

/**
 * Runs a step that the environment gives a session, such as the application that it connects to, the package that it
 * installs or the cluster that it opens, and raises an error of the step as a failure of the environment (SPEC-0007,
 * P16), with the message that it had and the error as its cause. An error that already is one is kept as it is.
 */
export async function environmentStep<T>(step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (error) {
    if (error instanceof EnvironmentFailure) throw error;
    throw new EnvironmentFailure(error instanceof Error ? error.message : String(error), { cause: error });
  }
}

export interface AppSession {
  browser: Browser;
  /** The root frame's page, where the catalog, the extensions and the preferences render. */
  window: Page;
  /** The errors logged so far, once the messages that arrived are described and decided. */
  errors(): Promise<string[]>;
  /**
   * The errors logged so far that no call of `newErrors` before this one gave, once the messages that arrived are
   * described and decided (`ReportedOnce` of `reported-errors.ts`): the check at the end of a case of a session whose
   * cases share one application, so that an error fails one check and not every check after it. An error of a case that
   * failed before its check goes to the next check, which a hook after each case can be. It also works once the session
   * stopped collecting, for the errors logged after the check of the last case that reached one.
   */
  newErrors(): Promise<string[]>;
  /** The paths of the requests that the dev file route failed so far, in order, one entry per failure. */
  devFileRouteFailures(): string[];
  /**
   * How many requests of a module of the dev server Chromium refused so far for lack of resources (`isRefusedModuleLoad`),
   * which the errors hold until they are left out.
   */
  refusedModuleLoads(): number;
  /**
   * Leaves out of the errors the requests of modules that Chromium refused, the first ones up to a count: those of a load
   * of the frame of a cluster that did not start, which a helper made again, and which then rendered.
   */
  leaveOutRefusedModuleLoads(count: number): void;
  /**
   * Leaves out of the errors the refusals that a step of a session expects, from now until the returned function is
   * called (`expected-refusals.ts`); each refusal left out is kept, which `refusalsLeftOut` gives.
   */
  expectRefusals(refusals: readonly ExpectedRefusal[]): () => void;
  /**
   * Leaves out of the errors the throttling of the requests of another extension that a session expects, from now
   * until the returned function is called (`expected-refusals.ts`).
   */
  expectThrottling(throttling: readonly ExpectedThrottling[]): () => void;
  /** The refusals and the throttling left out so far, each as its status and its address. */
  refusalsLeftOut(): string[];
  /**
   * Leaves out of the errors the 404 of the get of an object that is not there, which a step of a session opens by its
   * address, from now until the returned function is called (`isExpectedNotFound` of `expected-refusals.ts`); each one
   * left out is kept, apart from the refusals, which `notFoundLeftOut` gives.
   */
  expectNotFound(expected: readonly ExpectedNotFound[]): () => void;
  /**
   * Leaves out of the errors the 404 of the metrics of the host from the frame of a cluster that has no metrics server, by
   * its host, from now until the returned function is called (`isExpectedNoMetrics` of `expected-refusals.ts`): the details
   * of a Deployment ask for those of its pods. Each one left out is kept with the 404s below.
   */
  expectNoMetrics(frameHost: string): () => void;
  /** The 404s left out so far, each as its status and its address. */
  notFoundLeftOut(): string[];
  /**
   * Leaves out of the errors the answer to a write that is no success, which one step of a session expects, from now
   * until the returned function is called at the end of that step (`isExpectedWriteAnswer` of `expected-refusals.ts`);
   * each one left out is kept, apart from the refusals of the reads, which `writeAnswersLeftOut` gives.
   */
  expectWriteAnswers(expected: readonly ExpectedWriteAnswer[]): () => void;
  /** The answers to a write left out so far, each as its status and its address. */
  writeAnswersLeftOut(): string[];
  /**
   * Leaves out of the errors the watches of the frame of a cluster that Chromium aborts as the network of the machine
   * changes, `net::ERR_NETWORK_CHANGED`, which the client of the host connects again, logged from now until the returned
   * function is called (`isExpectedNetworkChange` of `expected-refusals.ts`): a session calls it at the write that
   * changes the network, and the function once it has read what that write leads to. Each watch left out is kept, which
   * `networkChangesLeftOut` gives.
   */
  expectNetworkChange(frameHost: string): () => void;
  /** The watches left out so far for a change of the network, each as its address. */
  networkChangesLeftOut(): string[];
  /** Stops collecting errors; returns every error logged until then. */
  stopCollecting(): Promise<string[]>;
  /** Stops collecting errors, unless stopped already, and closes the connection; returns every error collected. */
  close(): Promise<string[]>;
}

/**
 * Whether Freelens dev answers on its CDP endpoint, the kind cluster is
 * reachable, and, for a session that opens the fixtures of a state, their
 * namespace is there. Outside CI a session skips with a warning otherwise; in
 * CI the run fails, so that a mistake in the workflow does not turn into a
 * silent skip.
 */
export async function appReady({ cluster, namespace }: { cluster: boolean; namespace?: string }): Promise<boolean> {
  let reason: string | undefined;

  try {
    const response = await fetch(new URL("/json/version", cdpUrl), { signal: AbortSignal.timeout(5000) });

    if (!response.ok) {
      reason = `${cdpUrl} answered ${response.status}`;
    }
  } catch (error) {
    reason = `Freelens dev does not answer on ${cdpUrl}: ${error instanceof Error ? error.message : error}`;
  }

  if (!reason && cluster) {
    if (spawnSync("kubectl", ["--context", `kind-${kindClusterName}`, "get", "--raw", "/readyz"]).status !== 0) {
      reason = `the kind cluster ${kindClusterName} is not reachable`;
    } else if (
      namespace &&
      spawnSync("kubectl", ["--context", `kind-${kindClusterName}`, "get", "namespace", namespace]).status !== 0
    ) {
      reason = `the kind cluster ${kindClusterName} has no namespace ${namespace}: apply its fixtures first`;
    }
  }

  if (!reason) {
    return true;
  }

  if (process.env.CI) {
    throw new Error(`Cannot run the integration tests: ${reason}`);
  }

  console.warn(`Skipping the integration tests: ${reason}`);

  return false;
}

/**
 * Describes the arguments of a console message, read in the page: an `Error`
 * by its stack, an `ErrorEvent` by its message, location and error, another
 * `Event` by its type and target, anything else as JSON.
 */
async function describeConsoleArgs(msg: ConsoleMessage): Promise<string> {
  const descriptions = await Promise.all(
    msg.args().map((arg) =>
      arg
        .evaluate((value) => {
          if (value instanceof Error) {
            return value.stack ?? `${value.name}: ${value.message}`;
          }

          if (value instanceof ErrorEvent) {
            const stack = value.error instanceof Error ? ` ${value.error.stack}` : "";

            return `${value.type} event: ${value.message} (${value.filename}:${value.lineno}:${value.colno})${stack}`;
          }

          if (value instanceof Event) {
            return `${value.type} event of ${value.target?.constructor.name ?? "no target"}`;
          }

          try {
            return JSON.stringify(value) ?? String(value);
          } catch {
            return String(value);
          }
        })
        .catch((error) => `<argument not readable: ${error instanceof Error ? error.message : error}>`),
    ),
  );

  // A message of the browser itself, such as a resource or a worker that
  // failed to load, has no arguments; its time ties it to the main log.
  return descriptions.length
    ? descriptions.join(" ")
    : `<empty message without arguments, at ${new Date(msg.timestamp()).toISOString()}>`;
}

/**
 * Collects the errors of the renderer's console, of every frame, and the
 * lines of the main log written after the session started.
 */
function collectErrors(window: Page) {
  // An entry is undefined once a repeated key is found to be the host's.
  const errorLogs: (string | undefined)[] = [];
  // The descriptions of messages and the decisions on repeated keys that are
  // not done yet; none of them rejects.
  const pending: Promise<void>[] = [];
  // The thrown `Event`s, kept apart until the main log tells whether the dev
  // file route failed a request.
  const workerLoadErrors: string[] = [];
  // The 502s, kept apart until the main log tells whether the dev file route
  // failed the request for their URL.
  const badGatewayErrors: { path: string; text: string }[] = [];
  // The paths of the requests that the dev file route failed.
  const devFileRouteFailures: string[] = [];
  // The requests of modules of the dev server that Chromium refused for lack of resources, kept apart, and how many of
  // the first ones are left out, those of a load of a frame that a helper made again and that then rendered.
  const refusedModuleLoads: string[] = [];
  let refusedModuleLoadsLeftOut = 0;
  // The refusals, the throttling and the 404 of an object that is not there that a step of the session expects, while it
  // runs, and those left out.
  const expectedAnswers = new ExpectedAnswers();
  // The changes of the network that a step of the session expects, each from the instant of its call to that of its
  // end, which it keeps once it has ended: a message is decided by the instant at which Chromium logged it, on the clock
  // of the machine, which runs the session too, and not by when it arrives. And the watches left out for them.
  const expectedNetworkChanges: ExpectedNetworkChange[] = [];
  const networkChangesLeftOut: string[] = [];
  // The methods of the requests that the renderer sent to each address of the API of a cluster: Playwright reports a
  // request before the answer to it, and so before the message of a refusal.
  const methodsByAddress = new Map<string, string[]>();
  let mainLogOffset = mainLogFile && fs.existsSync(mainLogFile) ? fs.statSync(mainLogFile).size : 0;

  const onRequest = (request: Request) => {
    const address = sameAddress(request.url());

    if (URL.canParse(address) && new URL(address).pathname.startsWith(`${API_KUBE_PREFIX}/`)) {
      methodsByAddress.set(address, [...(methodsByAddress.get(address) ?? []), request.method()]);
    }
  };

  // A response that is not a success, as the functions of `expected-refusals.ts` take it: its status and its address, the
  // methods of the requests sent there, and the page that the frame that sent it shows, as Playwright last saw its
  // address, the frame found by the host of the address.
  const failedResponseOf = (status: string, url: string): FailedResponse => {
    const address = sameAddress(url);
    const host = URL.canParse(address) ? new URL(address).host : undefined;
    const frame = window.frames().find((item) => URL.canParse(item.url()) && new URL(item.url()).host === host);

    return {
      status,
      url: address,
      methods: methodsByAddress.get(address) ?? [],
      page: frame === undefined ? undefined : new URL(frame.url()).pathname,
    };
  };

  // Chromium logs every response that is not a success as "Failed to load
  // resource", whose text has no URL, so the location of the message is added.
  // The text of a message is the preview of its arguments: the class name of
  // an object, such as `ErrorEvent`, or nothing at all. Such a message is
  // described from its arguments, read from the page after the event, and
  // `settle()` waits for that. A message of a worker names the worker.
  const onConsole = (msg: ConsoleMessage) => {
    if (msg.type() === "error") {
      const { url, lineNumber, columnNumber } = msg.location();
      const worker = msg.worker();
      const location = `${url ? ` (${url}:${lineNumber}:${columnNumber})` : ""}${worker ? ` (worker ${worker.url()})` : ""}`;
      const text = msg.text().replaceAll(ansiEscapePattern, "");

      if (url && badGatewayPattern.test(text)) {
        badGatewayErrors.push({ path: urlPath(url), text: `[renderer] ${text}${location}` });

        return;
      }

      if (url && isRefusedModuleLoad(text, url)) {
        refusedModuleLoads.push(`[renderer] ${text}${location}`);

        return;
      }

      const failedResource = failedResourcePattern.exec(text);

      if (url && failedResource && expectedAnswers.leavesOut(failedResponseOf(failedResource[1], url), url)) {
        return;
      }

      // A watch of the frame of a cluster that a change of the network aborted while a step expects one.
      if (
        url &&
        isExpectedNetworkChange(expectedNetworkChanges, {
          text,
          url: sameAddress(url),
          methods: methodsByAddress.get(sameAddress(url)) ?? [],
          at: msg.timestamp(),
        })
      ) {
        networkChangesLeftOut.push(url);

        return;
      }

      const entry = `[renderer] ${text}${location}`;
      const repeatedKey = repeatedKeyOf(text);

      if (repeatedKey) {
        decideRepeatedKey(entry, repeatedKey, hostViewShown(window, url));

        return;
      }

      const index = errorLogs.push(entry) - 1;

      if (!text.trim() || /^[A-Z]\w*$/.test(text)) {
        pending.push(
          describeConsoleArgs(msg).then((description) => {
            errorLogs[index] = `[renderer] ${description}${location}`;
          }),
        );
      }
    }
  };

  // The list of the host for a custom resource keys its columns by the names of
  // the printer columns of the CRD, and its details of one object their rows,
  // and a CRD may give two columns one name: at v1beta2, MachineDeployment and
  // KubeadmControlPlane of Cluster API name both their condition `Available`
  // and their count of available replicas `Available`. React logs the repeated
  // key as an error in Freelens dev, at every render of the list or of the
  // details. Each such error is decided as it arrives, in the handler of the
  // message, on the address of the frame that logged it as Playwright last saw
  // it, which follows the navigations of the frame in order with its messages:
  // it is left out only when that frame shows the details of the host for an
  // object of an API group, `kube-details`, or, with none open, the list of the
  // host for a custom resource, `/crd/<group>/<plural>`, and its key
  // (`repeatedKeyOf`) is one that this view repeats, as the host makes it from
  // the CRD (`keysRepeatedBy`). The CRD of a list is read before the session
  // opens it; for a list that the session finds open, such as one that Freelens
  // restores, and for the details, it is read when their first message arrives,
  // and that decision waits for it. Any other repeated key counts, those of the
  // extension's own views included, and so does one that another page logs, or
  // one whose CRD could not be read.
  const decideRepeatedKey = (entry: string, key: string, view: HostView | undefined) => {
    const known = view && knownDefinitions.get(definitionOf(view));

    if (!view || known) {
      if (!known || !keysRepeatedBy(known, view).includes(key)) {
        errorLogs.push(entry);
      }

      return;
    }

    const index = errorLogs.push(entry) - 1;

    pending.push(
      readDefinition(view).then(
        (read) => {
          if (keysRepeatedBy(read, view).includes(key)) {
            errorLogs[index] = undefined;
          }
        },
        (error) => {
          errorLogs[index] =
            `${entry} (not decided: the definition that repeats it could not be read: ${error instanceof Error ? error.message : error})`;
        },
      ),
    );
  };

  // Playwright gives an uncaught value that is not an `Error`, such as an
  // `Event`, an empty stack and its description as the message, so such an
  // error is described by its name and message, and its time ties it to the
  // main log.
  const onPageError = (error: Error) => {
    if (error.stack) {
      errorLogs.push(`[renderer] ${error.stack}`);

      return;
    }

    const description = [error.name, error.message].filter(Boolean).join(": ") || "<empty>";
    const text = `[renderer] uncaught ${description} without a stack, at ${new Date().toISOString()}`;

    if (error.message === "Event" && !error.name) {
      workerLoadErrors.push(text);
    } else {
      errorLogs.push(text);
    }
  };

  // A line of the main log starts with its level, in the file and on the
  // console alike, after the task prefix that turbo adds to the output of
  // `pnpm dev` when it streams it (`freelens:dev: `). Electron's IPC send
  // errors (`Error sending from <name>:`) have no level and count too ("Rules
  // That Fail Silently" in AGENTS.md).
  const readMainLog = () => {
    if (!mainLogFile || !fs.existsSync(mainLogFile)) {
      return;
    }

    const size = fs.statSync(mainLogFile).size;

    // A rotated log starts again from the beginning.
    if (size < mainLogOffset) {
      mainLogOffset = 0;
    }

    if (size === mainLogOffset) {
      return;
    }

    const fd = fs.openSync(mainLogFile, "r");

    try {
      const buffer = Buffer.alloc(size - mainLogOffset);

      fs.readSync(fd, buffer, 0, buffer.length, mainLogOffset);
      mainLogOffset = size;

      for (const line of buffer.toString("utf8").split("\n")) {
        const text = line.replaceAll(ansiEscapePattern, "");

        const devFileRouteFailure = devFileRouteFailurePattern.exec(text);

        if (devFileRouteFailure?.[1]) {
          devFileRouteFailures.push(urlPath(devFileRouteFailure[1]));
        }

        if (
          /^(?:[\w@/.-]+:[\w:-]+: )?\s*(?:error:|Error sending from \w+:)/.test(text) &&
          !abortedProxyRequestPattern.test(text.trim())
        ) {
          errorLogs.push(`[main] ${text.trim()}`);
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  };

  window.on("request", onRequest);
  window.on("console", onConsole);
  window.on("pageerror", onPageError);

  // The four lists, what leaves them, read at each check, and the entries that a check of a case has had (`newErrors`).
  const lists = {
    logs: errorLogs,
    badGateways: badGatewayErrors,
    refusedModuleLoads,
    workerLoads: workerLoadErrors,
  };
  const leftOut = () => ({ failedPaths: devFileRouteFailures, refusedModuleLoads: refusedModuleLoadsLeftOut });
  const reported = new ReportedOnce();

  return {
    errors: () => {
      readMainLog();

      return errorsOf(lists, leftOut());
    },
    newErrors: () => {
      readMainLog();

      return reported.newErrorsOf(lists, leftOut());
    },
    refusedModuleLoads: () => refusedModuleLoads.length,
    leaveOutRefusedModuleLoads: (count: number) => {
      refusedModuleLoadsLeftOut = Math.max(refusedModuleLoadsLeftOut, Math.min(count, refusedModuleLoads.length));
    },
    devFileRouteFailures: () => {
      readMainLog();

      return [...devFileRouteFailures];
    },
    expectRefusals: (refusals: readonly ExpectedRefusal[]) => expectedAnswers.expectRefusals(refusals),
    expectThrottling: (throttling: readonly ExpectedThrottling[]) => expectedAnswers.expectThrottling(throttling),
    refusalsLeftOut: () => [...expectedAnswers.refusalsLeftOut],
    expectNotFound: (expected: readonly ExpectedNotFound[]) => expectedAnswers.expectNotFound(expected),
    expectNoMetrics: (frameHost: string) => expectedAnswers.expectNoMetrics(frameHost),
    notFoundLeftOut: () => [...expectedAnswers.notFoundLeftOut],
    expectWriteAnswers: (expected: readonly ExpectedWriteAnswer[]) => expectedAnswers.expectWriteAnswers(expected),
    writeAnswersLeftOut: () => [...expectedAnswers.writeAnswersLeftOut],
    expectNetworkChange: (frameHost: string) => {
      const index = expectedNetworkChanges.push({ frameHost, from: Date.now() }) - 1;

      return () => {
        const change = expectedNetworkChanges[index];

        // The first call ends it; it stays in the list with its end, for the messages that Chromium logged before.
        if (change.until === undefined) {
          expectedNetworkChanges[index] = { ...change, until: Date.now() };
        }
      };
    },
    networkChangesLeftOut: () => [...networkChangesLeftOut],
    // Waits until no description and no decision is pending, those that start
    // while it waits included.
    settle: async () => {
      while (pending.length) {
        await Promise.all(pending.splice(0));
      }
    },
    stop: () => {
      window.off("request", onRequest);
      window.off("console", onConsole);
      window.off("pageerror", onPageError);
    },
  };
}

/**
 * Connects to Freelens dev, on its endpoint unless another is given, and collects the errors either process logs until
 * the session stops collecting or is closed. Closing a browser connected over
 * CDP closes only the connection; the app keeps running. An application that
 * does not answer on the endpoint is a failure of the environment (SPEC-0007,
 * P16), with the message that the connection had.
 */
export async function connectApp(endpoint = cdpUrl): Promise<AppSession> {
  const browser = await environmentStep(() => chromium.connectOverCDP(endpoint));

  try {
    const window = await rootPage(browser);
    const collector = collectErrors(window);
    let collected: Promise<string[]> | undefined;

    const stopCollecting = () => {
      collected ??= (async () => {
        try {
          await collector.settle();

          return collector.errors();
        } finally {
          collector.stop();
        }
      })();

      return collected;
    };

    return {
      browser,
      window,
      errors: async () => {
        await collector.settle();

        return collector.errors();
      },
      newErrors: async () => {
        await collector.settle();

        return collector.newErrors();
      },
      devFileRouteFailures: collector.devFileRouteFailures,
      refusedModuleLoads: collector.refusedModuleLoads,
      leaveOutRefusedModuleLoads: collector.leaveOutRefusedModuleLoads,
      expectRefusals: collector.expectRefusals,
      expectThrottling: collector.expectThrottling,
      refusalsLeftOut: collector.refusalsLeftOut,
      expectNotFound: collector.expectNotFound,
      expectNoMetrics: collector.expectNoMetrics,
      notFoundLeftOut: collector.notFoundLeftOut,
      expectWriteAnswers: collector.expectWriteAnswers,
      writeAnswersLeftOut: collector.writeAnswersLeftOut,
      expectNetworkChange: collector.expectNetworkChange,
      networkChangesLeftOut: collector.networkChangesLeftOut,
      stopCollecting,
      close: async () => {
        try {
          return await stopCollecting();
        } finally {
          await browser.close();
        }
      },
    };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

/**
 * The page of the root frame: `https://renderer.freelens.app`, on the port of
 * the app's proxy. A cluster renders in an iframe of it, on
 * `<clusterId>.renderer.freelens.app`.
 */
async function rootPage(browser: Browser): Promise<Page> {
  const deadline = Date.now() + viewTimeout.timeout;

  while (Date.now() < deadline) {
    const page = browser
      .contexts()
      .flatMap((context) => context.pages())
      .find((page) => URL.canParse(page.url()) && new URL(page.url()).hostname === "renderer.freelens.app");

    if (page) {
      // A window whose API does not come is an application with no API, a failure of the environment (SPEC-0007, P16),
      // with the message that the wait had.
      await environmentStep(() =>
        page.waitForFunction(() => globalThis.FreelensExtensionApi?.Renderer !== undefined, null, viewTimeout),
      );

      return page;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new EnvironmentFailure(`No Freelens window on ${cdpUrl}`);
}

/**
 * Navigates the root frame with `Renderer.Navigation.navigate` of the
 * extension API: the application menu, which the packaged-app tests click,
 * belongs to the main process, which CDP does not reach.
 */
export async function navigate(window: Page, url: string) {
  console.log(`navigate to ${url}`);

  // The function runs in the page, from its text, where no class of this module is defined: it says whether the page
  // has the API, and the failure of the environment is raised here (SPEC-0007, P16).
  const navigated = await window.evaluate((url) => {
    const renderer = globalThis.FreelensExtensionApi?.Renderer;

    if (!renderer) return false;
    renderer.Navigation.navigate(url);
    return true;
  }, url);

  if (!navigated) throw new EnvironmentFailure("The page has no Renderer API");
}

/**
 * Dismisses the notifications, so that one still in its enter animation does
 * not intercept pointer events on the elements behind it.
 *
 * The selector matches only the close buttons inside the notifications area,
 * and any notification id: one created with an id of its own does not start
 * with `notification_`. The `CloseButton` component of Freelens is not one of
 * them; it closes the Extensions and Preferences pages (`SettingLayout`), and
 * clicking it there would leave the page.
 */
async function dismissNotifications(window: Page) {
  const notificationCloseSelector = '.Notifications [data-testid^="close-notification-for-"]';

  for (let attempt = 0; attempt < 10; attempt++) {
    const closeButtons = await window.$$(notificationCloseSelector);

    if (closeButtons.length === 0) break;

    for (const closeButton of closeButtons) {
      await closeButton.click({ force: true }).catch(() => {});
    }

    await window.waitForTimeout(200);
  }
}

// The Extensions page with its tab of the installed extensions. The page of `/extensions` alone opens the tab that was
// open last, which can be the marketplace (freelens:packages/core/src/renderer/components/extensions/extensions.tsx:67-85
// at v2.2.0).
const installedExtensionsPage = "/extensions/installed";

// The page of the catalog, where the root window goes to leave the address of a cluster (see `openCluster`).
const catalogPage = "/catalog";

/**
 * What the status of an installed extension can read
 * (freelens:packages/core/src/renderer/components/extensions/extension-status.ts:11-30
 * at v2.2.0).
 */
type ExtensionStatus = "Enabled" | "Disabled" | "Incompatible" | "Failed to load";

/**
 * An installed extension on the Extensions page, which shows it as a card
 * (freelens:packages/core/src/renderer/components/extensions/extension-card/extension-card.tsx:124-221
 * at v2.2.0).
 */
interface InstalledEntry {
  /** The card of the extension; it matches nothing until the extension is installed. */
  entry: Locator;
  /** The status of the card, when it reads a word. */
  status(word: ExtensionStatus): Locator;
  /** What says that the extension is installed in place from this checkout. */
  inPlace: Locator;
  /** Opens the menu of the card, with its items Enable or Disable, and Uninstall. */
  openMenu(): Promise<void>;
}

/**
 * Opens the installed extensions on the Extensions page, waits until the page
 * has discovered them, and gives the entry of an extension, this one unless
 * another is named by the name of its package.
 */
async function installedEntry(window: Page, name = extensionName): Promise<InstalledEntry> {
  await navigate(window, installedExtensionsPage);

  const cards = window.getByTestId("installed-extensions");

  // Once the extensions are discovered, the page shows their cards, or a
  // notice in their place when no extension is installed, as in a fresh
  // profile (installed-extensions.tsx:48-97 at v2.2.0).
  await cards
    .or(window.getByText("There are no extensions installed.", { exact: true }))
    .first()
    .waitFor(viewTimeout);

  // The heading of the card is the name of the package, or, for an extension
  // of the marketplace, the name of its entry there, with the name of the
  // package in its title (extension-package-title.tsx:35-53 at v2.2.0).
  const heading = window.getByTitle(name, { exact: true }).or(window.getByText(name, { exact: true }));
  const entry = cards.getByTestId("installed-extension-card").filter({ has: heading });

  return {
    entry,
    status: (word) => entry.getByTestId("extension-status").getByText(word, { exact: true }),
    // The details of the card name the directory that the extension was
    // installed from; they are in the DOM while they are closed.
    inPlace: entry.getByTestId("extension-source").getByText(extensionDir, { exact: true }),
    openMenu: () => entry.getByTestId("icon-for-extension-card-menu").click(),
  };
}

/** An item of the menu of a card, by its words: the card has buttons with the same words, outside the menu. */
function menuItem(window: Page, words: "Enable" | "Disable" | "Uninstall"): Locator {
  return window.locator(".MenuActions .MenuItem").getByText(words, { exact: true });
}

/**
 * Uninstalls an extension, this one unless another is named, from the
 * Extensions page, from wherever it was installed. An extension installed in
 * place is forgotten, its directory stays.
 */
async function uninstallExtension(window: Page, { entry, openMenu }: InstalledEntry, name = extensionName) {
  console.log(`uninstall ${name}`);
  await openMenu();
  await menuItem(window, "Uninstall").click();
  await window.getByTestId("confirmation-dialog").getByTestId("confirm").click();
  await entry.waitFor({ state: "detached", ...viewTimeout });
}

/**
 * Waits until the card of an extension that a session just installed says how
 * the install ended, and gives, when it is not enabled, what the host shows of
 * it: the host refuses its `engines.freelens`, or could not load it, with the
 * reason that the status has in its title. The wait ends there, and not when
 * its time for "Enabled" is out.
 *
 * The host writes "Enabled" as soon as the extension is on, before it has
 * loaded it, and "Failed to load" once it has recorded a failure
 * (freelens:packages/core/src/renderer/components/extensions/extension-status.ts:17-30;
 * freelens:packages/core/src/extensions/extension-loader/extension-loader.ts:831-837,
 * 893-912, at v2.2.0). So the reason is given only for a failure recorded by
 * the time that this reads the card. After a later one the install passes, and
 * a frame where the extension did not load never shows its root entry in the
 * sidebar, which a session waits for (`navigateCluster`).
 */
async function notEnabled({ entry, status }: InstalledEntry, name = extensionName): Promise<string | undefined> {
  const incompatible = status("Incompatible");
  const failed = status("Failed to load");

  await status("Enabled").or(incompatible).or(failed).waitFor(viewTimeout);

  const shown = async () => `its card reads "${(await entry.innerText()).replaceAll(/\s+/g, " ").trim()}"`;

  if (await incompatible.count()) {
    return `The host marks ${name} Incompatible, which it does when it refuses its \`engines.freelens\`: ${await shown()}`;
  }
  if (await failed.count()) {
    return `The host could not load ${name}: ${(await failed.getAttribute("title")) ?? "it gives no reason"}; ${await shown()}`;
  }

  return undefined;
}

/**
 * Installs this checkout in place from the Extensions page and waits until it
 * is enabled. An installation of the checkout that is already enabled is
 * kept, unless `reinstall` is set; any other installation of the extension is
 * uninstalled first (`installCheckout`).
 *
 * With `TEST_EXTENSION`, the name of the extension on npm or the file of its
 * package, it installs that in the place of the checkout, as the pass on the
 * official Freelens asks (SPEC-0027, P10), and says what it installed.
 */
export async function installExtension(
  session: AppSession,
  options: { reinstall?: boolean } = {},
): Promise<string | undefined> {
  const packaged = process.env.TEST_EXTENSION;

  if (packaged) return environmentStep(() => installPackage(session, packaged));

  // The extension that is not installed and enabled, whatever kept it, such as a status that never reads Enabled, is a
  // failure of the environment (SPEC-0007, P16), with the message that it had. A checkout that the host marks
  // Incompatible or Failed to load is the exception: its own `engines.freelens` is what the host refuses, or its own code
  // what the host cannot load, a defect of the extension under review, which fails the check, saying so, with what the
  // host shows of it.
  const refused = await environmentStep(() => installCheckout(session, options));

  if (refused !== undefined) throw new Error(refused);
  return undefined;
}

/**
 * Installs the package of the extension (`installExtension`), unless it is there, and refuses one of another version than
 * that of this checkout, whose sessions would judge a code that they were not written for.
 */
async function installPackage(session: AppSession, packaged: string): Promise<string> {
  const manifest = fs.readFileSync(path.join(extensionDir, "package.json"), "utf8");
  const { version } = JSON.parse(manifest) as { version: string };
  const { entry, status, inPlace } = await installedEntry(session.window);
  const there = (await entry.count()) > 0 && (await status("Enabled").count()) > 0 && (await inPlace.count()) === 0;

  if (!there || (await extensionProvenance(session, extensionName)).version !== version) {
    await installFile(session, packaged, extensionName);
  }

  const found = await extensionProvenance(session, extensionName);

  if (found.version !== version) throw new Error(`${packaged} is ${found.version}, and this checkout ${version}`);
  return `the extension of ${path.basename(packaged)}: ${found.version}, ${found.provenance}`;
}

/**
 * Installs this checkout (`installExtension`), and says what the host shows of it when it marks it Incompatible or
 * Failed to load, without waiting for the status to read Enabled.
 */
async function installCheckout(
  { window }: AppSession,
  { reinstall = false }: { reinstall?: boolean },
): Promise<string | undefined> {
  const installed = await installedEntry(window);

  if (await installed.entry.count()) {
    if (!reinstall && (await installed.inPlace.count()) && (await installed.status("Enabled").count())) {
      console.log(`${extensionName} is installed from ${extensionDir}`);

      return undefined;
    }

    await uninstallExtension(window, installed);
  }

  // A notification left by the uninstall or by a rebuild can cover the
  // Install button.
  await dismissNotifications(window);

  console.log(`install ${extensionDir}`);
  await window.getByPlaceholder("Name, URL, or path to a package or directory").fill(extensionDir);
  await window.getByRole("button", { name: "Install", exact: true }).click();

  // A directory is loaded in place only after a confirmation.
  await window.getByTestId("confirmation-dialog").getByTestId("confirm").click(viewTimeout);

  const refused = await notEnabled(installed);

  if (refused === undefined) await dismissNotifications(window);

  return refused;
}

/**
 * Installs an extension from a tarball on the disk, as the Extensions page
 * installs a release tarball, and waits until it is enabled: the host checks
 * the tarball against the `.sha256` beside it and enables a build that it
 * verified (freelens:packages/core/src/renderer/components/extensions/attempt-install/install-from-file.injectable.tsx).
 * Any installation of that extension is uninstalled first (`installFile`).
 */
export async function installExtensionFile(session: AppSession, file: string, name: string) {
  // The package that does not end installed and enabled, a pinned one that is not the code under review, is a failure of
  // the environment (SPEC-0007, P16), with the message that it had, as for this checkout.
  return environmentStep(() => installFile(session, file, name));
}

async function installFile({ window }: AppSession, file: string, name: string) {
  const installed = await installedEntry(window, name);

  if (await installed.entry.count()) {
    await uninstallExtension(window, installed, name);
  }

  await dismissNotifications(window);

  console.log(`install ${file}`);
  await window.getByPlaceholder("Name, URL, or path to a package or directory").fill(file);
  await window.getByRole("button", { name: "Install", exact: true }).click();

  const refused = await notEnabled(installed, name);

  if (refused !== undefined) throw new Error(refused);
  await dismissNotifications(window);
}

/**
 * Whether the Extensions page lists an extension as enabled.
 */
export async function extensionEnabled({ window }: AppSession, name: string): Promise<boolean> {
  const { status } = await installedEntry(window, name);

  return (await status("Enabled").count()) > 0;
}

/**
 * The version of an installed extension on its card of the Extensions page,
 * and the word of the mark beside it: "verified" for a build whose checksum the
 * host checked when it installed it, "unverified" or "development" otherwise
 * (`cardVersion` and `cardProvenance` of `extension-cards.ts`).
 */
export async function extensionProvenance(
  { window }: AppSession,
  name: string,
): Promise<{ version: string; provenance: string }> {
  const { entry } = await installedEntry(window, name);

  return {
    version: cardVersion(await entry.getByTestId("extension-version-pill").innerText()),
    provenance: cardProvenance(await entry.getByTestId("extension-provenance").getAttribute("data-provenance")),
  };
}

/**
 * Disables or enables an installed extension from the Extensions page, by the
 * item of the menu of its card, found by its words, and waits until the status
 * of the card says so
 * (freelens:packages/core/src/renderer/components/extensions/extension-card/extension-card-menu/extension-card-menu.tsx:51-58
 * at v2.2.0).
 * An extension that is already so is left as it is.
 */
export async function setExtensionEnabled({ window }: AppSession, name: string, enabled: boolean) {
  const { status, openMenu } = await installedEntry(window, name);
  const wanted = status(enabled ? "Enabled" : "Disabled");

  if (await wanted.count()) {
    return;
  }

  await dismissNotifications(window);
  console.log(`${enabled ? "enable" : "disable"} ${name}`);
  await openMenu();
  await menuItem(window, enabled ? "Enable" : "Disable").click();
  await wanted.waitFor(viewTimeout);
}

/**
 * The Kamaji extension of the organization, by the name of its package
 * (SPEC-0028, P15).
 */
export const KAMAJI_EXTENSION = "@freelensapp/kamaji-extension";

/**
 * Fails, saying so, when the Extensions page lists the Kamaji extension. A
 * session that installs none expects the row Tenant of an extension that is
 * not enabled and no request of `kamaji.clastix.io` (SPEC-0028, P16, P17),
 * which an installation that the profile holds would change: one installed by
 * hand, or one left by a run of the session of the two extensions together
 * that was stopped before its end.
 */
export async function expectNoKamajiExtension({ window }: AppSession) {
  const { entry } = await installedEntry(window, KAMAJI_EXTENSION);

  if (await entry.count()) {
    throw new EnvironmentFailure(
      `The profile of Freelens holds the Kamaji extension, ${KAMAJI_EXTENSION}: this session expects none installed, for the row Tenant of an extension that is not enabled and for no request of kamaji.clastix.io. Uninstall it from the Extensions page, and run the session again.`,
    );
  }
}

/**
 * Uninstalls an extension by its name from the Extensions page, when the page
 * lists it.
 */
export async function uninstallExtensionNamed({ window }: AppSession, name: string) {
  const installed = await installedEntry(window, name);

  if (await installed.entry.count()) {
    await uninstallExtension(window, installed, name);
  }
}

/**
 * Records the watches of a group of the API that the renderer says began to
 * fail: the client of the host logs a watch that the server answered with an
 * error, or whose stream broke, as a warning, and one that threw as an error,
 * each with the path of the watch in the API of the cluster
 * (freelens:packages/utility-features/kube-api/src/kube-api.ts:1009, 1147, 1161).
 * It logs so the first failure of a kind in a namespace, and one that differs
 * from the last; the same failure again is logged for debugging alone, which
 * is not recorded, until the watch works again or stops (kube-api.ts:959-985;
 * freelens:packages/utility-features/kube-api/src/watch-failures.ts:17-66; both
 * files at v2.2.0). So one record stands for a watch that failed, however many
 * times it did.
 */
export function recordWatchFailures(window: Page, group: string): { failures(): string[]; stop(): void } {
  const failures: string[] = [];
  const pattern = /\bwatch \(\S+\) (?:error response|stream error|threw) (\/\S+)/;
  const onConsole = (msg: ConsoleMessage) => {
    if (msg.type() !== "warning" && msg.type() !== "error") {
      return;
    }

    const watch = pattern.exec(msg.text().replaceAll(ansiEscapePattern, ""));

    if (watch?.[1].startsWith(`/apis/${group}/`)) {
      failures.push(watch[0]);
    }
  };

  window.on("console", onConsole);

  return {
    failures: () => [...failures],
    stop: () => window.off("console", onConsole),
  };
}

/**
 * Opens the kind cluster of the sessions, by its name in the catalog,
 * `kind-<name>` (see `openCluster`).
 */
export async function openKindCluster(session: AppSession): Promise<Frame> {
  // The catalog that does not list the cluster, or its frame that does not start, is a failure of the environment
  // (SPEC-0007, P16), with the message that it had.
  return environmentStep(() => openCluster(session, `kind-${kindClusterName}`));
}

/**
 * Opens a cluster of the catalog: finds its entity in the catalog of the root
 * frame by its name, the name of its context, navigates to it, and waits until
 * its frame shows its sidebar. The catalog lists the cluster once the
 * kubeconfig sync of the profile has read the file that holds it. A frame that
 * did not render, after the dev file route of Freelens dev failed a request,
 * or because Chromium refused requests of its modules for lack of resources,
 * is loaded again once (`untilFrameRenders`).
 *
 * The host connects a cluster and makes its frame when the address of the root
 * window comes to it, and a disconnect leaves the window at that address
 * (freelens:packages/core/src/renderer/components/cluster-manager/cluster-view.tsx:83-112
 * at v2.2.0). So a session that opens again the cluster that it disconnected
 * leaves the address first: going to where it is would make no frame.
 */
export async function openCluster(session: AppSession, name: string): Promise<Frame> {
  const { window } = session;
  const before = { failures: session.devFileRouteFailures().length, refused: session.refusedModuleLoads() };
  const found = await window.waitForFunction(
    (name) =>
      globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities
        .getItemsForApiKind("entity.k8slens.dev/v1alpha1", "KubernetesCluster")
        .find((entity) => entity.getName() === name)
        ?.getId(),
    name,
    clusterTimeout,
  );
  const id = await found.jsonValue();
  const page = `/cluster/${id}`;

  if (new URL(window.url()).pathname === page) {
    await navigate(window, catalogPage);
    await window.waitForSelector(".ClusterView", { state: "detached", ...clusterTimeout });
  }
  await navigate(window, page);

  const element = await window.waitForSelector(`#cluster-frame-${id}`, clusterTimeout);
  const frame = await element.contentFrame();

  if (!frame) {
    throw new Error(`The cluster ${name} has no frame`);
  }

  // The address that the host gave the frame, to load it again at: a frame whose load was refused can be on the error
  // page of Chromium, whose address is not that of the cluster.
  const address = await element.evaluate((iframe) => (iframe as HTMLIFrameElement).src);

  await untilFrameRenders(session, frame, `[data-testid=${CLUSTER_SIDEBAR}]`, before, address);

  return frame;
}

/**
 * The host of the frame of a cluster of the catalog, before it opens: the id
 * of its entity, found by its name as `openCluster` finds it, under the host
 * of the root frame, as the host gives the address of the frame of a cluster.
 * A session registers by it the refusals that it expects from that frame as
 * it mounts, and checks it against the frame once it has opened.
 */
export async function clusterFrameHost({ window }: AppSession, name: string): Promise<string> {
  const id = await window.evaluate(
    (name) =>
      globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities
        .getItemsForApiKind("entity.k8slens.dev/v1alpha1", "KubernetesCluster")
        .find((entity) => entity.getName() === name)
        ?.getId(),
    name,
  );

  if (id === undefined) {
    throw new Error(`The catalog does not list ${name}`);
  }
  return `${id}.${new URL(window.url()).host}`;
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * What `/dev/shm` of the machine that runs the tests has free and in all, and nothing where there is no such folder, as
 * on macOS and on Windows. It is the shared memory of the application when that runs on the same machine, as in CI, and
 * not when the session reaches it through a forwarded port, nor under `--disable-dev-shm-usage`, with which Chromium
 * keeps its files in the temporary folder: so the log names the folder and the machine (`SharedMemoryWatch`).
 */
function sharedMemory() {
  try {
    const { bavail, blocks, bsize } = fs.statfsSync("/dev/shm");

    return { free: bavail * bsize, total: blocks * bsize };
  } catch {
    return undefined;
  }
}

/**
 * Says in the log of the session how much shared memory a load that rendered left free at the least, as a refused load
 * says it: so the log of each run holds the measure of its machine, and shows a load that kept its buffers before the
 * next one is refused (TESTING.md, "The refused loads of a frame").
 */
function sayRendered(memory: SharedMemoryWatch) {
  console.log(`the frame rendered: ${memory.describe()}`);
}

/**
 * Whether the host of a frame of a cluster answers a module of the dev server
 * through Chromium, asked from the root window: the request goes where the
 * frame's go, and its refusal is one more refusal of a module, left out with
 * those of the load that failed.
 */
async function hostAnswersModule(window: Page, host: string): Promise<boolean> {
  return window
    .evaluate(async (url) => {
      try {
        await fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(5000) });

        return true;
      } catch {
        return false;
      }
    }, `https://${host}/@vite/client`)
    .catch(() => false);
}

/**
 * Waits until the frame of a cluster that loads shows the element of a
 * selector, its sidebar, and loads it again when it does not: when Chromium
 * refused requests of its modules for lack of resources since the load
 * started, which a frame of Freelens dev, with a request for each of its
 * modules, can meet, and after which the frame does not start
 * (`loadAgainAfterRefusals`); and when the dev file route of Freelens dev
 * failed a request meanwhile, once the time ran out, once.
 */
async function untilFrameRenders(
  session: AppSession,
  frame: Frame,
  selector: string,
  before: { failures: number; refused: number },
  address: string,
) {
  const deadline = Date.now() + clusterTimeout.timeout;
  // What `/dev/shm` of the machine of the tests has free while the frame loads, which the load says in the log.
  const memory = new SharedMemoryWatch(sharedMemory);
  const rendered = () =>
    frame
      .locator(selector)
      .first()
      .isVisible()
      .catch(() => false);

  for (;;) {
    memory.sample();

    if (await rendered()) {
      sayRendered(memory);

      return;
    }

    if (session.refusedModuleLoads() > before.refused) {
      await loadAgainAfterRefusals(session, frame, selector, before.refused, address, rendered, memory);

      return;
    }

    if (Date.now() > deadline) {
      if (session.devFileRouteFailures().length === before.failures) {
        throw new Error(`Waited ${clusterTimeout.timeout / 1000} s for ${selector} in the frame of the cluster`);
      }

      console.log("the frame did not render after a failed request of the dev file route: loading it again");
      await navigateAgain(session, frame, address);
      await frame.waitForSelector(selector, clusterTimeout);

      return;
    }

    await pause(250);
  }
}

// The time that a collection of the garbage may take, small beside the two minutes of the load that follows it.
const collectionLimit = 10 * 1000;

/**
 * Asks the renderer of the window to collect its garbage, as the developer
 * tools do, so that it gives back the buffers of shared memory of the answers
 * that it no longer needs, 2 MiB each. Some loads of the cluster frame keep all
 * of theirs, and the next load, which starts while they are held, finds the
 * shared memory of the machine at its end, where Chromium refuses its requests
 * (docs/development/TESTING.md, "The refused loads of a frame", with the
 * counts, the configuration of each, and what is not known of the reason). The
 * load does without it: a collection that fails, or that does not end in its
 * time, is said in the log and fails nothing, since a refused load is made
 * again.
 */
async function collectGarbage({ window }: AppSession) {
  const reason = await attemptWithin(async () => {
    const cdp = await window.context().newCDPSession(window);

    try {
      await cdp.send("HeapProfiler.collectGarbage");
    } finally {
      await cdp.detach().catch(() => undefined);
    }
  }, collectionLimit);

  if (reason !== undefined) {
    console.log(`the garbage of the renderer was not collected before the load: ${reason}`);
  }
}

/**
 * Loads the frame of a cluster again by navigating it to its address, once the
 * renderer has collected its garbage, as before a reload.
 */
async function navigateAgain(session: AppSession, frame: Frame, address: string) {
  await collectGarbage(session);
  await frame.goto(address, { waitUntil: "commit" });
}

/** The loads of a frame whose modules Chromium refused, the first included. */
const loadsAfterRefusals = 3;

/**
 * Loads the frame of a cluster again after Chromium refused requests of its
 * modules for lack of resources. Chromium goes on refusing the requests of
 * that host for some seconds, and a load made while it does dies as well, so
 * each load waits until the host has answered a module through Chromium for
 * ten seconds in a row, a minute and a half at most, and then navigates the
 * frame to its address, which also takes it off the error page of Chromium,
 * where a frame whose load was refused can be left. A load whose modules
 * Chromium refuses again is followed by another, three loads in all. Once the
 * frame rendered, the refusals of the loads before it and of the waits are
 * left out of the errors; a load that neither renders nor meets a refusal
 * fails, as does the third that meets one.
 */
async function loadAgainAfterRefusals(
  session: AppSession,
  frame: Frame,
  selector: string,
  refusedBefore: number,
  address: string,
  rendered: () => Promise<boolean>,
  firstLoad: SharedMemoryWatch,
) {
  let since = refusedBefore;
  let memory = firstLoad;

  for (let load = 2; load <= loadsAfterRefusals; load += 1) {
    // The other refusals of the same load arrive with the first.
    await pause(2000);

    const refusedByTheLoad = session.refusedModuleLoads() - since;
    const wait = await untilHostAnswers({
      answers: () => hostAnswersModule(session.window, new URL(address).host),
      sleep: pause,
      now: Date.now,
      interval: 1000,
      timeout: 90_000,
      answersInARow: 10,
    });
    const refused = session.refusedModuleLoads();

    console.log(
      `the frame did not start: Chromium refused ${refusedByTheLoad} requests of its modules for lack of resources; ${
        wait.answered
          ? `its host answered for ${Math.round(wait.waited / 1000)} s`
          : `its host did not answer ten times in a row in ${Math.round(wait.waited / 1000)} s`
      }; ${memory.describe()}: load ${load} of ${loadsAfterRefusals}`,
    );
    memory = new SharedMemoryWatch(sharedMemory);
    await navigateAgain(session, frame, address);

    const deadline = Date.now() + clusterTimeout.timeout;

    while (session.refusedModuleLoads() === refused) {
      memory.sample();

      if (await rendered()) {
        sayRendered(memory);
        session.leaveOutRefusedModuleLoads(refused);

        return;
      }

      if (Date.now() > deadline) {
        throw new Error(
          `Waited ${clusterTimeout.timeout / 1000} s for ${selector} in the frame of the cluster, loaded again after refusals`,
        );
      }

      await pause(250);
    }

    since = refused;
  }

  throw new Error(
    `The frame of the cluster did not start in ${loadsAfterRefusals} loads: Chromium refused requests of its modules at each; at the last, ${memory.describe()}`,
  );
}

/**
 * Disconnects the kind cluster of the sessions with the `disconnect()` of
 * its entity in the catalog.
 */
export async function disconnectKindCluster(session: AppSession) {
  await disconnectCluster(session, `kind-${kindClusterName}`);
}

/**
 * Disconnects a cluster of the catalog, by its name, with the `disconnect()`
 * of its entity.
 */
export async function disconnectCluster({ window }: AppSession, name: string) {
  await window.evaluate(async (name) => {
    const entity = globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities
      .getItemsForApiKind("entity.k8slens.dev/v1alpha1", "KubernetesCluster")
      .find((item) => item.getName() === name) as { disconnect?: () => Promise<void> } | undefined;

    await entity?.disconnect?.();
  }, name);
}

/**
 * Whether the catalog of the root frame lists a cluster of that name: the
 * kubeconfig sync of the profile lists the clusters of a file that it reads,
 * and drops them when the file goes.
 */
export async function catalogLists({ window }: AppSession, name: string): Promise<boolean> {
  return window.evaluate(
    (name) =>
      globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities
        .getItemsForApiKind("entity.k8slens.dev/v1alpha1", "KubernetesCluster")
        .some((entity) => entity.getName() === name) ?? false,
    name,
  );
}

/**
 * Loads the frame of a cluster again, as a reload of its page does, and waits
 * until the new document shows the sidebar: the frame starts again, its stores
 * and the APIs of the host with them, while the cluster stays connected. The
 * old document is marked, so that the sidebar it still shows is not taken for
 * the new one. A frame that did not render, after the dev file route of
 * Freelens dev failed a request, or because Chromium refused requests of its
 * modules for lack of resources, is loaded again once, as `openCluster` does.
 * The frame shows what the host makes of its address as it starts, which may be
 * its start page: a session opens the page that it reads itself.
 */
export async function reloadClusterFrame(session: AppSession, frame: Frame) {
  const before = { failures: session.devFileRouteFailures().length, refused: session.refusedModuleLoads() };
  const address = frame.url();

  console.log("load the frame of the cluster again");
  // Before the document goes: the next load does not start with the buffers of this one still held.
  await collectGarbage(session);
  await frame.evaluate(() => {
    document.documentElement.dataset.capiReloading = "";
    setTimeout(() => globalThis.location.reload(), 0);
  });
  await untilFrameRenders(
    session,
    frame,
    `html:not([data-capi-reloading]) [data-testid=${CLUSTER_SIDEBAR}]`,
    before,
    address,
  );
}

/**
 * Goes to an address of the cluster frame, as a link of the host would: the
 * frame follows its history only on a `popstate` event. To a page of the
 * extension it goes once the sidebar of the frame shows the root entry of the
 * extension (`entryBeforeOpening` of `extension-pages.ts`): a frame that starts
 * draws its sidebar before it loads the extension, and the host takes the
 * address of a page that it has not enabled yet to its start page.
 */
export async function navigateCluster(frame: Frame, address: string) {
  console.log(`navigate the cluster frame to ${address}`);

  const entry = entryBeforeOpening(address);

  // The entry of the sidebar that a frame shows once it has loaded the extensions: one that does not come is a failure
  // of the environment (SPEC-0007, P16).
  if (entry !== undefined) {
    await frame
      .getByTestId(entry)
      .waitFor({ state: "attached", ...viewTimeout })
      .catch((error: unknown) => {
        throw new EnvironmentFailure(
          `The frame shows no entry of the sidebar ${entry}: ${error instanceof Error ? error.message : String(error)}`,
          { cause: error },
        );
      });
  }
  await frame.evaluate((target) => {
    window.history.pushState({}, "", target);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, address);
}

/**
 * Points the namespace filter of the host at one namespace, unless it shows
 * it already. The lists of the host show the namespaces of its filter, and a
 * new cluster shows only `default`.
 */
async function selectHostNamespace(frame: Frame, namespace: string) {
  const filtered = frame.locator(`[data-testid="namespace-select-filter"] >> text="Namespace: ${namespace}"`);
  const select = await frame.waitForSelector(".NamespaceSelect", viewTimeout);

  if (await filtered.count()) {
    return;
  }

  await select.click();
  await select.type(namespace);

  const option = frame.locator(".Select__option").filter({ has: frame.locator(`span:text-is("${namespace}")`) });

  if (await option.count()) {
    await option.first().click();
  } else {
    await select.press("Enter");
  }

  // The menu does not close on select, and would cover the table underneath.
  if (await frame.locator(".Select__menu").count()) {
    await select.click();
  }

  await filtered.waitFor(viewTimeout);
}

const execFileAsync = promisify(execFile);

// What the host makes its views from in each definition, by its name: the reads
// that have started, so that a definition is read once, and those that are
// done, which the handler of a message reads without waiting.
const startedDefinitions = new Map<string, Promise<PrinterFields>>();
const knownDefinitions = new Map<string, PrinterFields>();

/**
 * What a view of the host is made from in its CRD, read on the kind cluster
 * once, without blocking the session. A read that fails rejects, and the next
 * one tries again.
 */
function readDefinition(view: HostView): Promise<PrinterFields> {
  const definition = definitionOf(view);
  const started = startedDefinitions.get(definition);

  if (started) {
    return started;
  }

  // The scope and, of each version, its name, whether it is served and stored, and its printer columns, and nothing
  // else of the definition: printed whole, with its schema, that of the TenantControlPlane of Kamaji is some 1.1 MB.
  const read = kubectl(["get", "customresourcedefinition", definition, "--output", PRINTER_FIELDS]).then((stdout) => {
    const fields = printerFieldsOf(stdout);

    knownDefinitions.set(definition, fields);

    return fields;
  });

  read.catch(() => startedDefinitions.delete(definition));
  startedDefinitions.set(definition, read);

  return read;
}

/**
 * The view of the host that the frame of a script shows, from the address of
 * the frame as Playwright last saw it, which follows the navigations of the
 * frame in order with its console messages (`hostViewAt`). The frame is found
 * by the host of the script, each frame of the app having a host of its own;
 * nothing when none is found.
 */
function hostViewShown(window: Page, scriptUrl: string): HostView | undefined {
  const host = URL.canParse(scriptUrl) ? new URL(scriptUrl).host : undefined;
  const frame = window.frames().find((item) => URL.canParse(item.url()) && new URL(item.url()).host === host);

  return frame && hostViewAt(frame.url());
}

/**
 * Waits until the host has imported the renderer of the extension in a frame:
 * once it has, it links there the stylesheet of the extension,
 * `dist/renderer.css`, and then it activates the extension. So this proves the
 * import; an error that the activation logs later fails the session when its
 * teardown checks the errors again. It needs the extension to ship that
 * stylesheet, and fails at once, saying so, when the build has none.
 */
export async function extensionLoadedIn(frame: Frame) {
  const stylesheet = path.join(extensionDir, "dist", "renderer.css");

  if (!fs.existsSync(stylesheet)) {
    throw new Error(
      `${stylesheet} is missing, and the host links the stylesheet of the extension in a frame only when the extension ships one: build the extension, or check its loading another way if it has no CSS`,
    );
  }

  await frame
    .locator(`link[data-freelens-extension="${extensionName}"]`)
    .waitFor({ state: "attached", ...viewTimeout });
}

/**
 * Opens the list that the host has of a custom resource, by its address,
 * with its namespace filter on `namespace`, and waits for a row whose name is
 * each name, in the cell of the name. The CRD that tells the keys that the list
 * repeats is read before it opens, so that its messages are decided as they
 * arrive.
 */
export async function hostLists(frame: Frame, resource: HostView, namespace: string, names: readonly string[]) {
  await readDefinition(resource);
  await navigateCluster(frame, `/crd/${resource.group}/${resource.plural}`);
  await selectHostNamespace(frame, namespace);

  for (const name of names) {
    await frame
      .locator(".TableRow .TableCell.name")
      .getByText(name, { exact: true })
      .first()
      .waitFor({ state: "visible", ...viewTimeout });
  }
}

/**
 * Runs kubectl on the kind cluster of the sessions, by its context, and gives
 * its output. A run never acts on the current context.
 */
export async function kubectl(args: readonly string[]): Promise<string> {
  // The objects of every state of the fixtures, and the largest definition of the pins printed whole, that of the
  // TenantControlPlane of Kamaji, are more than the default buffer of a child process, 1 MiB, holds.
  const { stdout } = await execFileAsync("kubectl", ["--context", `kind-${kindClusterName}`, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: viewTimeout.timeout,
  });

  return stdout;
}

/**
 * Opens a page of an extension in the cluster frame by its address: a page of
 * this extension, unless another is named.
 */
export async function openExtensionPage(frame: Frame, pageId: string, extension = extensionName) {
  await navigateCluster(frame, extensionPageAddress(pageId, extension));
}

/**
 * Selects namespaces in the filter of the host, through the store of
 * namespaces that the extension API gives the frame: every namespace of the
 * cluster with none given, which the host then reads over the whole cluster.
 */
export async function selectNamespaces(frame: Frame, namespaces: readonly string[]) {
  console.log(`select the namespaces ${namespaces.length ? namespaces.join(", ") : "of the whole cluster"}`);

  // The function runs in the frame, from its text, where no class of this module is defined: it says what the frame
  // lacks, and the failure of the environment, a frame with no API of the host or no store of namespaces, is raised
  // here (SPEC-0007, P16), as `navigate` does.
  const lacks = await frame.evaluate(
    (names: string[]) => {
      const renderer = globalThis.FreelensExtensionApi?.Renderer;

      if (!renderer) return "The frame has no Renderer API";

      const store = renderer.K8sApi?.namespaceStore;

      if (!store) return "The frame has no store of namespaces";

      if (names.length) {
        store.selectNamespaces(names);
      } else {
        store.selectAll();
      }

      return undefined;
    },
    [...namespaces],
  );

  if (lacks !== undefined) throw new EnvironmentFailure(lacks);
}

/** A request that the renderer sent, by its method and its address, and when the session saw it go. */
export interface SentRequest {
  method: string;
  url: string;
  /** The body of a request that is no GET, as it was sent, for the checks of the writes (SPEC-0018, "Tests"). */
  body?: string;
  /** The time at which Playwright reported it, in milliseconds since the epoch. */
  at: number;
  /**
   * The time at which Playwright reported the headers of its response, which a watch gets as its stream opens; none
   * while the request waits.
   */
  answered?: number;
  /**
   * The time at which Playwright reported that it failed, as a request that the renderer aborts does, also one whose
   * answer had come.
   */
  failed?: number;
  /** The time at which Playwright reported that its response ended, which that of an open watch does not. */
  finished?: number;
}

/**
 * Records the requests that the renderer sends, those of the frame of a cluster
 * included, which Playwright reports on the page of the root frame, and when
 * each was answered, failed or ended.
 */
export function recordRequests(window: Page): { requests(): SentRequest[]; stop(): void } {
  const sent: SentRequest[] = [];
  const records = new WeakMap<object, SentRequest>();
  const onRequest = (request: { method(): string; url(): string; postData(): string | null }) => {
    const body = request.method() === "GET" ? null : request.postData();
    const record: SentRequest = {
      method: request.method(),
      url: request.url(),
      ...(body === null ? {} : { body }),
      at: Date.now(),
    };

    records.set(request, record);
    sent.push(record);
  };
  const onResponse = (response: { request(): object }) => {
    const record = records.get(response.request());

    if (record !== undefined) record.answered ??= Date.now();
  };
  const onFailed = (request: object) => {
    const record = records.get(request);

    if (record !== undefined) record.failed ??= Date.now();
  };
  const onFinished = (request: object) => {
    const record = records.get(request);

    if (record !== undefined) record.finished ??= Date.now();
  };

  window.on("request", onRequest);
  window.on("response", onResponse);
  window.on("requestfailed", onFailed);
  window.on("requestfinished", onFinished);

  return {
    // A copy of each record, as it is now: a later answer changes no list that a check holds.
    requests: () => sent.map((record) => ({ ...record })),
    stop: () => {
      window.off("request", onRequest);
      window.off("response", onResponse);
      window.off("requestfailed", onFailed);
      window.off("requestfinished", onFinished);
    },
  };
}

/** One request of the frame of a cluster that a step of a session holds on its way (`holdRequest`). */
export interface HeldRequest {
  /** Waits until the request is held. */
  arrived(): Promise<void>;
  /** Lets it go on, unless the frame has aborted it meanwhile. */
  letGo(): Promise<void>;
  /** Answers it in the place of the server, with a status and a text. */
  answer(status: number, text: string): Promise<void>;
  /** Holds nothing any more, and lets go on what is still held. */
  end(): Promise<void>;
}

/**
 * Holds the next request of the frame of a cluster of one method at one path of the API of the cluster, before it leaves
 * (`sent`), or once the server has answered it and before the frame knows (`answered`), so that a write that was
 * applied can get another answer (SPEC-0018, "Tests", D4, D5). It asks Chromium for the requests at that path alone,
 * through a session of CDP: the routes of Playwright hold a request before it leaves and no later, and take every
 * request of the window. Every other request at that path goes on, and so does the next one of the same method. `when`
 * tells by its query the one that is held, as a dry run from its create, or a list from its watch.
 */
export async function holdRequest(
  { window }: AppSession,
  frame: Frame,
  {
    method,
    path: held,
    at,
    when = () => true,
  }: {
    readonly method: string;
    readonly path: string;
    readonly at: "sent" | "answered";
    readonly when?: (query: URLSearchParams) => boolean;
  },
): Promise<HeldRequest> {
  const context = window.context();
  // A frame that Chromium renders in the process of its page has no session of its own (`accessibilityTreeOf`).
  const cdp: CDPSession = await context.newCDPSession(frame).catch(() => context.newCDPSession(window));
  const { host } = new URL(frame.url());
  let requestId: string | undefined;
  let taken = false;

  cdp.on("Fetch.requestPaused", (paused) => {
    const { pathname, searchParams } = new URL(paused.request.url);

    if (!taken && paused.request.method === method && pathname.endsWith(held) && when(searchParams)) {
      taken = true;
      requestId = paused.requestId;
      return;
    }
    cdp.send("Fetch.continueRequest", { requestId: paused.requestId }).catch(() => undefined);
  });
  await cdp.send("Fetch.enable", {
    patterns: [
      { urlPattern: `*://${host}${API_KUBE_PREFIX}${held}*`, requestStage: at === "sent" ? "Request" : "Response" },
    ],
  });

  // The request that is held, once.
  const take = (): string => {
    const id = requestId;

    if (id === undefined) throw new Error(`No ${method} of ${held} is held`);
    requestId = undefined;
    return id;
  };

  return {
    arrived: async () => {
      const limit = Date.now() + viewTimeout.timeout;

      while (requestId === undefined) {
        if (Date.now() > limit) {
          throw new Error(`The frame sent no ${method} of ${held} within ${viewTimeout.timeout / 1000} s`);
        }
        await pause(50);
      }
    },
    letGo: async () => {
      // An error here is that of a request that the frame aborted while it was held: the checks read what came of it.
      await cdp.send("Fetch.continueRequest", { requestId: take() }).catch(() => undefined);
    },
    answer: async (status, text) => {
      await cdp.send("Fetch.fulfillRequest", {
        requestId: take(),
        responseCode: status,
        responseHeaders: [{ name: "content-type", value: "text/plain" }],
        body: Buffer.from(text).toString("base64"),
      });
    },
    end: async () => {
      // What it still holds goes on first: once the domain is off under it, Chromium can fail it (`net::ERR_FAILED`).
      if (requestId !== undefined) {
        await cdp.send("Fetch.continueRequest", { requestId: take() }).catch(() => undefined);
      }
      await cdp.send("Fetch.disable").catch(() => undefined);
      await cdp.detach().catch(() => undefined);
    },
  };
}

/**
 * Waits until the renderer is quiet after a moment, such as a choice of the
 * namespace filter, as `isQuiet` tells it, and gives the requests that it sent
 * since. The watches that wait for their answer do not hold it back, so that a
 * check says how many they are. After 60 s it fails, with the requests that
 * still wait, those watches first: a check of a frame that still reads would
 * read it too early.
 */
export async function untilQuiet(recorder: { requests(): SentRequest[] }, from: number): Promise<SentRequest[]> {
  const limit = Date.now() + viewTimeout.timeout;

  for (;;) {
    const sent = requestsBetween(recorder.requests(), from);

    if (isQuiet(sent, from, Date.now())) return sent;
    if (Date.now() >= limit) {
      const watches = waitingWatches(sent);
      const others = sent.filter(
        (request) => request.answered === undefined && request.failed === undefined && !watches.includes(request),
      );

      throw new Error(
        `The renderer was not quiet within ${viewTimeout.timeout / 1000} s: it sent ${sent.length} requests, of which ${watches.length} watches and ${others.length} others wait for their answer\n${requestLines([...watches, ...others])}`,
      );
    }
    await pause(250);
  }
}
