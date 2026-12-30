/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What `pnpm screenshots` decides before it takes a picture (SPEC-0027, T3): the check of P8 stops at a planted value of
// each sort, and passes what the views of the demo show; its arguments; and the profile of the official Freelens.

import { describe, expect, it } from "vitest";
import {
  forbiddenIn,
  PICTURES,
  type PictureFacts,
  PUBLISHED,
  profileOfPictures,
  screenshotsRunOf,
} from "../e2e/scripts/screenshots-checks.mts";

const FACTS: PictureFacts = {
  hostname: "workbench.example.net",
  user: "casey",
  home: "/srv/people/1000",
  demo: '{"controlPlaneEndpoint":{"host":"172.18.0.4","port":6443},"cidrBlocks":["192.168.0.0/16","fd00:100:96::/48"]}',
};

// What the views of the demo show, on one page.
const SHOWN = [
  "Workload Clusters 5 items",
  "payments-prod payments v1.36.4 Healthy 3/3 12m",
  "Upgrade to v1.37.0",
  "Endpoint 172.18.0.4:6443, https://172.18.0.4:6443",
  "Pods 192.168.0.0/16, fd00:100:96::/48",
  "Webhook on 127.0.0.1, 0.0.0.0 and http://localhost:9443",
  "Node.Ready: container runtime is down, since 2026-12-30 14:41:17",
  "* NodeHealthy: Node.Ready False, KubeletNotReady (12:04:31)",
  "@freelensapp/capi-extension 1.0.0",
  "data-prod-general-abcdef-0123456789",
].join("\n");

describe("what no picture may show (SPEC-0027, P8)", () => {
  it("finds nothing in what the views of the demo show", () => {
    expect(forbiddenIn(SHOWN, FACTS)).toEqual([]);
  });

  it.each([
    ["the name of the computer", "opened on workbench.example.net"],
    ["the name of the computer", "Cluster of WORKBENCH"],
    ["the name of its user", "added by casey"],
    ["a folder of a user", "/srv/people/1000/.kube/config"],
    ["a folder of a user", "/home/builder/.kube/config"],
    ["a folder of a user", "/Users/builder/Library"],
    ["a folder of a user", "C:\\Users\\builder\\AppData"],
    ["the address 10.20.30.40, which no object of the demo holds", "Endpoint 10.20.30.40:6443"],
    ["the address 2001:db8:0:1:1:1:1:1, which no object of the demo holds", "at 2001:db8:0:1:1:1:1:1"],
    ["the address 2001:db8::7, which no object of the demo holds", "at 2001:db8::7"],
    ["the address registry.example.com, which no object of the demo holds", "from https://registry.example.com/v2"],
    ["the address someone@example.com, which no object of the demo holds", "owner someone@example.com"],
    ["a PEM block", "-----BEGIN CERTIFICATE-----"],
    ["a JSON Web Token", `eyJhbGciOiJSUzI1NiJ9.${"a".repeat(24)}.${"b".repeat(24)}`],
    ["a token of GitHub", `ghp_${"A1".repeat(18)}`],
    ["a token of npm", `npm_${"A1".repeat(18)}`],
    ["a bootstrap token of kubeadm", "kubeadm join --token abcdef.0123456789abcdef"],
  ])("stops at %s", (problem, planted) => {
    expect(forbiddenIn(`${SHOWN}\n${planted}`, FACTS)).toEqual([problem]);
  });

  it("never repeats the credential that it found", () => {
    const planted = [`ghp_${"A1".repeat(18)}`, "abcdef.0123456789abcdef", `npm_${"B2".repeat(18)}`];
    const said = forbiddenIn(planted.join(" "), FACTS).join(" ");

    for (const each of planted) expect(said).not.toContain(each);
  });

  it("does not take the user of a container, or a word that goes on with a hyphen, for a name of the computer", () => {
    expect(forbiddenIn("root of the tree", { ...FACTS, user: "root" })).toEqual([]);
    expect(forbiddenIn("web-prod", { ...FACTS, hostname: "web" })).toEqual([]);
  });
});

describe("pnpm screenshots", () => {
  it("takes every picture, with the published package and the program of the installer, when nothing else is asked", () => {
    expect(screenshotsRunOf([], "darwin", "/work")).toEqual({
      freelens: "/Applications/Freelens.app/Contents/MacOS/Freelens",
      extension: PUBLISHED,
      pictures: PICTURES,
    });
    expect(screenshotsRunOf([], "linux", "/work").freelens).toBe("/opt/Freelens/freelens");
  });

  it("takes a program, a package on the disk or a name on npm, and some of the pictures", () => {
    expect(
      screenshotsRunOf(
        ["--freelens", "apps/freelens", "--extension", "./capi.tgz", "clusters-dark.png", "scale-dark.png"],
        "win32",
        "/work",
      ),
    ).toEqual({
      freelens: "/work/apps/freelens",
      extension: "/work/capi.tgz",
      pictures: ["clusters-dark.png", "scale-dark.png"],
    });
    expect(screenshotsRunOf(["--extension", "@freelensapp/capi-extension@1.0.0-2"], "linux", "/work").extension).toBe(
      "@freelensapp/capi-extension@1.0.0-2",
    );
  });

  it.each([[["--freelens"]], [["--extension", "--freelens"]], [["clusters"]], [["--theme", "light"]], [["../a.png"]]])(
    "refuses %j",
    (argv) => {
      expect(() => screenshotsRunOf(argv, "linux", "/work")).toThrow(/^Usage: pnpm screenshots/);
    },
  );

  it("refuses a picture that is none of those of the README", () => {
    expect(() => screenshotsRunOf(["clusters-light.png"], "linux", "/work")).toThrow(
      /^clusters-light\.png: none of overview-dark\.png, /,
    );
  });

  it("asks for the program on a system where it does not know where the installer puts it", () => {
    expect(() => screenshotsRunOf([], "win32", "/work")).toThrow(/On win32 it needs --freelens$/);
  });

  it("gives the official Freelens a profile of its own, with the cluster of the demo and the dark theme", () => {
    expect(profileOfPictures("/tmp/pictures", "/state/kubeconfig")).toEqual({
      file: "/tmp/pictures/Freelens/lens-user-store.json",
      store: {
        preferences: {
          allowErrorReporting: false,
          theme: "freelens",
          themeVariant: "dark",
          syncKubeconfigEntries: [{ filePath: "/state/kubeconfig" }],
        },
      },
    });
  });
});
