/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The form that creates a Cluster from a ClusterClass (SPEC-0024, "The form"), which the confirmation of SPEC-0018 shows:
// the fields at the left, the exact object at the right. `createClusterAction` makes the action that the two buttons
// open; what the form computes is in `cluster-creation.ts` and in `variable-schemas.ts`.

import { Renderer } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  addedWorkerOf,
  classChoicesOf,
  classOf,
  clusterBodyOf,
  elementIdOf,
  FIELD,
  fieldPathsOf,
  filledOf,
  hintsOf,
  labelsOf,
  notReadyWordsOf,
  placeCauses,
  problemsOf,
  refusalLinesOf,
  setChoicesOf,
  thenLinesOf,
  unreadLinesOf,
  versionsOf,
  workerClassesOf,
} from "../../common/views/cluster-creation";
import { fieldsOf, metadataOf, textOf, versionOf } from "../../common/views/objects";
import {
  addedValuesOf,
  areVariablesChecked,
  definitionsTextOf,
  topologyVariablesOf,
  variableFieldsOf,
} from "../../common/views/variable-schemas";
import { CREATION_WORDS } from "../../common/views/words";
import { yamlOf } from "../../common/views/yaml-text";
import { CreationReads } from "../reads/creation-reads";
import { openedAction } from "../writes/action-state";
import detailsStyles from "./cluster-details.module.scss";
import styles from "./create-cluster-form.module.scss";
import { CREATION_IDS, CreationField, Described, useFocusAfter } from "./creation-field";
import { VariableFields } from "./variable-fields";

import type { ReactElement, ReactNode } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type {
  ClassAddress,
  CreationFacts,
  CreationInput,
  CreationRead,
  FieldId,
  FieldProblem,
  FilledCreation,
  LabelInput,
  WorkerInput,
} from "../../common/views/cluster-creation";
import type { VariableField } from "../../common/views/variable-schemas";
import type { ObjectCreate, RefusalCause, WriteOutcome } from "../../common/views/write-requests";
import type { Action, ActionAsideProps, ActionFormProps, ActionPlan } from "../writes/action-state";
import type { FieldSays } from "./creation-field";

export { CREATION_IDS } from "./creation-field";

const {
  Component: { Checkbox, CopyToClipboardIcon, DrawerTitle, ErrorBoundary, Input, NamespaceSelect, Select, Spinner },
} = Renderer;

/**
 * The words of the two buttons and of the confirmation. The check of Safety takes a member of the name of a verb that
 * writes for a write, so they are not read from `CREATION_WORDS`.
 */
export const CREATE_CLUSTER = "Create Cluster";

// How long the details of the new Cluster wait for a store to have it, and how often the form looks meanwhile whether the
// user is still there (SPEC-0024, "After it").
const HELD_WITHIN = 5000;
const LOOKED_EVERY = 100;

const TARGET = { group: "cluster.x-k8s.io", version: "v1beta2", resource: "clusters", kind: "Cluster" } as const;

const NOTHING: CreationRead = { items: [], isLoading: false, unread: [] };

// The words of the rows, which the table "The fields" does not name.
const ROW_WORDS = {
  choose: "Choose",
  workerName: "Name",
  workerClass: "Class",
  workerReplicas: "Machines",
  labelKey: "Key",
  labelValue: "Value",
  addLabel: "Add a label",
  takeAway: "Remove",
  removeWorkers: (name: string) => `Remove the workers ${name}`,
  removeLabel: (key: string) => `Remove the label ${key}`,
} as const;

const ADD_WORKERS = elementIdOf("add-workers");
const ADD_LABEL = elementIdOf("add-label");

export interface CreationStart {
  /** The class whose details it was opened from. */
  readonly clusterClass?: ClassAddress;
  /** The namespace that the page shows, when it is one. */
  readonly namespace?: string;
  /** Opens the details of the new Cluster on the page of the Clusters. */
  readonly openCluster: (namespace: string, name: string) => void;
}

