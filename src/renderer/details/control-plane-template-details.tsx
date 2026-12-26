/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a KubeadmControlPlaneTemplate (SPEC-0011, P13), over the data of
// `src/common/views/control-plane-template-details.ts`: Status, with the words that the kind has none and Deleting for a
// template that is deleting; Rollout; Remediation; and Template. The metadata, the state of the read and the events are
// of the drawer (`control-plane-template-details-drawer.tsx`). No mark of state is derived here (SPEC-0003, "How a view
// uses it"), and nothing of the kubeadm configuration is drawn: one row says that it is not shown (P4).

import { Renderer } from "@freelensapp/extensions";
import { templateRows } from "../../common/views/replica-sections";
import { CONTROL_PLANE_DETAIL_WORDS, CONTROL_PLANE_TEMPLATE_WORDS } from "../../common/views/words";
import { Instant } from "../components/marks";
import styles from "./cluster-details.module.scss";
import { Section } from "./cluster-details-v1beta2";
import { NO_LINKS } from "./kind-details-drawer";
import { ActivityRow } from "./node-status";
import { duration } from "./reference-sections";
import { TemplateSectionView, Words } from "./replica-sections";

import type { ReactElement } from "react";

import type {
  ControlPlaneTemplateDetails,
  TemplateOfTemplate,
  TemplatePeriod,
  TemplateRemediation,
  TemplateRollout,
} from "../../common/views/control-plane-template-details";
import type { NodeActivity } from "../../common/views/node-details";
import type { TemplateRow } from "../../common/views/replica-sections";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

const WORDS = CONTROL_PLANE_TEMPLATE_WORDS;
// The words of the rows that a control plane has too (P12).
const PLANE_WORDS = CONTROL_PLANE_DETAIL_WORDS;

// What begins the test ids of the details of a template.
export const TEST_IDS = "capi-template-details";

export interface ControlPlaneTemplateSectionsProps {
  readonly details: ControlPlaneTemplateDetails;
  // The version of the template, by which the error boundary of each section draws it again.
  readonly resetKey: string;
}

// Status (2)

// The activity of a template that is deleting, as the section Status of every kind draws it (SPEC-0003, P16), and that
// the kind has no status.
function StatusView({ activities }: { activities: readonly NodeActivity[] }) {
  return (
    <div data-testid={`${TEST_IDS}-section-status`}>
      <DrawerTitle>Status</DrawerTitle>
      {activities.length === 0 ? null : (
        <DrawerItem name="Activity" data-testid={`${TEST_IDS}-status-activity`}>
          {activities.map((activity) => (
            <ActivityRow key={activity.name} activity={activity} links={NO_LINKS} />
          ))}
        </DrawerItem>
      )}
      <p className={styles.remark} data-testid={`${TEST_IDS}-no-status`}>
        {WORDS.noStatus}
      </p>
    </div>
  );
}

// Rollout (3)

function RolloutView({ rollout: { strategy, surge, after, threshold } }: { rollout: TemplateRollout }) {
  return (
    <div data-testid={`${TEST_IDS}-section-rollout`}>
      <DrawerTitle>Rollout</DrawerTitle>
      <DrawerItem name={PLANE_WORDS.strategy} data-testid={`${TEST_IDS}-rollout-strategy`}>
        <Words text={strategy.text} lines={strategy.tooltip} />
        {surge === undefined ? null : (
          <>
            {", "}
            <Words text={surge.text} lines={surge.tooltip} />
          </>
        )}
      </DrawerItem>
      {after === undefined ? null : (
        <DrawerItem name={PLANE_WORDS.rolloutAfter} data-testid={`${TEST_IDS}-rollout-after`}>
          <Words
            text={
              <>
                <Instant since={after.time} />
                {after.passed ? `, ${PLANE_WORDS.passed}` : ""}
              </>
            }
            lines={[PLANE_WORDS.rolloutAfterNote]}
          />
        </DrawerItem>
      )}
      <DrawerItem name={WORDS.threshold} data-testid={`${TEST_IDS}-rollout-threshold`}>
        <Words text={threshold.text} lines={threshold.tooltip} />
      </DrawerItem>
    </div>
  );
}

