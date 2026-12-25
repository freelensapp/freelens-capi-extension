// What the sessions read on the card of an installed extension, with no app: the version that is installed, never that of
// the update that the marketplace offers, and the word of its provenance (SPEC-0028, P18; SPEC-0004, P29).

import { describe, expect, it } from "vitest";
import { cardProvenance, cardVersion } from "../integration/__tests__/extension-cards";

describe("the version on the card of an extension", () => {
  it("is the installed one, with no v, as a manifest writes it", () => {
    expect(cardVersion("v2.0.1")).toBe("2.0.1");
    expect(cardVersion("  v2.0.1\n")).toBe("2.0.1");
  });

  it("is the installed one, never the one that an update installs", () => {
    expect(cardVersion("v2.0.1 \u2192 v2.1.0")).toBe("2.0.1");
  });

  it("keeps the identifiers of a pre-release, of the installed version and beside an update", () => {
    expect(cardVersion("v0.1.0-5")).toBe("0.1.0-5");
    expect(cardVersion("v2.1.0-rc.1 \u2192 v2.1.0")).toBe("2.1.0-rc.1");
  });

  it("throws on a text that is no version, with the text", () => {
    expect(() => cardVersion("Enabled")).toThrow('"Enabled"');
    expect(() => cardVersion("")).toThrow('""');
    expect(() => cardVersion("v2.0.1 2.1.0")).toThrow('"v2.0.1 2.1.0"');
  });
});

describe("the provenance on the card of an extension", () => {
  it("is the word of the mark for a folder loaded in place, a checked build and one that was not checked", () => {
    expect(cardProvenance("development")).toBe("development");
    expect(cardProvenance("verified")).toBe("verified");
    expect(cardProvenance("unverified")).toBe("unverified");
  });

  it("is verified for a build that the marketplace attests too, since the host checked its file", () => {
    expect(cardProvenance("attested")).toBe("verified");
  });

  it("throws on a card with no mark, and on a mark that the sessions do not know", () => {
    expect(() => cardProvenance(null)).toThrow("none");
    expect(() => cardProvenance("signed")).toThrow("signed");
  });
});