/** What the form, the pane and the plan have in common for an input, read from the stores as they render. */
interface CreationView {
  readonly facts: CreationFacts;
  readonly filled: FilledCreation;
  readonly clusterClass: KubeObjectData | undefined;
  readonly fields: readonly VariableField[];
  readonly problems: readonly FieldProblem[];
  /** The words in the place of the form, when there is no class to create from. */
  readonly noForm: readonly string[] | undefined;
}

/** One opening of the form: its reads, and what its pane saw. */
class Creation {
  readonly reads = new CreationReads();
  readonly #opened: CreationFacts["opened"];
  // The input whose dry run passed: the plan says so (SPEC-0024, "What happens then"), and only the pane has the answer.
  readonly #passed = observable.box<CreationInput | undefined>(undefined, { deep: false });
  #chosen: { readonly namespace: string; readonly classRef: ClassAddress } | undefined;
  // The class at the last change of the input.
  #seen:
    | { readonly input: CreationInput; readonly address: string | undefined; readonly generation: unknown }
    | undefined;

  constructor({ clusterClass, namespace }: CreationStart) {
    this.#opened = { clusterClass, namespace };
  }

  viewOf(input: CreationInput): CreationView {
    const facts: CreationFacts = {
      opened: this.#opened,
      clusterClasses: this.reads.clusterClasses(),
      clusters: this.reads.clusters(),
      clusterResourceSets: this.reads.clusterResourceSets(),
    };
    const filled = this.#filledOf(input, facts);
    const clusterClass = classOf(facts, filled.classRef);
    const fields = clusterClass === undefined ? [] : variableFieldsOf(clusterClass);
    const { items, isLoading } = facts.clusterClasses;
    const unread = unreadClassesOf(facts, filled.namespace);

    return {
      facts,
      filled,
      clusterClass,
      fields,
      problems: problemsOf(filled, facts, fields),
      noForm: isLoading || items.length > 0 ? undefined : unread.length > 0 ? unread : [CREATION_WORDS.noClass],
    };
  }

  // The class that the form chose, the only one that was ready, stays chosen in its namespace when it is not ready for a
  // moment or is no more the only one: its variables would leave the form under the hands of the user (P4).
  #filledOf(input: CreationInput, facts: CreationFacts): FilledCreation {
    const filled = filledOf(input, facts);
    const chosen = this.#chosen;

    if (input.classRef !== undefined || facts.clusterClasses.isLoading) return filled;
    if (filled.classRef !== undefined) {
      this.#chosen = { namespace: filled.namespace, classRef: filled.classRef };
      return filled;
    }
    return chosen?.namespace === filled.namespace ? filledOf({ ...input, classRef: chosen.classRef }, facts) : filled;
  }

  passed(input: CreationInput): boolean {
    return this.#passed.get() === input;
  }

  setPassed(input: CreationInput | undefined): void {
    runInAction(() => this.#passed.set(input));
  }

  /** Whether the class changed since the last change of the input (SPEC-0024, "Class changed"). */
  hasClassChanged(input: CreationInput, { clusterClass, filled: { classRef } }: CreationView): boolean {
    const address = classRef === undefined ? undefined : classValueOf(classRef);
    const generation = clusterClass === undefined ? undefined : metadataOf(clusterClass)?.generation;
    const seen = this.#seen;

    // One that was still to load, or that the form filled in the place of another, is the first one.
    if (seen?.input !== input || (address !== undefined && address !== seen.address)) {
      this.#seen = { input, address, generation };
      return false;
    }
    return generation !== undefined && generation !== seen.generation;
  }
}

