/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The fields of the variables of a ClusterClass in the form that creates a Cluster (SPEC-0024, P5, P6, "The variables"):
// those that the class requires with no default stand open, the others are under "n more variables, not set". What each
// field is comes from `variable-schemas.ts`; its values are shown here and nowhere else (P13).

import { Renderer } from "@freelensapp/extensions";
import { useId, useState } from "react";
import { elementIdOf, FIELD } from "../../common/views/cluster-creation";
import {
  inputFor,
  isVariableSet,
  NOT_SET,
  severalLinesOf,
  textFor,
  withJson,
  withText,
} from "../../common/views/variable-schemas";
import { CREATION_WORDS } from "../../common/views/words";
import { CREATION_IDS, CreationField, Described, useFocusAfter } from "./creation-field";
import styles from "./variable-fields.module.scss";

import type { ReactElement, ReactNode, SyntheticEvent } from "react";

import type { FieldId } from "../../common/views/cluster-creation";
import type { ValueField, VariableField, VariableInput, VariableInputs } from "../../common/views/variable-schemas";
import type { CreationFieldProps, FieldSays } from "./creation-field";

const {
  Component: { Checkbox, DrawerTitle, Input, Select, WithTooltip },
} = Renderer;

export interface VariableFieldsProps {
  readonly fields: readonly VariableField[];
  readonly inputs: VariableInputs;
  readonly change: (inputs: VariableInputs) => void;
  /** What the form and the project say of a field: `FIELD.variable(name, member)`. */
  readonly saysOf: (field: FieldId) => FieldSays;
  readonly onLeave: (field: FieldId) => void;
  /** Whether the closed variables show; a refusal at one of them, or a way to it, opens them. */
  readonly isOpen: boolean;
  readonly setOpen: (isOpen: boolean) => void;
}

export function VariableFields(props: VariableFieldsProps): ReactElement | null {
  const { fields, inputs, change, saysOf, onLeave, isOpen, setOpen } = props;
  const othersId = useId();
  const needed = fields.filter((field) => field.needed);
  const others = fields.filter((field) => !field.needed);
  const set = others.filter((field) => isVariableSet(field, inputs.get(field.name))).length;
  const rowsOf = (some: readonly VariableField[]) =>
    some.map((field) => (
      <VariableRow
        key={field.name}
        field={field}
        input={inputs.get(field.name) ?? NOT_SET}
        change={(input) => change(new Map([...inputs, [field.name, input]]))}
        saysOf={saysOf}
        onLeave={onLeave}
      />
    ));

  if (fields.length === 0) return null;
  return (
    <div className={styles.whole}>
      {needed.length === 0 ? null : <DrawerTitle size="sub-title">{CREATION_WORDS.labels.needed}</DrawerTitle>}
      <p className={styles.inClear}>{CREATION_WORDS.inClear}</p>
      {rowsOf(needed)}
      {others.length === 0 ? null : (
        <>
          <button
            type="button"
            className={styles.textButton}
            data-testid={CREATION_IDS.moreVariables}
            aria-expanded={isOpen}
            aria-controls={othersId}
            onClick={() => setOpen(!isOpen)}
          >
            {set === 0 ? CREATION_WORDS.moreNotSet(others.length) : CREATION_WORDS.moreSet(others.length, set)}
          </button>
          <div id={othersId} hidden={!isOpen} className={styles.others}>
            {isOpen ? rowsOf(others) : null}
          </div>
        </>
      )}
    </div>
  );
}

interface VariableRowProps extends Pick<VariableFieldsProps, "saysOf" | "onLeave"> {
  readonly field: VariableField;
  readonly input: VariableInput;
  readonly change: (input: VariableInput) => void;
}

