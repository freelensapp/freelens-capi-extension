/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The files that the scripts of the test environment download: each one from the official source of its
// project, kept in the cache of the private state, and checked against its pin before it is used.

import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { assertDigest, ensure, sha256 } from "./checks.mts";
import { CLUSTER_API_ASSETS, CLUSTER_API_SOURCES, IPAM_PROVIDER_ASSETS, KAMAJI_PROVIDER_ASSETS } from "./pins.mts";

import type { ClusterApiAsset, ClusterApiSource, Pins } from "./pins.mts";

type IpamProviderAsset = (typeof IPAM_PROVIDER_ASSETS)[number];
type KamajiProviderAsset = (typeof KAMAJI_PROVIDER_ASSETS)[number];

// A pinned file: what the scripts call it, its URL, its copy in the cache, and its SHA-256.
export interface PinnedFile {
  name: string;
  url: string;
  file: string;
  digest: string;
  executable: boolean;
}

export function releaseAsset(pins: Pins, downloads: string, asset: ClusterApiAsset): PinnedFile {
  const { version } = pins.clusterApi;

  return {
    name: `${asset} of Cluster API ${version}`,
    url: `https://github.com/kubernetes-sigs/cluster-api/releases/download/${version}/${asset}`,
    file: join(downloads, "cluster-api", version, asset),
    digest: pins.clusterApi.assets[asset],
    executable: asset.startsWith("clusterctl-"),
  };
}

export function sourceFile(pins: Pins, downloads: string, path: ClusterApiSource): PinnedFile {
  const { commit } = pins.clusterApi;

  return {
    name: `${path} of Cluster API at ${commit.slice(0, 12)}`,
    url: `https://raw.githubusercontent.com/kubernetes-sigs/cluster-api/${commit}/${path}`,
    file: join(downloads, "cluster-api", commit, path),
    digest: pins.clusterApi.sources[path],
    executable: false,
  };
}

export function operatorComponents(pins: Pins, downloads: string): PinnedFile {
  const { version, assets } = pins.clusterApiOperator;

  return {
    name: `operator-components.yaml of the Cluster API Operator ${version}`,
    url: `https://github.com/kubernetes-sigs/cluster-api-operator/releases/download/${version}/operator-components.yaml`,
    file: join(downloads, "cluster-api-operator", version, "operator-components.yaml"),
    digest: assets["operator-components.yaml"],
    executable: false,
  };
}

export function certManagerComponents(pins: Pins, downloads: string): PinnedFile {
  const { version, assets } = pins.certManager;

  return {
    name: `cert-manager.yaml of cert-manager ${version}`,
    url: `https://github.com/cert-manager/cert-manager/releases/download/${version}/cert-manager.yaml`,
    file: join(downloads, "cert-manager", version, "cert-manager.yaml"),
    digest: assets["cert-manager.yaml"],
    executable: false,
  };
}

// An asset of the release of the IPAM provider of the real project (SPEC-0015, P16).
export function ipamProviderAsset(pins: Pins, downloads: string, asset: IpamProviderAsset): PinnedFile {
  const { version, assets } = pins.ipamProvider;

  return {
    name: `${asset} of the IPAM provider in-cluster ${version}`,
    url: `https://github.com/kubernetes-sigs/cluster-api-ipam-provider-in-cluster/releases/download/${version}/${asset}`,
    file: join(downloads, "cluster-api-ipam-provider-in-cluster", version, asset),
    digest: assets[asset],
    executable: false,
  };
}

// The package of the Sveltos extension for Freelens, as the npm registry publishes it (SPEC-0004, P29).
export function sveltosExtensionPackage(pins: Pins, downloads: string): PinnedFile {
  const { version, sha256 } = pins.sveltos.extension;

  return {
    name: `the package of @freelensapp/sveltos-extension ${version}`,
    url: `https://registry.npmjs.org/@freelensapp/sveltos-extension/-/sveltos-extension-${version}.tgz`,
    file: join(downloads, "sveltos-extension", version, `sveltos-extension-${version}.tgz`),
    digest: sha256,
    executable: false,
  };
}