/** The action of "Create Cluster", with reads of its own (P1, P2). */
export function createClusterAction(start: CreationStart): Action<CreationInput> {
  const creation = new Creation(start);
  const { reads } = creation;

  return {
    title: CREATE_CLUSTER,
    object: (input) => {
      const { namespace, name } = creation.viewOf(input).filled;

      return { kind: TARGET.kind, namespace, name, cluster: undefined };
    },
    initial: {},
    guarded: true,
    quiet: true,
    opened: (signal) => reads.start(signal),
    stored: ({ namespace, name }) => reads.held(namespace, name),
    // Never with no namespace: it reads as denied to who may create in one (P14).
    asks: (input) => {
      const { namespace } = creation.viewOf(input).filled;
      const { group, resource } = TARGET;

      return namespace === "" ? undefined : { verb: "create", target: { group, resource, namespace } };
    },
    accepted: (_outcome, { target: { namespace, name } }) => {
      const address = window.location.href;
      let isElsewhere = false;
      // The user is elsewhere once the address changed or another action opened, and stays so when they come back ("After
      // it"): the Cluster that they create next opens by itself.
      const look = () => {
        isElsewhere ||= openedAction() !== undefined || window.location.href !== address;
      };
      const looking = setInterval(look, LOOKED_EVERY);
      const open = () => {
        clearInterval(looking);
        look();
        if (!isElsewhere) start.openCluster(namespace, name);
      };

      void reads.whenHeld(namespace, name, HELD_WITHIN).then(open, open);
    },
    plan: (input) => planOf(creation, input),
    Form: observer((props: ActionFormProps<CreationInput>) => {
      const { clusterClass } = creation.viewOf(props.input);

      return (
        <ErrorBoundary resetKey={clusterClass === undefined ? "" : versionOf(clusterClass)}>
          <CreationForm creation={creation} {...props} />
        </ErrorBoundary>
      );
    }),
    Aside: observer((props: ActionAsideProps<CreationInput>) => {
      const changes = useChangesOf(props.input);

      return (
        <ErrorBoundary resetKey={String(changes)}>
          <ObjectPane creation={creation} {...props} />
        </ErrorBoundary>
      );
    }),
  };
}

function planOf(creation: Creation, input: CreationInput): ActionPlan {
  const view = creation.viewOf(input);
  const { facts, filled, clusterClass, fields, problems, noForm } = view;
  const address = `${filled.namespace}/${filled.name}`;
  const words = {
    confirm: CREATE_CLUSTER,
    accepted: CREATION_WORDS.asked(address),
    acceptedLate: CREATION_WORDS.asked(address),
    afterDenial: CREATION_WORDS.copyIt,
  };

  // Its words stand in the place of the form and nowhere else: with nothing to write the button is off without any.
  if (noForm !== undefined) return { ...words, writes: [], then: [], others: [], notUndone: [] };

  const missing = problems.filter(({ isMissing }) => isMissing);
  const notReady = notReadyWordsOf(clusterClass);
  const request: ObjectCreate | undefined =
    problems.length > 0
      ? undefined
      : {
          verb: "create",
          target: { ...TARGET, namespace: filled.namespace, name: filled.name },
          body: clusterBodyOf(filled, facts, fields),
        };

  return {
    ...words,
    ...(notReady === undefined ? {} : { notReady }),
    ...(missing.length === 0
      ? {}
      : { missing: missing.map(({ field, label }) => ({ label, fieldId: elementIdOf(field) })) }),
    ...(problems.length > missing.length ? { problem: CREATION_WORDS.refusedByForm } : {}),
    ...(creation.hasClassChanged(input, view) ? { notice: CREATION_WORDS.classChanged } : {}),
    writes: request === undefined ? [] : [request],
    // The same body as the request (P8), and none for a class that would not check it (P4).
    ...(request === undefined || notReady !== undefined
      ? {}
      : { check: request, checkOf: checkedClassOf(clusterClass) }),
    checkWords: CREATION_WORDS.check,
    unchecked: {
      is: ({ spec }) =>
        clusterClass !== undefined &&
        !areVariablesChecked(clusterClass, topologyVariablesOf(fields, filled.variableInputs), spec),
      words: CREATION_WORDS.unchecked,
      accepted: CREATION_WORDS.notChecked(address),
    },
    refusalLines: (causes) =>
      refusalLinesOf(placeCauses(causes, fieldPathsOf(filled, fields)), labelsOf(filled, fields)),
    then: thenLinesOf(filled, creation.passed(input)),
    others: [],
    notUndone: [CREATION_WORDS.notUndone],
  };
}