// Remediation (4)

function PeriodItem({ name, id, period }: { name: string; id: string; period: TemplatePeriod }) {
  return (
    <DrawerItem name={name} data-testid={`${TEST_IDS}-remediation-${id}`}>
      <Words
        text={period.seconds === undefined ? WORDS.notSet : duration(period.seconds * 1000)}
        lines={period.tooltip}
      />
    </DrawerItem>
  );
}

function RemediationView({
  remediation: { maxRetries, retryPeriod, minHealthyPeriod },
}: {
  remediation: TemplateRemediation;
}) {
  return (
    <div data-testid={`${TEST_IDS}-section-remediation`}>
      <DrawerTitle>Remediation</DrawerTitle>
      <DrawerItem name={PLANE_WORDS.maxRetries} data-testid={`${TEST_IDS}-remediation-max-retries`}>
        <Words text={maxRetries.text} lines={maxRetries.tooltip} />
      </DrawerItem>
      <PeriodItem name={PLANE_WORDS.retryPeriod} id="retry-period" period={retryPeriod} />
      <PeriodItem name={PLANE_WORDS.minHealthyPeriod} id="min-healthy-period" period={minHealthyPeriod} />
    </div>
  );
}

// Template (5)

// The labels and the annotations of `spec.template.metadata`, in the rows of those that the Machines take, each under a
// name of its own, since the Machines have theirs beside them.
const CONTROL_PLANE_ROWS: Readonly<Record<string, string>> = {
  labels: WORDS.controlPlaneLabels,
  annotations: WORDS.controlPlaneAnnotations,
};

function controlPlaneRows(controlPlane: TemplateOfTemplate["controlPlane"]): TemplateRow[] {
  return templateRows("KubeadmControlPlaneTemplate", controlPlane, duration).map((row) => ({
    ...row,
    id: `control-plane-${row.id}`,
    label: CONTROL_PLANE_ROWS[row.id] ?? row.label,
  }));
}

function TemplateView({ template: { controlPlane, fields, machineNames } }: { template: TemplateOfTemplate }) {
  return (
    <TemplateSectionView
      rows={[...controlPlaneRows(controlPlane), ...templateRows("KubeadmControlPlaneTemplate", fields, duration)]}
      testIds={TEST_IDS}
    >
      {machineNames === undefined ? null : (
        <DrawerItem name={PLANE_WORDS.machineNames} data-testid={`${TEST_IDS}-machine-names`}>
          <Words text={machineNames} lines={[PLANE_WORDS.machineNamesNote]} />
        </DrawerItem>
      )}
      <DrawerItem name={PLANE_WORDS.kubeadmConfiguration} data-testid={`${TEST_IDS}-kubeadm-configuration`}>
        <Words text={PLANE_WORDS.notShown} lines={[PLANE_WORDS.notShownNote]} />
      </DrawerItem>
      <p className={styles.remark} data-testid={`${TEST_IDS}-written-by-topology`}>
        {WORDS.writtenByTopology}
      </p>
    </TemplateSectionView>
  );
}

// The four sections in their order, each inside an error boundary of its own.
export function ControlPlaneTemplateSections({ details, resetKey }: ControlPlaneTemplateSectionsProps): ReactElement {
  return (
    <>
      <Section resetKey={resetKey}>
        <StatusView activities={details.activities} />
      </Section>
      <Section resetKey={resetKey}>
        <RolloutView rollout={details.rollout} />
      </Section>
      <Section resetKey={resetKey}>
        <RemediationView remediation={details.remediation} />
      </Section>
      <Section resetKey={resetKey}>
        <TemplateView template={details.template} />
      </Section>
    </>
  );
}
