/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections Rollout, Remediation and Certificates of the details of a KubeadmControlPlane (SPEC-0011, P12), over the
// data of `src/common/views/control-plane-rollout.ts`. A member is named as a Machine that a message names: the caller
// gives what its name opens, `MessageLinks`. No mark of state is derived here (SPEC-0003, "How a view uses it").

import { Renderer } from "@freelensapp/extensions";
import { CONTROL_PLANE_DETAIL_WORDS, MACHINE_DETAIL_WORDS, REPLICA_WORDS } from "../../common/views/words";
import { Breakable } from "../components/breakable";
import { Duration, Instant, MarkView } from "../components/marks";
import { CertificatesExpiry } from "./certificates";
import styles from "./cluster-details.module.scss";
import { Lines, Marks, Pending, SubjectName } from "./cluster-details-v1beta2";
import { duration, Refusal } from "./reference-sections";
import { Words } from "./replica-sections";

import type { ReactElement, ReactNode } from "react";

import type { MemberRows } from "../../common/views/control-plane-members";
import type {
  ControlPlaneCertificates,
  ControlPlaneRemediation,
  ControlPlaneRollout,
  ControlPlaneStrategy,
  LastRemediation,
  NotUpToDateMember,
  PendingRemediation,
} from "../../common/views/control-plane-rollout";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { DetailsKind } from "./reference-sections";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

const WORDS = CONTROL_PLANE_DETAIL_WORDS;

// What begins the test ids of the details of a control plane.
export const TEST_IDS = "capi-control-plane";

// What the parts that the details of other kinds draw too say of a control plane (`reference-sections.tsx`).
export const OF_CONTROL_PLANE: DetailsKind = { testIds: TEST_IDS, noStatus: WORDS.noStatus };

// The name of a member, which opens what a Machine named in a message opens: a node of the tree, or text where the
// caller gives no target. Its button says what it opens ("Keyboard and focus"), and the name, long as those of Machines
// are, breaks between its words where its column does not hold it.
function MemberName({ name, links }: { name: string; links: MessageLinks }) {
  return (
    <span data-testid={`${TEST_IDS}-member-name`}>
      <SubjectName kind="Machine" name={name} links={links} label={WORDS.openMachine(name)}>
        <Breakable text={name} />
      </SubjectName>
    </span>
  );
}

// The row of what a section says of the members, once they are read: none for no member to name, the spinner while the
// Machines load, or why they are not read, with the answer of the cluster and the permission after a refusal ("The
// states that are not the happy one").
function MembersItem<T>({
  name,
  testId,
  members,
  children,
}: {
  name: string;
  testId: string;
  members: MemberRows<T>;
  children: (rows: readonly T[]) => ReactNode;
}) {
  if (members.state === "read" && members.rows.length === 0) return null;
  return (
    <DrawerItem name={name} data-testid={testId}>
      {members.state === "pending" ? (
        <Pending />
      ) : members.state === "not-read" ? (
        <>
          <span data-testid={`${testId}-unread`}>{members.why}</span>
          <Refusal messages={members.messages} permission={members.permission} of={OF_CONTROL_PLANE} />
        </>
      ) : (
        children(members.rows)
      )}
    </DrawerItem>
  );
}

// Rollout ("The details", 6)

function StrategyItem({ strategy: { type, surge } }: { strategy: ControlPlaneStrategy }) {
  return (
    <DrawerItem name={WORDS.strategy} data-testid={`${TEST_IDS}-rollout-strategy`}>
      <Words text={type ?? "N/A"} lines={type === undefined ? [REPLICA_WORDS.notSet] : []} />
      {surge === undefined ? null : (
        <>
          {", "}
          <Words text={surge.text} lines={surge.tooltip} />
        </>
      )}
    </DrawerItem>
  );
}

function NotUpToDate({ member, links }: { member: NotUpToDateMember; links: MessageLinks }) {
  return (
    <div data-testid={`${TEST_IDS}-not-up-to-date-member`}>
      <Marks>
        <MemberName name={member.name} links={links} />
        <MarkView mark={member.mark} />
      </Marks>
      <Lines lines={member.lines} links={links} />
    </div>
  );
}

// The strategy, `spec.rollout.after`, how many members are up to date, and each that is not, with why.
export function RolloutView({ rollout, links }: { rollout: ControlPlaneRollout; links: MessageLinks }): ReactElement {
  const { strategy, after, upToDate, notUpToDate } = rollout;

  return (
    <div data-testid={`${TEST_IDS}-section-rollout`}>
      <DrawerTitle>Rollout</DrawerTitle>
      <StrategyItem strategy={strategy} />
      {after === undefined ? null : (
        <DrawerItem name={WORDS.rolloutAfter} data-testid={`${TEST_IDS}-rollout-after`}>
          <Words
            text={
              <>
                <Instant since={after.time} />
                {after.passed ? `, ${WORDS.passed}` : ""}
              </>
            }
            lines={[WORDS.rolloutAfterNote]}
          />
        </DrawerItem>
      )}
      <DrawerItem name={WORDS.upToDate} data-testid={`${TEST_IDS}-rollout-up-to-date`}>
        <Words text={upToDate.text} lines={upToDate.tooltip} />
      </DrawerItem>
      <MembersItem name={WORDS.notUpToDate} testId={`${TEST_IDS}-not-up-to-date`} members={notUpToDate}>
        {(rows) => rows.map((member) => <NotUpToDate key={member.name} member={member} links={links} />)}
      </MembersItem>
    </div>
  );
}