// The package of the Kamaji extension for Freelens, as the npm registry publishes it (SPEC-0028, P18).
export function kamajiExtensionPackage(pins: Pins, downloads: string): PinnedFile {
  const { version, sha256 } = pins.kamajiExtension;

  return {
    name: `the package of @freelensapp/kamaji-extension ${version}`,
    url: `https://registry.npmjs.org/@freelensapp/kamaji-extension/-/kamaji-extension-${version}.tgz`,
    file: join(downloads, "kamaji-extension", version, `kamaji-extension-${version}.tgz`),
    digest: sha256,
    executable: false,
  };
}

// The chart of Sveltos, as its release on GitHub publishes it, whose definitions the session of S6 applies
// (SPEC-0004, P29).
export function sveltosChart(pins: Pins, downloads: string): PinnedFile {
  const { version, sha256 } = pins.sveltos.chart;

  return {
    name: `the chart projectsveltos ${version}`,
    url: `https://github.com/projectsveltos/helm-charts/releases/download/projectsveltos-${version}/projectsveltos-${version}.tgz`,
    file: join(downloads, "projectsveltos", version, `projectsveltos-${version}.tgz`),
    digest: sha256,
    executable: false,
  };
}

// An asset of the release of the Kamaji control plane provider (SPEC-0028, P3).
export function kamajiProviderAsset(pins: Pins, downloads: string, asset: KamajiProviderAsset): PinnedFile {
  const { version, assets } = pins.kamajiProvider;

  return {
    name: `${asset} of the Kamaji control plane provider ${version}`,
    url: `https://github.com/clastix/cluster-api-control-plane-provider-kamaji/releases/download/${version}/${asset}`,
    file: join(downloads, "cluster-api-control-plane-provider-kamaji", version, asset),
    digest: assets[asset],
    executable: false,
  };
}

// A file of the chart of Kamaji, by its path in the source at the commit of its tag, since the chart names no release
// of its own (SPEC-0028, P3).
export function kamajiChartFile(pins: Pins, downloads: string, path: string): PinnedFile {
  const { commit, chart } = pins.kamaji;
  const digest = chart[path];

  ensure(digest, `${path} is not a file of the chart of Kamaji that the pins hold`);
  return {
    name: `${path} of Kamaji at ${commit.slice(0, 12)}`,
    url: `https://raw.githubusercontent.com/clastix/kamaji/${commit}/${path}`,
    file: join(downloads, "kamaji", commit, path),
    digest,
    executable: false,
  };
}

// The archive of the subchart kamaji-etcd, as the repository that the Chart.lock of the chart of Kamaji names publishes
// it, which `helm dependency build` downloads (SPEC-0028, P3).
export function kamajiEtcdChart(pins: Pins, downloads: string): PinnedFile {
  const { version, sha256 } = pins.kamajiEtcd;

  return {
    name: `the chart kamaji-etcd ${version}`,
    url: `https://clastix.github.io/charts/kamaji-etcd-${version}.tgz`,
    file: join(downloads, "kamaji-etcd", version, `kamaji-etcd-${version}.tgz`),
    digest: sha256,
    executable: false,
  };
}

// The manifest of MetalLB at its tag (SPEC-0028, P3).
export function metallbManifest(pins: Pins, downloads: string): PinnedFile {
  const { version, sha256 } = pins.metallb;

  return {
    name: `metallb-native.yaml of MetalLB ${version}`,
    url: `https://raw.githubusercontent.com/metallb/metallb/${version}/config/manifests/metallb-native.yaml`,
    file: join(downloads, "metallb", version, "metallb-native.yaml"),
    digest: sha256,
    executable: false,
  };
}

// helm for Linux on amd64, the one system of the cluster of the captures, as its project publishes it (SPEC-0028, P3).
export function helmArchive(pins: Pins, downloads: string): PinnedFile {
  const { version, sha256 } = pins.helm;

  return {
    name: `helm ${version} for Linux on amd64`,
    url: `https://get.helm.sh/helm-${version}-linux-amd64.tar.gz`,
    file: join(downloads, "helm", version, `helm-${version}-linux-amd64.tar.gz`),
    digest: sha256,
    executable: false,
  };
}

