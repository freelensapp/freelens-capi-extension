/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import fs from "node:fs";

import type { Frame, Page, Request } from "playwright";

let active: ((entry: Record<string, unknown>) => void) | undefined;

/** Writes a mark of the harness into the trace that is open, if one is. */
export function traceMark(mark: string) {
  active?.({ e: "mark", mark });
}

/**
 * Writes every request of the window and of its frames to a file, one JSON line for its start and one for its end,
 * with the navigations of the frames: a measure of what a load of a frame holds in flight.
 */
export function traceRequests(window: Page, file: string): () => void {
  const ids = new WeakMap<Request, number>();
  const lines: string[] = [];
  let next = 0;
  const flush = () => {
    if (lines.length) {
      fs.appendFileSync(file, `${lines.splice(0).join("\n")}\n`);
    }
  };
  const write = (entry: Record<string, unknown>) => {
    lines.push(JSON.stringify({ t: Date.now(), ...entry }));
    if (lines.length >= 500) {
      flush();
    }
  };
  const onRequest = (request: Request) => {
    const id = next++;
    const url = request.url();
    const parsed = URL.canParse(url) ? new URL(url) : undefined;

    ids.set(request, id);
    write({
      e: "req",
      id,
      host: parsed?.host,
      path: parsed?.pathname.slice(0, 160),
      watch: parsed?.searchParams.has("watch") ?? false,
      type: request.resourceType(),
      nav: request.isNavigationRequest(),
    });
  };
  const onFinished = (request: Request) => write({ e: "fin", id: ids.get(request) });
  const onFailed = (request: Request) => write({ e: "fail", id: ids.get(request), err: request.failure()?.errorText });
  const onNavigated = (frame: Frame) => write({ e: "navigated", url: frame.url().slice(0, 200) });

  active = write;
  write({ e: "start" });
  window.on("request", onRequest);
  window.on("requestfinished", onFinished);
  window.on("requestfailed", onFailed);
  window.on("framenavigated", onNavigated);

  return () => {
    window.off("request", onRequest);
    window.off("requestfinished", onFinished);
    window.off("requestfailed", onFailed);
    window.off("framenavigated", onNavigated);
    write({ e: "stop" });
    active = undefined;
    flush();
  };
}