// Remediation ("The details", 7)

// The last remediation: the Machine is deleted by it, so its name is text, and a button only while a member has it.
function LastValue({ last, links }: { last: LastRemediation; links: MessageLinks }) {
  return (
    <>
      {last.member ? (
        <MemberName name={last.machine} links={links} />
      ) : (
        <span data-testid={`${TEST_IDS}-member-name`}>
          <Breakable text={last.machine} />
        </span>
      )}
      {last.time === undefined ? null : (
        <>
          {", "}
          <Instant since={last.time} />
          {", "}
          <Duration since={last.time} />
        </>
      )}
      {last.retry === undefined ? null : (
        <>
          {", "}
          <Words text={last.retry} lines={[WORDS.retryNote]} />
        </>
      )}
    </>
  );
}

// A member whose remediation is pending: the reason as written, and the state that the model gives its remediation,
// the spinner while an input of it loads, and no mark where the model gives none.
function PendingMember({ member, links }: { member: PendingRemediation; links: MessageLinks }) {
  const { name, reason, state, lines } = member;

  return (
    <div data-testid={`${TEST_IDS}-remediation-pending-member`}>
      <Marks>
        <MemberName name={name} links={links} />
        {reason === undefined ? null : <span>{reason}</span>}
        {state === undefined ? null : state === "pending" ? <Pending /> : <MarkView mark={state} />}
      </Marks>
      <Lines lines={lines} links={links} />
    </div>
  );
}

// The three settings, the last remediation, and each member whose remediation is pending.
export function RemediationView({
  remediation,
  links,
}: {
  remediation: ControlPlaneRemediation;
  links: MessageLinks;
}): ReactElement {
  const { maxRetry, periods, last, pending } = remediation;
  const { retry, minHealthy } = periods;

  return (
    <div data-testid={`${TEST_IDS}-section-remediation`}>
      <DrawerTitle>Remediation</DrawerTitle>
      <DrawerItem name={WORDS.maxRetries} data-testid={`${TEST_IDS}-remediation-max-retries`}>
        {maxRetry}
      </DrawerItem>
      <DrawerItem name={WORDS.retryPeriod} data-testid={`${TEST_IDS}-remediation-retry-period`}>
        <Words
          text={retry === undefined ? WORDS.noRetryPeriod : duration(retry * 1000)}
          lines={retry === undefined || retry === 0 ? [WORDS.retryPeriodNote] : []}
        />
      </DrawerItem>
      <DrawerItem name={WORDS.minHealthyPeriod} data-testid={`${TEST_IDS}-remediation-min-healthy-period`}>
        <Words
          text={minHealthy === undefined ? WORDS.minHealthyPeriodDefault : duration(minHealthy * 1000)}
          lines={[WORDS.minHealthyPeriodNote]}
        />
      </DrawerItem>
      <DrawerItem name={WORDS.lastRemediation} data-testid={`${TEST_IDS}-remediation-last`}>
        {last === undefined ? WORDS.noRemediationYet : <LastValue last={last} links={links} />}
      </DrawerItem>
      <MembersItem name={WORDS.pendingRemediation} testId={`${TEST_IDS}-remediation-pending`} members={pending}>
        {(rows) => rows.map((member) => <PendingMember key={member.name} member={member} links={links} />)}
      </MembersItem>
    </div>
  );
}

// Certificates ("The details", 9)

// The threshold of the control plane, and the expiry of the certificates of each member, each a row of its name.
export function MemberCertificatesView({
  certificates: { threshold, members },
  links,
}: {
  certificates: ControlPlaneCertificates;
  links: MessageLinks;
}): ReactElement {
  return (
    <div data-testid={`${TEST_IDS}-section-certificates`}>
      <DrawerTitle>Certificates</DrawerTitle>
      <DrawerItem name={WORDS.threshold} data-testid={`${TEST_IDS}-certificates-threshold`}>
        {threshold.state === "days" ? MACHINE_DETAIL_WORDS.rolledBefore(threshold.days) : WORDS.noThreshold}
      </DrawerItem>
      {members.state === "read" ? (
        members.rows.map(({ name, certificates }) => (
          <DrawerItem
            key={name}
            name={<MemberName name={name} links={links} />}
            className={styles.member}
            data-testid={`${TEST_IDS}-certificates-member`}
          >
            <CertificatesExpiry certificates={certificates} testIds={TEST_IDS} />
          </DrawerItem>
        ))
      ) : (
        <MembersItem name={WORDS.expiry} testId={`${TEST_IDS}-certificates-members`} members={members}>
          {() => null}
        </MembersItem>
      )}
    </div>
  );
}
