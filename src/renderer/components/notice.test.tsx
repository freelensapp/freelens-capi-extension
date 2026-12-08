// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NoticeView } from "./notice";

import type { Notice } from "../../common/views/read-state";

// The role of a notice (SPEC-0004, P25; SPEC-0008, "Notes and deviations"): a notice of a page is a live region, and a
// notice shown again outside the notices of its page, as the details of a node of the tree show the notice of a kind
// that the tree could not read, is not, so that a change of what both say is announced once.

const NOTICE: Notice = {
  id: "kind:KubeadmConfig",
  tone: "warning",
  title: "The KubeadmConfigs could not all be read",
  messages: ['kubeadmconfigs.bootstrap.cluster.x-k8s.io is forbidden in "freelens-capi-healthy"'],
  lines: ["Reading them takes get, list and watch on kubeadmconfigs of bootstrap.cluster.x-k8s.io."],
  at: undefined,
};

afterEach(() => {
  cleanup();
});

describe("the role of a notice", () => {
  it("is that of a status for a notice of a page, under the test id of its own", () => {
    render(<NoticeView notice={NOTICE} />);

    expect(screen.getByTestId("capi-notice-kind-KubeadmConfig").getAttribute("role")).toBe("status");
  });

  it("is none for a notice shown again, which keeps its title, the message of each answer and its lines", () => {
    render(
      <>
        <NoticeView notice={NOTICE} />
        <NoticeView notice={NOTICE} testId="capi-tree-details-notice" live={false} />
      </>,
    );

    const again = screen.getByTestId("capi-tree-details-notice");

    expect(again.hasAttribute("role")).toBe(false);
    expect(again.textContent).toBe(screen.getByTestId("capi-notice-kind-KubeadmConfig").textContent);
    expect(again.textContent).toContain(NOTICE.title);
    expect(again.textContent).toContain(NOTICE.messages[0]);
    expect(again.textContent).toContain(NOTICE.lines[0]);
    // One live region for the words that both hold.
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });
});
