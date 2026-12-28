/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The name of a Node, of a Machine or of a MachinePool that opens it, in whichever cluster it is, with its line under it
// (SPEC-0023, "Where the control is", "What the line says"): the one control of the three places of a Machine and of a
// MachinePool, and of the section on a Node.
//
// It decides nothing: where to look, what is proved and every word come from `node-search.ts`, the GETs are those of
// `other-cluster-read.ts`, the way to another cluster that of `visits/channel.ts` and the opening in this frame that of
// `visits/open-target.ts`. What is here is the press, one at a time in the whole frame, and its end.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useId, useRef, useState } from "react";
import { detailsAddressOf } from "../../common/views/details-address";
import { searchFor, targetOf, tooltipOf } from "../../common/views/node-search";
import { NODE_WORDS } from "../../common/views/node-words";
import { askOtherCluster } from "../reads/other-cluster-read";
import { sendVisit } from "../visits/channel";
import { openTarget } from "../visits/open-target";
import styles from "./cluster-details.module.scss";
import { TextButton } from "./cluster-details-v1beta2";
import doorStyles from "./node-door.module.scss";

import type { MouseEvent, ReactElement, ReactNode, Ref } from "react";

import type { NodeIdentity } from "../../common/views/node-identity";
import type { DoorLine, FoundIn, SearchFrom } from "../../common/views/node-search";
import type { TargetDoors } from "../visits/open-target";
import type { Opens } from "./cluster-details-v1beta2";

const {
  Component: { Tooltip },
} = Renderer;

/** The test ids that the sessions and the walk of the pass read. */
export const NODE_DOOR = "capi-node-door";
export const NODE_DOOR_LINE = "capi-node-door-line";
export const NODE_DOOR_CONNECT = "capi-node-door-connect";
export const NODE_DOOR_CHOICE = "capi-node-door-choice";

export interface NodeDoorProps {
  /** The name that is drawn. */
  readonly name: string;
  readonly from: SearchFrom;
  /** Opens the details of the Cluster that the advice names, or its node in the tree. */
  readonly openCluster: (namespace: string, name: string) => void;
  /** What the button of that Cluster says that it opens, for the walk of the pass: its details, unless a view says else. */
  readonly opensCluster?: (namespace: string, name: string) => Opens;
  /** The doors of a Machine and of a MachinePool in this frame, for the section on a Node; a Node needs none. */
  readonly doors?: TargetDoors;
  /** The element that holds the name and nothing else, for a control that selects it. */
  readonly nameRef?: Ref<HTMLSpanElement>;
  /** What stands beside the name, over its line. */
  readonly children?: ReactNode;
}

/** The button, or the name as text when it is no DNS name (P9). It sends nothing before a press (P3). */
export function NodeDoor(props: NodeDoorProps): ReactElement {
  const { name, from, nameRef, children } = props;

  if (targetOf(from) === undefined) {
    return (
      <>
        <span ref={nameRef} className={doorStyles.name}>
          {name}
        </span>
        {children}
      </>
    );
  }
  // Another object in the same place is another door: what was looked for the one before it is dropped with it.
  return <Door key={keyOf(from)} {...props} />;
}

function keyOf(from: SearchFrom): string {
  if (from.side === "node") {
    const { name, uid, clusterNamespace, machine, ownerName } = from.node;

    return JSON.stringify([name, uid, clusterNamespace, machine, ownerName]);
  }

  const { kind, namespace, name, node } = from.identity;

  return JSON.stringify([kind, namespace, name, node]);
}

// What is under the name: the lines of the last press, and what it offers after them.
interface Shown {
  readonly lines: readonly DoorLine[];
  // The entry that "Connect and open" connects, with what the arrival compares (P6).
  readonly connect?: FoundIn & { readonly prove: NodeIdentity };
  // The entries of which the user says one (F6).
  readonly choices?: readonly FoundIn[];
}

const NOTHING: Shown = { lines: [] };

const clusterOpens = (namespace: string, name: string): Opens => `cluster:${detailsAddressOf(namespace, name)}`;

// Drops what the last press of the frame began, while it has not ended: a MachinePool has a control for each of its
// Nodes, and a press on another name must not leave two searches that both move the window ("The requests").
let dropCurrent: (() => void) | undefined;