// Every file that the pins name, once each.
export function everyPinnedFile(pins: Pins, downloads: string): PinnedFile[] {
  return [
    ...CLUSTER_API_ASSETS.map((asset) => releaseAsset(pins, downloads, asset)),
    ...CLUSTER_API_SOURCES.map((path) => sourceFile(pins, downloads, path)),
    operatorComponents(pins, downloads),
    certManagerComponents(pins, downloads),
    ...IPAM_PROVIDER_ASSETS.map((asset) => ipamProviderAsset(pins, downloads, asset)),
    sveltosExtensionPackage(pins, downloads),
    sveltosChart(pins, downloads),
    kamajiExtensionPackage(pins, downloads),
    ...KAMAJI_PROVIDER_ASSETS.map((asset) => kamajiProviderAsset(pins, downloads, asset)),
    ...Object.keys(pins.kamaji.chart).map((path) => kamajiChartFile(pins, downloads, path)),
    kamajiEtcdChart(pins, downloads),
    metallbManifest(pins, downloads),
    helmArchive(pins, downloads),
  ];
}

// What a download needs of `fetch`.
export type Fetch = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

export interface PinnedContentOptions {
  fetch?: Fetch;
  // Downloads the file even when the cache has it with its digest: what the check of the pins does, to
  // compare the pins with what the projects publish.
  fresh?: boolean;
  log?: (line: string) => void;
  // The wait before another attempt, in milliseconds.
  pause?: (milliseconds: number) => Promise<unknown>;
}

// The waits between the attempts of a download, in milliseconds. A host can refuse for longer than a moment: with three
// attempts five seconds apart, a raw.githubusercontent.com that answered 503 for more than ten seconds ended two runs of
// December 2026.
export const RETRY_WAITS: readonly number[] = [5_000, 15_000, 45_000, 90_000];

// Whether the same request can have another answer later: the host fails, or asks to wait. Any other refusal, of a file
// that is not there for example, stays as it is.
function passes(status: number): boolean {
  return status >= 500 || status === 429 || status === 408;
}

// The content of a pinned file: from the cache when it is there with its digest, otherwise downloaded and
// checked before it is kept, in a file that replaces the one of the cache whole. A file of the cache whose
// digest is not the pinned one, changed or cut short, is removed. A download whose digest is not the pinned
// one is not kept. The content returned is the one that was checked. A download that the network or the host
// fails is tried again after each of `RETRY_WAITS`, and each new attempt is said in the log.
export async function pinnedContent(pinned: PinnedFile, options: PinnedContentOptions = {}): Promise<Buffer> {
  const { fetch = globalThis.fetch, log = console.log, pause = delay } = options;

  if (existsSync(pinned.file)) {
    const cached = readFileSync(pinned.file);

    if (sha256(cached) !== pinned.digest) rmSync(pinned.file);
    else if (!options.fresh) return cached;
  }

  log(`Downloading ${pinned.name}`);

  let content: Buffer | undefined;

  for (let attempt = 0; !content; attempt++) {
    let wait: number | undefined = RETRY_WAITS[attempt];

    try {
      const response = await fetch(pinned.url, { signal: AbortSignal.timeout(10 * 60_000) });

      if (!response.ok) {
        if (!passes(response.status)) wait = undefined;
        throw new Error(`${pinned.url} answered ${response.status}`);
      }
      content = Buffer.from(await response.arrayBuffer());
    } catch (error) {
      const failure = `Downloading ${pinned.name} failed: ${error instanceof Error ? error.message : error}`;

      if (wait === undefined) throw new Error(failure);
      log(`${failure}. Another attempt in ${wait / 1_000} seconds`);
      await pause(wait);
    }
  }
  assertDigest(pinned.name, content, pinned.digest);
  mkdirSync(dirname(pinned.file), { recursive: true, mode: 0o700 });
  writeFileSync(`${pinned.file}.part`, content, { mode: pinned.executable ? 0o700 : 0o600 });
  renameSync(`${pinned.file}.part`, pinned.file);
  return content;
}
