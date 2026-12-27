// The endpoint and the settings of an ExtensionConfig (SPEC-0015, "Tests", "Unit", and P14): a service and a URL, with
// and without a port and a path, and neither; the bundle; the keys of the settings; the values of the wrong type. Every
// place that no view may show holds a marker, and no answer holds one, which the last case reads from every answer. The
// objects are written from the schema of the release.

import { describe, expect, it } from "vitest";
import { UNREADABLE } from "../status/fields";
import { bundleSet, endpointOf, settingKeysOf } from "./extension-config";

import type { KubeObjectData } from "../status/index";

const MARKER = "never-shown";

function extension(spec: unknown): KubeObjectData {
  return {
    apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
    kind: "ExtensionConfig",
    metadata: { name: "test-extension" },
    spec,
  } as KubeObjectData;
}

const endpoint = (clientConfig: unknown) => endpointOf(extension({ clientConfig }));
const bundle = (clientConfig: unknown) => bundleSet(extension({ clientConfig }));
const keys = (settings: unknown) => settingKeysOf(extension({ settings }));

describe("the endpoint of an ExtensionConfig (SPEC-0015, P14)", () => {
  const service = { namespace: "extensions", name: "test-extension" };

  it.each([
    ["no port and no path", {}, { port: 443, pathSet: false }],
    ["a port", { port: 9443 }, { port: 9443, pathSet: false }],
    ["a path", { path: "/never-shown-path" }, { port: 443, pathSet: true }],
    ["an empty path", { path: "" }, { port: 443, pathSet: false }],
    ["a port of the wrong type", { port: "never-shown-port" }, { port: undefined, pathSet: false }],
    ["a path of the wrong type, which is set", { path: ["never-shown-path"] }, { port: 443, pathSet: true }],
  ])("is a service with %s", (_, more, expected) => {
    expect(endpoint({ service: { ...service, ...more } })).toEqual({ form: "service", ...service, ...expected });
  });

  it("is a service whose name and namespace are not text, neither answered", () => {
    expect(endpoint({ service: { namespace: ["never-shown"], name: 5 } })).toEqual({
      form: "service",
      namespace: undefined,
      name: undefined,
      port: 443,
      pathSet: false,
    });
  });

  it.each([
    ["no port and no path", "https://extension.example.com", "extension.example.com", 443, false],
    ["the root as its path", "https://extension.example.com/", "extension.example.com", 443, false],
    ["a port", "https://extension.example.com:9443", "extension.example.com", 9443, false],
    ["a path", "https://extension.example.com:9443/never-shown-path", "extension.example.com", 9443, true],
    [
      "a user name, a password, a path, a query and a fragment",
      "https://never-shown-user:never-shown-password@extension.example.com/never-shown-path?q=never-shown#never-shown",
      "extension.example.com",
      443,
      true,
    ],
    ["a query alone", "https://extension.example.com?token=never-shown", "extension.example.com", 443, false],
    ["an IPv6 host", "https://[fd00:10:10::11]:9443/never-shown", "[fd00:10:10::11]", 9443, true],
    ["another scheme and no port", "ftps://extension.example.com", "extension.example.com", undefined, false],
  ])("is a URL with %s", (_, url, host, port, pathSet) => {
    expect(endpoint({ url })).toEqual({ form: "url", host, port, pathSet });
  });

  it.each([
    ["a text that is no URL", "never-shown"],
    ["a port that is no number", "https://extension.example.com:never-shown/"],
    ["a password with a slash, whose rest is a path", "https://never-shown-user:never/shown@extension.example.com"],
    // The parser would answer the start of the user or of the password as the host and the port.
    ["a password with a slash after digits", "https://never-shown-user:12/34@extension.example.com/hook"],
    ["a password with a question mark after digits", "https://never-shown-user:12?34@extension.example.com/hook"],
    ["a password with a number sign after digits", "https://never-shown-user:12#34@extension.example.com/hook"],
    ["a user name with a slash", "https://never-shown-user/part@extension.example.com"],
    // The message of `Discovered` leaves the digest of an image, which no endpoint holds.
    ["a password with a slash before a host named as a digest", "https://never-shown-user:12/34@sha256:9443/hook"],
    ["a scheme with no host", "https://"],
    ["a file, which has no host", "file:///never-shown-path"],
    // The parser of the runtime would answer the first segment of the path, or a part of the user name, as the host.
    ["no host before the path", "https:///never-shown-path/hook"],
    ["one slash", "https:/never-shown-path/hook"],
    ["no slash", "https:never-shown-path/hook"],
    ["a backslash in the user name", "https://never-shown\\user@extension.example.com"],
    ["a tab before the host", "https://\t/never-shown-path"],
    ["a value that is not text", ["https://never-shown.example.com"]],
  ])("answers nothing of a URL that does not parse or names no host: %s", (_, url) => {
    expect(endpoint({ url })).toEqual({ form: "url-not-parsed" });
  });

  it("is the service when both are set, as the client of the release reads them", () => {
    expect(endpoint({ service, url: "https://never-shown.example.com" })).toMatchObject({
      form: "service",
      ...service,
    });
    // A service with no field is not set.
    expect(endpoint({ service: {}, url: "https://extension.example.com" })).toMatchObject({ form: "url" });
  });

  it("is none with neither, and with an endpoint, a service or a spec of the wrong type", () => {
    for (const clientConfig of [undefined, null, {}, { url: "" }, { service: "never-shown" }, "never-shown", ["x"]]) {
      expect(endpoint(clientConfig)).toEqual({ form: "none" });
    }
    for (const spec of [undefined, null, "never-shown", 5]) {
      expect(endpointOf(extension(spec))).toEqual({ form: "none" });
    }
  });
});

