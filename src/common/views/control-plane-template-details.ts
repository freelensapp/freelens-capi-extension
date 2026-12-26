/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a KubeadmControlPlaneTemplate (SPEC-0011, P13, "The details of a
// KubeadmControlPlaneTemplate"), as pure functions of the template that was read. A template has no status and is no
// control plane: a row whose field it does not set reads "not set", never what a control plane does, which its tooltip
// says. The rows of the template of its Machines are those of the kinds with replicas (`replica-sections.ts`; SPEC-0010,
// P2), and its state is that of the status model (SPEC-0003, P16).
//
// The object that was read holds the kubeadm configuration in clear. Nothing here reads it (P4), and no function gives
// the spec of the template, or a part of it, whole: each names the fields that it takes.

import { statusOf } from "../status/index";
import { certificatesThresholdOf } from "./certificates";
import { asWritten } from "./control-plane-rollout";
import { nextChangeOf } from "./next-change";
import { controlPlaneTemplateActivities } from "./node-details";
import { countOf, fieldsOf, textOf } from "./objects";
import { rolloutAfterOf, templateFieldsOf } from "./replica-sections";
import { CONTROL_PLANE_DETAIL_WORDS, CONTROL_PLANE_TEMPLATE_WORDS, MACHINE_DETAIL_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { RowWords } from "./control-plane-rollout";
import type { NodeActivity } from "./node-details";
import type { Fields } from "./objects";
import type { RolloutAfter, TemplateFields } from "./replica-sections";

// A period: a number of seconds, which the component writes as a duration of the host, undefined while unset, with the
// lines of its tooltip.
export interface TemplatePeriod {
  readonly seconds: number | undefined;
  readonly tooltip: readonly string[];
}

// Rollout ("The details of a KubeadmControlPlaneTemplate", 3)
export interface TemplateRollout {
  // The type as written, or "not set".
  readonly strategy: RowWords;
  // "max surge <n>", or "max surge not set" after a type that is set alone; undefined with no type.
  readonly surge: RowWords | undefined;
  // Undefined while unset: no row, as in P12.
  readonly after: RolloutAfter | undefined;
  // The threshold of the certificates, "rolled <n> days before", or "not set".
  readonly threshold: RowWords;
}

// Remediation (4)
export interface TemplateRemediation {
  // As written, or "not set".
  readonly maxRetries: RowWords;
  readonly retryPeriod: TemplatePeriod;
  readonly minHealthyPeriod: TemplatePeriod;
}

// Template (5)
export interface TemplateOfTemplate {
  // The labels and the annotations of `spec.template.metadata` alone, with the rule of the annotations of an object.
  readonly controlPlane: Pick<TemplateFields, "labels" | "annotations" | "heldAnnotations">;
  // `spec.template.spec.machineTemplate`.
  readonly fields: TemplateFields;
  // `spec.template.spec.machineNaming.template` as written; undefined while unset.
  readonly machineNames: string | undefined;
}

export interface ControlPlaneTemplateDetails {
  // The activities that the model gives the template: Deleting, for one that is deleting, and none otherwise.
  readonly activities: readonly NodeActivity[];
  readonly rollout: TemplateRollout;
  readonly remediation: TemplateRemediation;
  readonly template: TemplateOfTemplate;
  // The earliest time after `now` at which the state, or whether the instant of the rollout has passed, changes.
  readonly nextChange: number | undefined;
}

// A row whose field the template does not set, with what a control plane whose spec leaves it unset does.
const notSet = (why: string): RowWords => ({ text: CONTROL_PLANE_TEMPLATE_WORDS.notSet, tooltip: [why] });

// The strategy, its type as written. The webhook of the template sets none, so a type may stand with no surge (P13, 3).
function strategyOf(rollout: Fields | undefined): Pick<TemplateRollout, "strategy" | "surge"> {
  const strategy = fieldsOf(rollout?.strategy);
  const type = textOf(strategy?.type) || undefined;

  if (type === undefined) return { strategy: notSet(CONTROL_PLANE_TEMPLATE_WORDS.strategyUnset), surge: undefined };

  const surge = asWritten(fieldsOf(strategy?.rollingUpdate)?.maxSurge);

  return {
    strategy: { text: type, tooltip: [] },
    surge: {
      text:
        surge === undefined ? CONTROL_PLANE_TEMPLATE_WORDS.maxSurgeNotSet : CONTROL_PLANE_DETAIL_WORDS.maxSurge(surge),
      tooltip: [CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote],
    },
  };
}

function rolloutOf(spec: Fields | undefined, now: number): TemplateRollout {
  // The rule of the threshold of a control plane, on the rollout of the template, which is no object.
  const threshold = certificatesThresholdOf({ spec: { rollout: spec?.rollout } } as unknown as KubeObjectData);

  return {
    ...strategyOf(fieldsOf(spec?.rollout)),
    after: rolloutAfterOf(spec?.rollout, now),
    threshold:
      threshold.state === "days"
        ? { text: MACHINE_DETAIL_WORDS.rolledBefore(threshold.days), tooltip: [] }
        : notSet(CONTROL_PLANE_TEMPLATE_WORDS.thresholdUnset),
  };
}

// The three settings, each on its own: a 0 is a value that is set, with the words of P12.
function remediationOf(spec: Fields | undefined): TemplateRemediation {
  const remediation = fieldsOf(spec?.remediation);
  const maxRetries = asWritten(remediation?.maxRetry);
  const retry = countOf(remediation?.retryPeriodSeconds);
  const minHealthy = countOf(remediation?.minHealthyPeriodSeconds);

  return {
    maxRetries:
      maxRetries === undefined
        ? notSet(CONTROL_PLANE_TEMPLATE_WORDS.maxRetriesUnset)
        : { text: maxRetries, tooltip: [] },
    retryPeriod: {
      seconds: retry,
      tooltip:
        retry === undefined
          ? [CONTROL_PLANE_TEMPLATE_WORDS.retryPeriodUnset]
          : retry === 0
            ? [CONTROL_PLANE_DETAIL_WORDS.retryPeriodNote]
            : [],
    },
    minHealthyPeriod: {
      seconds: minHealthy,
      tooltip: [
        minHealthy === undefined
          ? CONTROL_PLANE_TEMPLATE_WORDS.minHealthyPeriodUnset
          : CONTROL_PLANE_DETAIL_WORDS.minHealthyPeriodNote,
      ],
    },
  };
}

function templateOf(template: Fields | undefined, spec: Fields | undefined): TemplateOfTemplate {
  const { labels, annotations, heldAnnotations } = templateFieldsOf({ metadata: template?.metadata });

  return {
    controlPlane: { labels, annotations, heldAnnotations },
    fields: templateFieldsOf(spec?.machineTemplate),
    machineNames: textOf(fieldsOf(spec?.machineNaming)?.template) || undefined,
  };
}

// Every section of a template at an instant.
export function controlPlaneTemplateDetailsOf(object: KubeObjectData, now: number): ControlPlaneTemplateDetails {
  const template = fieldsOf(fieldsOf(object.spec)?.template);
  const spec = fieldsOf(template?.spec);
  const status = statusOf(object, { now });
  const rollout = rolloutOf(spec, now);

  return {
    activities: controlPlaneTemplateActivities(object, status),
    rollout,
    remediation: remediationOf(spec),
    template: templateOf(template, spec),
    nextChange: nextChangeOf([status, { changesAt: rollout.after?.at }], now),
  };
}
