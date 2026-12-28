/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The main process of Freelens dev as the steps of the kubeconfig reach it (SPEC-0022, "In Freelens, on the
// definitions"): its log, in which the GET of a Secret is counted, since no frame sends it (H6); and the dialog of the
// system, which a step stands in for through the inspector that `pnpm dev` of Freelens opens
// (freelens:freelens/package.json:39). The parsers and the expressions are pure, and their unit test runs them against a
// Node that has an inspector. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import * as fs from "node:fs";

const COLORS = /\u001b\[[0-9;]*m/g;

const ANSWER_MILLISECONDS = 30 * 1000;

/** The addresses of the inspectors that a log names, the newest first: Freelens dev starts again after a change. */
export function inspectorsIn(log: string): string[] {
  const found = [...log.replaceAll(COLORS, "").matchAll(/Debugger listening on (ws:\/\/\S+)/g)].map(
    ([, address]) => address,
  );

  return [...new Set(found.reverse())];
}

/** Whether a log holds lines of the level `debug`, without which no request of main is in it. */
export function hasDebugLines(log: string): boolean {
  return /^(?:[\w@/.-]+:[\w:-]+: )?\s*debug:/m.test(log.replaceAll(COLORS, ""));
}

/** The requests of main for one Secret, by their method: the client of the host logs each with its answer (H6). */
export function secretRequestsIn(log: string, namespace: string, name: string): string[] {
  const path = `/api/v1/namespaces/${namespace}/secrets/${name}`;

  return [...log.replaceAll(COLORS, "").matchAll(/\[JSON-API\] request ([A-Z]+) (\S+)/g)]
    .filter(([, , url]) => URL.canParse(url) && new URL(url).pathname.endsWith(path))
    .map(([, method]) => method);
}

/** The log of the main process, from a moment on. */
export class MainLog {
  constructor(private readonly file: string | undefined = process.env.FREELENS_MAIN_LOG) {}

  private read(from = 0): string {
    if (this.file === undefined || !fs.existsSync(this.file)) return "";
    return fs.readFileSync(this.file).subarray(from).toString("utf8");
  }

  /** The moment of now, for `since` and `secretRequests`. */
  mark(): number {
    return this.file === undefined || !fs.existsSync(this.file) ? 0 : fs.statSync(this.file).size;
  }

  since(mark: number): string {
    return this.read(mark);
  }

  /**
   * How many requests main sent for a Secret since a mark; `undefined` when the log cannot tell, which fails in CI, so
   * that no step is green for a count that it never made.
   */
  secretRequests(mark: number, namespace: string, name: string): number | undefined {
    if (!hasDebugLines(this.read())) {
      const reason =
        "the requests of the main process for a Secret were not counted: FREELENS_MAIN_LOG names no log with lines of the level debug, so start Freelens dev with LOG_LEVEL=debug";

      if (process.env.CI) throw new Error(reason);
      console.warn(reason);
      return undefined;
    }
    return secretRequestsIn(this.read(mark), namespace, name).length;
  }

  inspectors(): string[] {
    return inspectorsIn(this.read());
  }
}

/** The value of an answer to `Runtime.evaluate`; it throws what the expression threw. */
export function valueOfAnswer(answer: unknown): unknown {
  const { error, result } = answer as {
    error?: { message?: string };
    result?: {
      result?: { value?: unknown };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };
  };

  if (error !== undefined) throw new Error(`The inspector refused the expression: ${error.message}`);
  if (result?.exceptionDetails !== undefined) {
    const { text, exception } = result.exceptionDetails;

    throw new Error(`The main process threw: ${exception?.description ?? text}`);
  }
  return result?.result?.value;
}

/** What the dialog of the system answers in a step: a file, or that it was closed. */
export type SaveAnswer = { readonly filePath: string } | "closed";

// The dialog of Electron, whose own `require` alone gives it, and where the real one waits meanwhile.
const DIALOG =
  'process.getBuiltinModule("node:module").createRequire(process.execPath)("electron").dialog; const kept = Symbol.for("freelens-capi-save-dialog")';

/** Puts a dialog in the place of the real one, which answers at once and keeps the names that it was given. */
export function standInExpression(answer: SaveAnswer): string {
  const given = answer === "closed" ? { canceled: true, filePath: "" } : { canceled: false, ...answer };

  return `(() => {
    const dialog = ${DIALOG};
    dialog[kept] ??= { real: dialog.showSaveDialog, asked: [] };
    dialog.showSaveDialog = async (...options) => {
      dialog[kept].asked.push(options.at(-1)?.defaultPath ?? "");
      return ${JSON.stringify(given)};
    };
  })()`;
}

/** Puts the real dialog back and gives the names that the other was given, one for each time it opened. */
export const PUT_BACK_EXPRESSION = `(() => {
    const dialog = ${DIALOG};
    const { real, asked } = dialog[kept] ?? { asked: [] };
    if (real !== undefined) dialog.showSaveDialog = real;
    delete dialog[kept];
    return asked;
  })()`;

export interface MainProcess {
  /** The value of an expression, or of its promise, as JSON holds it. */
  evaluate(expression: string): Promise<unknown>;
  close(): void;
}

/** Connects to the main process by the first of its inspectors that answers. */
export async function openMainProcess(
  inspectors: readonly string[] = new MainLog().inspectors(),
): Promise<MainProcess> {
  for (const address of inspectors) {
    const socket = await opened(address);

    if (socket !== undefined) return processOf(socket);
  }
  throw new Error(
    `The main process of Freelens dev cannot be reached: ${
      inspectors.length === 0
        ? "FREELENS_MAIN_LOG names no log with the address of its inspector"
        : "no inspector of its log answers"
    }`,
  );
}

function opened(address: string): Promise<WebSocket | undefined> {
  return new Promise((resolve) => {
    const socket = new WebSocket(address);

    socket.addEventListener("open", () => resolve(socket), { once: true });
    socket.addEventListener("error", () => resolve(undefined), { once: true });
  });
}

function processOf(socket: WebSocket): MainProcess {
  let sent = 0;

  return {
    evaluate: (expression) =>
      new Promise((resolve, reject) => {
        const id = ++sent;
        const end = () => {
          clearTimeout(timer);
          socket.removeEventListener("message", onMessage);
          socket.removeEventListener("close", onClose);
        };
        const onMessage = ({ data }: MessageEvent) => {
          const answer = JSON.parse(String(data)) as { id?: number };

          if (answer.id !== id) return;
          end();
          try {
            resolve(valueOfAnswer(answer));
          } catch (error) {
            reject(error);
          }
        };
        const onClose = () => {
          end();
          reject(new Error("The main process closed its inspector"));
        };
        const timer = setTimeout(() => {
          end();
          reject(new Error(`The main process gave no answer in ${ANSWER_MILLISECONDS / 1000} s`));
        }, ANSWER_MILLISECONDS);

        socket.addEventListener("message", onMessage);
        socket.addEventListener("close", onClose);
        socket.send(
          JSON.stringify({
            id,
            method: "Runtime.evaluate",
            params: { expression, awaitPromise: true, returnByValue: true },
          }),
        );
      }),
    close: () => socket.close(),
  };
}

/**
 * Runs a part of a step with the dialog of the system stood in for, and gives the names of a file that it was given, one
 * for each time that main opened it. The real one is back at the end, also after a failure.
 */
export async function withSaveDialog(answer: SaveAnswer, run: () => Promise<void>): Promise<string[]> {
  const main = await openMainProcess();

  try {
    await main.evaluate(standInExpression(answer));
    try {
      await run();
    } catch (error) {
      await main.evaluate(PUT_BACK_EXPRESSION).catch(() => undefined);
      throw error;
    }
    return (await main.evaluate(PUT_BACK_EXPRESSION)) as string[];
  } finally {
    main.close();
  }
}