// What the project checks the variables against: with another one the check goes again, though the body is the same (P4).
function checkedClassOf(clusterClass: KubeObjectData | undefined): string {
  const metadata = clusterClass === undefined ? undefined : metadataOf(clusterClass);

  return JSON.stringify([metadata?.uid, metadata?.generation, definitionsTextOf(clusterClass)]);
}

function classValueOf({ namespace, name }: ClassAddress): string {
  return `${namespace}/${name}`;
}

// Each read is said where it is missed ("What a restricted identity sees").
function unreadClassesOf(facts: CreationFacts, namespace: string): readonly string[] {
  return unreadLinesOf({ ...facts, clusterResourceSets: NOTHING }, namespace);
}

function unreadSetsOf(facts: CreationFacts, namespace: string): readonly string[] {
  return unreadLinesOf({ ...facts, clusterClasses: NOTHING }, namespace);
}

function useChangesOf(input: CreationInput): number {
  const seen = useRef({ input, changes: 0 });

  if (seen.current.input !== input) seen.current = { input, changes: seen.current.changes + 1 };
  return seen.current.changes;
}

// The fields

interface CreationFormProps extends ActionFormProps<CreationInput> {
  readonly creation: Creation;
}

// What each part of the form draws its rows with.
interface RowsProps {
  readonly view: CreationView;
  readonly hintsAt: (field: FieldId) => readonly string[];
  readonly saysOf: (field: FieldId) => FieldSays;
  readonly onLeave: (field: FieldId) => void;
  /** Sets some members of the input: every other stays as typed. */
  readonly set: (part: CreationInput) => void;
}

const CreationForm = observer(({ creation, input: given, change, causes = NO_CAUSES }: CreationFormProps) => {
  // The input of the dialog comes through the boundary of the host, which draws what it holds one commit late: a field
  // that waited for it would lose the place of the caret at each key. Nothing else changes the input.
  const [input, setInput] = useState(given);
  // What the user left: only from there on is a missing value said ("What the form refuses").
  const [left, setLeft] = useState<ReadonlySet<FieldId>>(new Set());
  const view = creation.viewOf(input);
  const { facts, filled, fields, problems, noForm } = view;
  const { namespace } = filled;
  const placed = placeCauses(causes, fieldPathsOf(filled, fields));
  const hints = hintsOf(filled, facts);
  const optional = new Set(
    fields
      .filter(({ needed }) => !needed)
      .flatMap(({ name, members = [] }) => [
        FIELD.variable(name),
        ...members.map((member) => FIELD.variable(name, member.name)),
      ]),
  );
  const inVariables = usePart((field) => optional.has(field), problems, placed.atFields, causes);
  const inNetwork = usePart((field) => NETWORK_FIELDS.has(field), problems, placed.atFields, causes);

  useEffect(() => creation.reads.follow(namespace === "" ? undefined : namespace), [creation, namespace]);

  if (noForm !== undefined) {
    return (
      <div className={styles.form} data-testid={CREATION_IDS.form}>
        <Notes lines={noForm} />
      </div>
    );
  }

  const rows: RowsProps = {
    view,
    hintsAt: (field) => hints.get(field) ?? [],
    saysOf: (field) => {
      const problem = problems.find((one) => one.field === field);

      return {
        ...(problem === undefined || (problem.isMissing && !left.has(field)) ? {} : { problem: problem.words }),
        refusals: placed.atFields.get(field) ?? [],
      };
    },
    onLeave: (field) => setLeft((fieldsLeft) => (fieldsLeft.has(field) ? fieldsLeft : new Set([...fieldsLeft, field]))),
    set: (part) => {
      const next = { ...input, ...part };

      setInput(next);
      change(next);
    },
  };

  return (
    <div className={styles.form} data-testid={CREATION_IDS.form}>
      <PlaceFields {...rows} />
      <WorkerFields {...rows} />
      <VariableFields
        fields={fields}
        inputs={filled.variableInputs}
        change={(variableInputs) => rows.set({ variableInputs })}
        saysOf={rows.saysOf}
        onLeave={rows.onLeave}
        isOpen={inVariables.isOpen}
        setOpen={inVariables.setOpen}
      />
      <LabelFields {...rows} />
      <NetworkFields {...rows} {...inNetwork} />
    </div>
  );
});