// An observer: the tooltip follows a cluster that connects, or that leaves the catalog.
const Door = observer(
  ({ name, from, openCluster, opensCluster = clusterOpens, doors, nameRef, children }: NodeDoorProps) => {
    const id = useId();
    const button = useRef<HTMLButtonElement>(null);
    // Drops what a press of this control began and that has not ended: with one, a second press does nothing.
    const going = useRef<() => void>(undefined);
    const [busy, setBusy] = useState(false);
    const [shown, setShown] = useState<Shown>(NOTHING);
    const [focused, setFocused] = useState(false);
    const here = Renderer.Catalog.getActiveCluster()?.id ?? "";
    const tooltip = tooltipOf({ from, here, clusters: Renderer.Catalog.getAllClusters() });

    // The close of the details drops what is on its way ("The requests").
    useEffect(() => () => going.current?.(), []);

    // One thing at a time. What it answers once it is dropped says nothing and opens nothing.
    const begin = async (work: (signal: AbortSignal, show: (next: Shown) => void) => Promise<void>) => {
      if (going.current !== undefined) return;

      const controller = new AbortController();
      const { signal } = controller;
      const ended = () => {
        going.current = undefined;
        dropCurrent = undefined;
        setBusy(false);
      };

      dropCurrent?.();
      going.current = dropCurrent = () => {
        controller.abort();
        ended();
        setShown(NOTHING);
      };
      setBusy(true);
      try {
        await work(signal, (next) => {
          if (!signal.aborted) setShown(next);
        });
      } catch (error) {
        // The search ends so when it is dropped, and for nothing else.
        if (!signal.aborted) throw error;
      } finally {
        if (!signal.aborted) ended();
      }
    };

    // The window goes to another cluster through main; in the cluster of the frame, the frame opens it itself (P7).
    const open = async ({ cluster, target }: FoundIn, show: (next: Shown) => void, prove?: NodeIdentity) => {
      if (cluster.id === here) {
        show(NOTHING);
        openTarget(target, doors);
        return;
      }

      const visit = { cluster: cluster.id, target, ...(prove === undefined ? {} : { prove }) };

      try {
        const opened = (await sendVisit(visit)) === "opened";

        show(opened ? NOTHING : { lines: [[NODE_WORDS.notConnectedAnyMore(cluster.name)]] });
      } catch {
        // Main throws for a defect, or when the window does not move: the cluster may well be connected. What a visit
        // says goes in no log ("Safety").
        show({ lines: [[NODE_WORDS.couldNotGo(cluster.name)]] });
      }
    };

    const look = () =>
      begin(async (signal, show) => {
        show(NOTHING);

        // The clusters of the moment of the press, not those of the render.
        const input = { from, here, clusters: Renderer.Catalog.getAllClusters() };
        const end = await searchFor(input, askOtherCluster, signal, (line) => show({ lines: [line] }));

        if (signal.aborted) return;
        if (end.state === "opens") await open(end, show);
        else if (end.state === "to-connect") show({ lines: end.lines, connect: end });
        else if (end.state === "several") show({ lines: end.lines, choices: end.found });
        else show({ lines: end.lines });
      });

    // What the last press offered, taken once: its buttons go at once, so the focus goes back to the name.
    const take = (found: FoundIn, prove?: NodeIdentity) => {
      button.current?.focus();
      return begin(async (_signal, show) => {
        show({ lines: shown.lines });
        await open(found, show, prove);
      });
    };

    // As every button of the details, each keeps its click from what holds it.
    const pressed = (act: () => Promise<void>) => (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      void act();
    };
    const { connect, choices } = shown;

    return (
      <>
        {/* No `data-capi-opens`: it opens nothing of this frame by itself, and the walk of the pass follows those that do. */}
        <button
          type="button"
          id={id}
          ref={button}
          className={`${styles.textButton} ${doorStyles.door}`}
          data-testid={NODE_DOOR}
          aria-describedby={`${id}-what`}
          aria-busy={busy}
          onClick={pressed(look)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          {/* The first `span` of the control is the name alone, as the sessions read it. */}
          <span ref={nameRef} className={doorStyles.name}>
            {name}
          </span>
        </button>
        <span id={`${id}-what`} hidden>
          {tooltip}
        </span>
        {/* The tooltip of the host follows the pointer alone; over the name, it never covers the line under it. */}
        <Tooltip
          targetId={id}
          preferredPositions={"top" as Renderer.Component.TooltipPosition}
          formatters={{ narrow: true }}
          {...(focused ? { visible: true } : {})}
        >
          {tooltip}
        </Tooltip>
        {children}
        <div role="status" data-testid={NODE_DOOR_LINE}>
          {shown.lines.map((line, index) => (
            <div key={index} className={doorStyles.line}>
              {line.map((part, place) =>
                typeof part === "string" ? (
                  part
                ) : (
                  <TextButton
                    key={place}
                    onOpen={() => openCluster(part.cluster.namespace, part.cluster.name)}
                    opens={opensCluster(part.cluster.namespace, part.cluster.name)}
                  >
                    {part.cluster.name}
                  </TextButton>
                ),
              )}
            </div>
          ))}
        </div>
        {connect === undefined ? null : (
          <div className={doorStyles.choices}>
            <button
              type="button"
              className={styles.textButton}
              data-testid={NODE_DOOR_CONNECT}
              onClick={pressed(() => take(connect, connect.prove))}
            >
              {NODE_WORDS.connectAndOpen}
            </button>
          </div>
        )}
        {choices === undefined ? null : (
          <div className={doorStyles.choices}>
            {choices.map((found) => (
              <button
                key={found.cluster.id}
                type="button"
                className={styles.textButton}
                data-testid={NODE_DOOR_CHOICE}
                onClick={pressed(() => take(found))}
              >
                {found.cluster.name}
              </button>
            ))}
          </div>
        )}
      </>
    );
  },
);
