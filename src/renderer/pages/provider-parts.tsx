/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the two views of the providers share, the part of the overview and the page (SPEC-0006, P10, P15; SPEC-0016, P4,
// P11): the cell of the controller, a cell of words with its tooltip, a notice of a source over the table, and what they
// read of the store of definitions of the host. Each view gives the test ids of its own.

import { Renderer } from "@freelensapp/extensions";
import { useEffect, useState } from "react";
import { controllerSourceLines, controllerWhy } from "../../common/views/provider-rows";
import { failureOf, TIME } from "../../common/views/read-state";
import { Instant, MarkView } from "../components/marks";
import styles from "./provider-parts.module.scss";

import type { ReactElement } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { ProviderDefinitions, ProviderRow, ProvidersNotice } from "../../common/views/provider-rows";
import type { ReadFailure } from "../../common/views/read-state";

const {
  Component: { LocaleDate, Spinner, WithTooltip },
} = Renderer;

// A notice of a source over the table of the providers (SPEC-0006, P15; SPEC-0016, P11).
export function ProvidersNoticeView({ notice, testId }: { notice: ProvidersNotice; testId: string }) {
  const [before, after] = notice.text.split(TIME);

  return (
    <div className={styles.providersNotice} role="status" data-testid={testId}>
      <div>
        {before}
        {after === undefined ? null : (
          <>
            {notice.at === undefined ? null : <LocaleDate date={new Date(notice.at)} />}
            {after}
          </>
        )}
      </div>
      {notice.messages.map((message, index) => (
        <div key={`${notice.id}-${index}`} className={styles.message}>
          {message}
        </div>
      ))}
      {notice.permission === undefined ? null : <div>{notice.permission}</div>}
    </div>
  );
}

// The column Controller (SPEC-0006, P10; SPEC-0016, P4): Available, or Not available, with the instant since when where
// the status gives one, the reason of a controller that is not available, and the source, a line for each Deployment and
// for each object of the operator, whose namespace tells apart two of one name (SPEC-0016, P1); "Not known", always with
// why.
export function ControllerView({ row, testId }: { row: ProviderRow; testId: string }) {
  const { controller } = row;

  if (controller.state === "pending") return <Spinner />;

  const sources = controllerSourceLines(row).map((line) => <div key={line}>{line}</div>);

  if (controller.state === "not-known") {
    return (
      <MarkView
        mark={{ word: "Not known", tone: "vague" }}
        tooltip={
          <div className={styles.tooltip}>
            <div>{`Not known: ${controllerWhy(controller) ?? ""}`}</div>
            {sources}
          </div>
        }
        data-testid={testId}
      />
    );
  }

  const { availability: given } = controller;
  const word = given.available === true ? "Available" : given.available === false ? "Not available" : "Not known";
  const since = given.since === undefined ? undefined : ({ state: "written", text: given.since } as const);

  return (
    <MarkView
      mark={{
        word,
        tone: given.available === true ? "ok" : given.available === false ? "error" : "vague",
        ...(since === undefined ? {} : { since }),
      }}
      tooltip={
        <div className={styles.tooltip}>
          <div>
            {word}
            {since === undefined ? null : (
              <>
                {", since "}
                <Instant since={since} />
              </>
            )}
            {given.available === false && given.reason !== undefined ? `: ${given.reason}` : null}
          </div>
          {sources}
        </div>
      }
      data-testid={testId}
    />
  );
}

// A cell of words, with its tooltip, a line for each, or the words alone where there is none. With a test id the words
// are in the badge of the host whatever their tooltip, which cuts them with an ellipsis and then shows them whole.
export function Words({
  text,
  tooltip,
  testId,
}: {
  text: ReactElement | string;
  tooltip: string | readonly string[] | undefined;
  testId?: string;
}) {
  const lines = tooltip === undefined ? [] : typeof tooltip === "string" ? [tooltip] : tooltip;

  if (lines.length === 0 && testId === undefined) return <>{text}</>;
  return (
    <WithTooltip
      expandable={false}
      tooltip={lines.length === 0 ? undefined : <div className={styles.tooltip}>{lines.join("\n")}</div>}
      data-testid={testId}
    >
      {text}
    </WithTooltip>
  );
}

// The definitions as the views of the providers read them (SPEC-0006, P10, P15).
export function definitionsOf(): ProviderDefinitions {
  const store = Renderer.K8sApi.crdStore;

  return store.failedLoading
    ? { state: "not-listed" }
    : { state: "read", items: store.items as unknown as KubeObjectData[] };
}

// Whether the cluster serves the kinds of the Cluster API Operator, from the store of definitions, said beside a Cluster
// API that is not installed (SPEC-0006, P15); undefined where the definitions could not be listed.
export function operatorServedWords(): string | undefined {
  const store = Renderer.K8sApi.crdStore;

  if (store.failedLoading) return undefined;
  return store.items.some((definition) => definition.getName().endsWith(".operator.cluster.x-k8s.io"))
    ? "This cluster serves the kinds of the Cluster API Operator."
    : "This cluster serves no kind of the Cluster API Operator.";
}

// What the views of the providers read of the definitions, as one text: whether they could be listed, and the name and
// the version of each.
export function definitionsKey(definitions: ProviderDefinitions): string {
  return definitions.state === "not-listed"
    ? "not-listed"
    : definitions.items
        .map((definition) => {
          const metadata = definition.metadata as { readonly name?: unknown; readonly resourceVersion?: unknown };

          return `${String(metadata?.name ?? "")}@${String(metadata?.resourceVersion ?? "")}`;
        })
        .join(",");
}

// The answer of the cluster to a list of the definitions, while the store of definitions of the host could not list
// them: the store keeps no message, so the view asks once, for one definition, for the message of the answer and
// whether it is a refusal (SPEC-0006, P15). Undefined while the answer has not come, null when the list was answered.
export function useDefinitionsFailure(failed: boolean): ReadFailure | null | undefined {
  const [answer, setAnswer] = useState<ReadFailure | null | undefined>(undefined);

  useEffect(() => {
    if (!failed) return undefined;

    let live = true;

    setAnswer(undefined);
    Renderer.K8sApi.crdApi.list({}, { limit: 1 }).then(
      () => {
        if (live) setAnswer(null);
      },
      (error: unknown) => {
        if (live) setAnswer(failureOf(error));
      },
    );
    return () => {
      live = false;
    };
  }, [failed]);

  return answer;
}