const NO_CAUSES: readonly RefusalCause[] = [];

interface PartState {
  readonly isOpen: boolean;
  readonly setOpen: (isOpen: boolean) => void;
}

// A part that is closed at first. A field in it that the form or the project refuses opens it, once for each answer and
// for each such field, and the user can close it again ("Where a refusal goes"); but not over a field that is still to
// fill in, whose name over the buttons goes there.
function usePart(
  holds: (field: FieldId) => boolean,
  problems: readonly FieldProblem[],
  refused: ReadonlyMap<FieldId, readonly string[]>,
  causes: readonly RefusalCause[],
): PartState {
  const [isOpen, setOpen] = useState(false);
  const inside = problems.filter(({ field }) => holds(field));
  const isRefused = [...refused.keys()].some(holds);
  const isMissing = inside.some((problem) => problem.isMissing);
  const fields = inside.map(({ field }) => field).join(" ");

  useEffect(() => {
    if (isRefused) setOpen(true);
  }, [causes, isRefused]);

  useEffect(() => {
    if (fields !== "") setOpen(true);
  }, [fields]);

  return { isOpen, setOpen: (open) => setOpen(open || isMissing) };
}

function Notes({ lines }: { lines: readonly ReactNode[] }): ReactElement[] {
  return lines.map((line, index) => (
    <p key={index} className={styles.note}>
      {line}
    </p>
  ));
}

interface Choice {
  readonly value: string;
  readonly label: string;
}