function VariableRow({ field, input, change, saysOf, onLeave }: VariableRowProps): ReactElement {
  const { name, members = [] } = field;
  const id = FIELD.variable(name);
  // Why an input is JSON: said until something else is typed, as long as the fields of the class cannot hold it.
  const [said, setSaid] = useState<{ readonly input: VariableInput; readonly words: string }>();
  const focusLater = useFocusAfter(elementIdOf(id));
  const read = inputFor(field, input);
  const own = read.asJson ? field.json : field.value;
  const turns = field.value?.form !== "json";
  const words = read.asJson ? CREATION_WORDS.asFields : CREATION_WORDS.asJson;
  // The class can be another by now, whose fields hold what those of the one before could not.
  const isStillSo = said?.input === input && turns && withJson(field, input, false) === input;
  // A field of one line cannot hold a text of several: the variable turns into JSON, whose field has the focus then.
  const takeLines = (typed: VariableInput) => {
    const next = withJson(field, typed, true);

    setSaid({ input: next, words: CREATION_WORDS.severalLines });
    focusLater();
    change(next);
  };

  return (
    <>
      <CreationField
        field={id}
        label={name}
        needed={field.needed}
        hints={hintsOf(own ?? field.json, field.from)}
        says={saysOf(id)}
        onLeave={onLeave}
      >
        {(control) => (
          <>
            <div className={styles.line}>
              <div className={styles.grows}>
                {own !== undefined ? (
                  <ValueControl
                    field={own}
                    control={control}
                    text={read.text}
                    change={(text) => change(withText(read, own, text))}
                    takeLines={(text) => takeLines(withText(read, own, text))}
                  />
                ) : field.needed ? (
                  // It has no box, since the class requires it: its members are always there.
                  <span id={control.id} tabIndex={-1} />
                ) : (
                  <Checkbox
                    {...control}
                    label={CREATION_WORDS.setObject(name)}
                    value={read.isSet}
                    onChange={(isSet: boolean) => change({ ...read, isSet })}
                  />
                )}
              </div>
              {turns ? (
                <button
                  type="button"
                  className={styles.textButton}
                  aria-label={`${name} ${words}`}
                  onClick={() => {
                    const next = withJson(field, input, !input.asJson);

                    if (next === input) setSaid({ input, words: STAYS_JSON });
                    else change(next);
                  }}
                >
                  {words}
                </button>
              ) : null}
            </div>
            <div role="status">{isStillSo ? said.words : null}</div>
          </>
        )}
      </CreationField>
      {own === undefined && isVariableSet(field, input) && members.length > 0 ? (
        <fieldset className={styles.members} aria-label={name}>
          {members.map((member) => (
            <CreationField
              key={member.name}
              field={FIELD.variable(name, member.name)}
              label={member.name}
              needed={member.needed}
              hints={hintsOf(member)}
              says={saysOf(FIELD.variable(name, member.name))}
              onLeave={onLeave}
            >
              {(control) => (
                <ValueControl
                  field={member}
                  control={control}
                  text={textFor(member, read.members.get(member.name))}
                  change={(text) => change(withText(read, member, text, member.name))}
                  takeLines={(text) => takeLines(withText(read, member, text, member.name))}
                />
              )}
            </CreationField>
          ))}
        </fieldset>
      ) : null}
    </>
  );
}

const STAYS_JSON = "It stays JSON: its fields cannot hold this value.";

interface ValueControlProps {
  readonly field: ValueField;
  readonly control: Parameters<CreationFieldProps["children"]>[0];
  readonly text: string;
  readonly change: (text: string) => void;
  /** Takes what a field of one line would hold with a text of several lines, pasted in it or dropped on it. */
  readonly takeLines: (text: string) => void;
}

function ValueControl({ field, control, text, change, takeLines }: ValueControlProps): ReactElement {
  if (field.form === "json") {
    // The host's own field of more lines does not grow with what it holds, nor show that there is more.
    return (
      <textarea
        {...control}
        className={styles.json}
        rows={3}
        spellCheck={false}
        value={text}
        onChange={(event) => change(event.target.value)}
      />
    );
  }
  if (field.form === "choice") {
    const choices = field.choices.map(({ label, json }) => ({ label, value: json }));

    return (
      <Described by={control["aria-describedby"]}>
        <Select
          {...control}
          options={[{ label: CREATION_WORDS.notSet, value: "" }, ...choices]}
          value={text}
          onChange={(option: { value: unknown } | null) => change(String(option?.value ?? ""))}
        />
      </Described>
    );
  }

  // The browser would take the line ends away without a word. Any other text it puts there itself.
  const take = (event: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>, given: DataTransfer) => {
    const lines = field.form === "text" ? severalLinesOf(given.getData("text/plain")) : undefined;

    if (lines === undefined) return;

    const { value, selectionStart, selectionEnd } = event.currentTarget;

    event.preventDefault();
    takeLines([value.slice(0, selectionStart ?? undefined), lines, value.slice(selectionEnd ?? value.length)].join(""));
  };

  // A number is typed as a text: a field of numbers of the browser gives nothing for what is none.
  return (
    <Input
      {...control}
      value={text}
      onChange={(typed: string) => change(typed)}
      onPaste={(event) => take(event, event.clipboardData)}
      onDrop={(event) => take(event, event.dataTransfer)}
      blurOnEnter={false}
    />
  );
}

// What stands under a field. A description is text of the class, with its line ends, and never markup (P5).
function hintsOf(field: ValueField, from?: string): readonly ReactNode[] {
  return [
    ...(from === undefined ? [] : [CREATION_WORDS.fromPatch(from)]),
    ...(field.description === undefined
      ? []
      : [
          <span key="description" className={styles.description}>
            {field.description}
          </span>,
        ]),
    ...(field.example === undefined ? [] : [CREATION_WORDS.suchAs(field.example)]),
    ...field.limits,
    // One that is needed is refused when it is left empty: the class does nothing then.
    ...(field.needed
      ? []
      : [
          <WithTooltip key="not-set" tooltip={field.notSet} expandable={false}>
            {field.notSet}
          </WithTooltip>,
        ]),
    ...(field.why === undefined ? [] : [field.why]),
  ];
}