describe("the bundle of an ExtensionConfig (SPEC-0015, P14 and P12)", () => {
  it("is set or not, and never answered", () => {
    expect(bundle({ caBundle: "never-shown-bundle" })).toBe(true);
    expect(bundle({ caBundle: "" })).toBe(false);
    expect(bundle({})).toBe(false);
    expect(bundle(undefined)).toBe(false);
    expect(bundleSet(extension(undefined))).toBe(false);
  });

  it("is unreadable when it is not text, or when what holds it is of the wrong type", () => {
    expect(bundle({ caBundle: ["never-shown-bundle"] })).toBe(UNREADABLE);
    expect(bundle("never-shown")).toBe(UNREADABLE);
    expect(bundleSet(extension("never-shown"))).toBe(UNREADABLE);
  });
});

describe("the settings of an ExtensionConfig (SPEC-0015, P14)", () => {
  it("are their keys, sorted by their code units, and no value", () => {
    expect(keys({ region: "never-shown-1", Zone: "never-shown-2", "a.b/c": "never-shown-3" })).toEqual([
      "Zone",
      "a.b/c",
      "region",
    ]);
  });

  it("are none when unset, empty or of the wrong type", () => {
    for (const settings of [undefined, null, {}, "never-shown", ["never-shown"]]) expect(keys(settings)).toEqual([]);
    expect(settingKeysOf(extension("never-shown"))).toEqual([]);
  });
});

describe("what no answer holds (SPEC-0015, P14)", () => {
  const settings = { token: "never-shown-setting" };
  const caBundle = "never-shown-bundle";
  const path = "/never-shown-path";

  it.each([
    ["a service", { clientConfig: { service: { namespace: "extensions", name: "test", path }, caBundle }, settings }],
    [
      "a URL",
      {
        clientConfig: {
          url: `https://never-shown:never-shown@example.com:9443${path}?never-shown#never-shown`,
          caBundle,
        },
      },
    ],
    [
      "a URL with a path in the place of its host",
      { clientConfig: { url: "https:///never-shown/hook", caBundle }, settings },
    ],
    ["a URL that does not parse", { clientConfig: { url: "https://never-shown:never-shown/hook" }, settings }],
    [
      "fields of the wrong type",
      { clientConfig: { service: [path], url: [path], caBundle: [path] }, settings: [path] },
    ],
    [
      "both",
      { clientConfig: { service: { name: "test", path: [path], port: path }, url: `https://x${path}` }, settings },
    ],
  ])("is a marker of %s", (_, spec) => {
    const object = extension(spec);

    expect(JSON.stringify(spec)).toContain(MARKER);
    expect(JSON.stringify([endpointOf(object), String(bundleSet(object)), settingKeysOf(object)])).not.toContain(
      MARKER,
    );
  });
});