/** The choice of the host among texts: it compares its value with `===`, and none of its options is no choice. */
function TextChoice({
  options,
  value,
  onChoose,
  ...control
}: {
  options: readonly (Choice | { readonly label: string; readonly options: readonly Choice[] })[];
  value: string;
  onChoose: (value: string) => void;
  id: string;
  isDisabled?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  return (
    <Described by={control["aria-describedby"]}>
      <Select
        placeholder={ROW_WORDS.choose}
        {...control}
        options={[...options]}
        value={value}
        onChange={(option: unknown) => onChoose(textOf(fieldsOf(option)?.value) ?? "")}
      />
    </Described>
  );
}

function PlaceFields({ view, hintsAt, saysOf, onLeave, set }: RowsProps) {
  const { facts, filled, clusterClass } = view;
  const { labels } = CREATION_WORDS;
  const { isLoading } = facts.clusterClasses;
  const classes = classChoicesOf(facts, filled.namespace);
  const versions = versionsOf(clusterClass);
  // One that was typed before the class had a list, or for another, is still what the form holds.
  const listed = filled.version === "" || versions.includes(filled.version) ? versions : [...versions, filled.version];
  const row = (field: FieldId) => ({ field, hints: hintsAt(field), says: saysOf(field), onLeave });

  return (
    <>
      <CreationField {...row(FIELD.name)} label={labels.name} needed>
        {(control) => (
          <Input
            {...control}
            // The boundary of the host draws the form after the dialog gave the focus.
            autoFocus
            value={filled.name}
            onChange={(name) => set({ name })}
            blurOnEnter={false}
          />
        )}
      </CreationField>
      <CreationField {...row(FIELD.namespace)} label={labels.namespace} needed>
        {(control) => (
          <Described by={control["aria-describedby"]}>
            <NamespaceSelect
              {...control}
              placeholder={ROW_WORDS.choose}
              value={filled.namespace === "" ? null : filled.namespace}
              onChange={(option: unknown) => set({ namespace: textOf(fieldsOf(option)?.value) ?? "" })}
            />
          </Described>
        )}
      </CreationField>
      <CreationField
        {...row(FIELD.clusterClass)}
        label={labels.clusterClass}
        needed
        hints={[...hintsAt(FIELD.clusterClass), ...unreadClassesOf(facts, filled.namespace)]}
      >
        {(control) => (
          <>
            <TextChoice
              {...control}
              options={classes.map(({ address, isReady, isOfNamespace }) => ({
                value: classValueOf(address),
                label: `${isOfNamespace ? address.name : classValueOf(address)}${isReady ? "" : ` (${CREATION_WORDS.notReadyMark})`}`,
              }))}
              value={filled.classRef === undefined ? "" : classValueOf(filled.classRef)}
              onChoose={(value) => {
                const chosen = classes.find(({ address }) => classValueOf(address) === value);

                if (chosen !== undefined) set({ classRef: chosen.address });
              }}
            />
            {isLoading ? <Spinner /> : null}
          </>
        )}
      </CreationField>
      <CreationField {...row(FIELD.version)} label={labels.version} needed>
        {(control) =>
          versions.length > 0 ? (
            <TextChoice
              {...control}
              options={listed.map((version) => ({ value: version, label: version }))}
              value={filled.version}
              onChoose={(version) => set({ version })}
            />
          ) : (
            <Input {...control} value={filled.version} onChange={(version) => set({ version })} blurOnEnter={false} />
          )
        }
      </CreationField>
      <CreationField {...row(FIELD.controlPlane)} label={labels.controlPlane}>
        {(control) => (
          <Input
            {...control}
            // A field of numbers gives "" for what is no number, which would read as left empty.
            inputMode="numeric"
            value={filled.controlPlane}
            onChange={(controlPlane) => set({ controlPlane })}
            blurOnEnter={false}
          />
        )}
      </CreationField>
    </>
  );
}

const WORKER_KINDS = ["MachineDeployment", "MachinePool"] as const;

function WorkerFields({ view, hintsAt, saysOf, onLeave, set }: RowsProps) {
  const { filled, clusterClass } = view;
  const { workers } = filled;
  const classes = workerClassesOf(clusterClass);
  const removed = useFocusAfter(ADD_WORKERS);
  const change = (id: number, part: Partial<WorkerInput>) =>
    set({ workers: workers.map((worker) => (worker.id === id ? { ...worker, ...part } : worker)) });
  const row = (field: FieldId) => ({ field, hints: hintsAt(field), says: saysOf(field), onLeave });

  return (
    <>
      <DrawerTitle size="sub-title">{CREATION_WORDS.labels.workers}</DrawerTitle>
      {workers.length === 0 ? <Notes lines={[CREATION_WORDS.noWorkers]} /> : null}
      {workers.map((worker) => {
        const { id, kind, name, replicas } = worker;
        const ofKind = classes.filter((choice) => choice.kind === kind);
        const isAutoscaled = ofKind.some((choice) => choice.class === worker.class && choice.isAutoscaled);

        return (
          <fieldset key={id} className={styles.item} aria-label={`${kind} ${name}`}>
            <CreationField {...row(FIELD.worker(id, "name"))} label={ROW_WORDS.workerName}>
              {(control) => (
                <Input {...control} value={name} onChange={(text) => change(id, { name: text })} blurOnEnter={false} />
              )}
            </CreationField>
            <CreationField {...row(FIELD.worker(id, "class"))} label={ROW_WORDS.workerClass}>
              {(control) => (
                <TextChoice
                  {...control}
                  options={ofKind.map((choice) => ({ value: choice.class, label: choice.class }))}
                  value={worker.class}
                  onChoose={(chosen) => change(id, { class: chosen })}
                />
              )}
            </CreationField>
            <CreationField {...row(FIELD.worker(id, "replicas"))} label={ROW_WORDS.workerReplicas}>
              {(control) => (
                <Input
                  {...control}
                  inputMode="numeric"
                  value={replicas}
                  disabled={isAutoscaled}
                  onChange={(text) => change(id, { replicas: text })}
                  blurOnEnter={false}
                />
              )}
            </CreationField>
            <RemoveButton
              label={ROW_WORDS.removeWorkers(name)}
              onPress={() => {
                removed();
                set({ workers: workers.filter((other) => other.id !== id) });
              }}
            />
          </fieldset>
        );
      })}
      <div className={styles.control}>
        <TextChoice
          id={ADD_WORKERS}
          aria-label={CREATION_WORDS.addWorkers}
          placeholder={CREATION_WORDS.addWorkers}
          options={WORKER_KINDS.map((kind) => ({
            label: kind,
            options: classes
              .filter((choice) => choice.kind === kind)
              .map((choice) => ({ value: `${kind}/${choice.class}`, label: choice.class })),
          })).filter(({ options }) => options.length > 0)}
          value=""
          onChoose={(value) => {
            const chosen = classes.find((choice) => `${choice.kind}/${choice.class}` === value);

            if (chosen !== undefined) set({ workers: [...workers, addedWorkerOf(chosen, workers)] });
          }}
        />
      </div>
    </>
  );
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <button
      type="button"
      className={`${detailsStyles.textButton} ${styles.rowButton}`}
      aria-label={label}
      onClick={onPress}
    >
      {ROW_WORDS.takeAway}
    </button>
  );
}

function LabelFields({ view, hintsAt, saysOf, onLeave, set }: RowsProps) {
  const { facts, filled } = view;
  const { namespace, sets, labels } = filled;
  const choices = setChoicesOf(facts, filled);
  const removed = useFocusAfter(ADD_LABEL);
  const row = (field: FieldId) => ({ field, hints: hintsAt(field), says: saysOf(field), onLeave });
  const change = (id: number, part: Partial<LabelInput>) =>
    set({ labels: labels.map((label) => (label.id === id ? { ...label, ...part } : label)) });
  const { refusals } = saysOf(FIELD.labels);

  return (
    <>
      <DrawerTitle size="sub-title">{CREATION_WORDS.labels.addOns}</DrawerTitle>
      <Notes lines={[...hintsAt(FIELD.labels), ...unreadSetsOf(facts, namespace)]} />
      {refusals.map((words) => (
        <div key={words} className={styles.refused} data-testid={CREATION_IDS.refusal}>
          {words}
        </div>
      ))}
      {choices.map(({ name, labels: pairs, selector }) => {
        // Its selector has no box to tick: its text says what to write.
        if (pairs === undefined) return <Notes key={name} lines={[`${name}: ${selector}`]} />;

        const hints = hintsAt(FIELD.set(name));
        const hintsId = `${elementIdOf(FIELD.set(name))}-hints`;

        return (
          <div key={name} className={styles.control}>
            <Checkbox
              aria-describedby={hints.length === 0 ? undefined : hintsId}
              label={`${name}: ${Object.entries(pairs)
                .map(([key, value]) => `${key}=${value}`)
                .join(", ")}`}
              value={sets.includes(name)}
              onChange={(isOn: boolean) =>
                set({ sets: isOn ? [...sets, name] : sets.filter((other) => other !== name) })
              }
            />
            {hints.length === 0 ? null : (
              <div id={hintsId} className={styles.hints}>
                <Notes lines={hints} />
              </div>
            )}
          </div>
        );
      })}
      {labels.map(({ id, key, value }) => (
        <fieldset key={id} className={styles.item} aria-label={`${ROW_WORDS.labelKey} ${key}`}>
          <CreationField {...row(FIELD.label(id, "key"))} label={ROW_WORDS.labelKey}>
            {(control) => (
              <Input {...control} value={key} onChange={(text) => change(id, { key: text })} blurOnEnter={false} />
            )}
          </CreationField>
          <CreationField {...row(FIELD.label(id, "value"))} label={ROW_WORDS.labelValue}>
            {(control) => (
              <Input {...control} value={value} onChange={(text) => change(id, { value: text })} blurOnEnter={false} />
            )}
          </CreationField>
          <RemoveButton
            label={ROW_WORDS.removeLabel(key)}
            onPress={() => {
              removed();
              set({ labels: labels.filter((other) => other.id !== id) });
            }}
          />
        </fieldset>
      ))}
      <div>
        <button
          type="button"
          id={ADD_LABEL}
          className={detailsStyles.textButton}
          onClick={() =>
            set({ labels: [...labels, { id: Math.max(-1, ...labels.map(({ id }) => id)) + 1, key: "", value: "" }] })
          }
        >
          {ROW_WORDS.addLabel}
        </button>
      </div>
    </>
  );
}

const NETWORK_FIELDS: ReadonlySet<FieldId> = new Set([FIELD.pods, FIELD.services, FIELD.serviceDomain]);

function NetworkFields({ view: { filled }, hintsAt, saysOf, onLeave, set, isOpen, setOpen }: RowsProps & PartState) {
  const id = useId();
  const { labels } = CREATION_WORDS;

  return (
    <>
      <div>
        <button
          type="button"
          className={detailsStyles.textButton}
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => setOpen(!isOpen)}
        >
          {labels.network}
        </button>
      </div>
      <div id={id} className={styles.form} hidden={!isOpen}>
        {isOpen ? (
          <>
            <Notes lines={[CREATION_WORDS.networkEmpty]} />
            {(["pods", "services", "serviceDomain"] as const).map((member) => {
              const field = FIELD[member];

              return (
                <CreationField
                  key={member}
                  field={field}
                  label={labels[member]}
                  hints={hintsAt(field)}
                  says={saysOf(field)}
                  onLeave={onLeave}
                >
                  {(control) => (
                    <Input
                      {...control}
                      value={filled[member]}
                      onChange={(text) => set({ [member]: text })}
                      blurOnEnter={false}
                    />
                  )}
                </CreationField>
              );
            })}
          </>
        ) : null}
      </div>
    </>
  );
}

// The pane of the object

// The object of the request, which is the body and nothing else (P2), and under it what the dry run adds (P8). While
// something is still to fill in, its member is not there (`clusterBodyOf`).
const ObjectPane = observer(
  ({ creation, input, checked }: ActionAsideProps<CreationInput> & { readonly creation: Creation }) => {
    const { facts, filled, clusterClass, fields, noForm } = creation.viewOf(input);
    const answer = answerOf(checked);
    const sent = topologyVariablesOf(fields, filled.variableInputs);
    const isPassed =
      answer !== undefined && clusterClass !== undefined && areVariablesChecked(clusterClass, sent, answer.spec);

    useEffect(() => creation.setPassed(isPassed ? input : undefined), [creation, input, isPassed]);

    // With no class chosen yet it shows what there is (P2).
    if (noForm !== undefined) return null;

    const text = yamlOf(clusterBodyOf(filled, facts, fields));
    const added = answer === undefined ? [] : addedValuesOf(sent, answer.spec);

    return (
      <div className={styles.pane} data-testid={CREATION_IDS.object}>
        <div className={styles.head}>
          <DrawerTitle size="sub-title">{CREATION_WORDS.written}</DrawerTitle>
          <CopyToClipboardIcon getText={() => text} />
        </div>
        {/* It takes the focus, so that the keyboard scrolls it. */}
        <pre
          className={styles.yaml}
          role="region"
          aria-label={CREATION_WORDS.written}
          tabIndex={0}
          data-testid={CREATION_IDS.yaml}
        >
          {text}
        </pre>
        {added.length === 0 ? null : (
          <div data-testid={CREATION_IDS.added}>
            <DrawerTitle size="sub-title">{CREATION_WORDS.adds}</DrawerTitle>
            <ul className={styles.added}>
              {added.map(({ label, text: value }) => (
                <li key={label}>{`${label}: ${value}`}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  },
);

function answerOf(outcome: WriteOutcome | undefined): { readonly spec: unknown } | undefined {
  return outcome?.state === "accepted" ? outcome.answer : undefined;
}
