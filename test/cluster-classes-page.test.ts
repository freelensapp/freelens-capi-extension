// @vitest-environment jsdom

// The reader that names what makes the drawer of the details scroll sideways, which the session of the ClusterClasses
// runs in the frame for the failure of its check (SPEC-0012, P16), on boxes given by hand, since jsdom lays nothing
// out.

import { afterEach, describe, expect, it } from "vitest";
import { widerThanDrawer } from "../integration/__tests__/cluster-classes-page";

// The content of a drawer 300 px wide whose left side is at 1000 px of the window, each element with a `data-box` at
// the two sides that it gives, from the left of the drawer, and the element that scrolls as wide as the farthest of
// them.
function drawerOf(html: string, scrolled = 0): Element {
  document.body.innerHTML = `<div class="Drawer"><div class="content"><div data-testid="view">${html}</div></div></div>`;

  const content = document.querySelector(".content") as HTMLElement;
  let farthest = 300;

  for (const element of document.querySelectorAll<HTMLElement>("*")) {
    const [left, right] = (element.dataset.box ?? "0 300").split(" ").map(Number);

    farthest = Math.max(farthest, right);
    element.getBoundingClientRect = () => ({ left: 1000 + left - scrolled, right: 1000 + right - scrolled }) as DOMRect;
  }
  content.getBoundingClientRect = () => ({ left: 1000, right: 1300 }) as DOMRect;
  content.style.overflowX = "auto";
  content.scrollLeft = scrolled;
  Object.defineProperty(content, "clientWidth", { value: 300 });
  Object.defineProperty(content, "scrollWidth", { value: farthest });
  return document.querySelector('[data-testid="view"]') as Element;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("what is wider than the drawer of the details (SPEC-0012, P16)", () => {
  it("is named by its tag, its test id or its classes and its first words, with its box, the farthest first, and not again by what it holds", () => {
    const html = `
      <p data-box="32 268">fits</p>
      <div class="Table wide" data-box="32 556">Name <b data-box="400 556">Value</b></div>
      <span data-testid="capi-long" data-box="40 600">${"word ".repeat(20)}</span>`;
    const named = [
      `span[capi-long] "${"word ".repeat(8)}" from 40 to 600 px, 300 px past it`,
      'div.Table.wide "Name Value" from 32 to 556 px, 256 px past it',
    ];

    expect(widerThanDrawer(drawerOf(html))).toEqual(named);
    // The same when the drawer is scrolled to its end.
    expect(widerThanDrawer(drawerOf(html, 300))).toEqual(named);
  });

  it("is not what a box holds, nor what the metadata of the host hold, nor what a drawer that does not scroll shows", () => {
    expect(
      widerThanDrawer(
        drawerOf(`
          <div style="overflow-x: auto"><p data-box="0 556">in a box</p></div>
          <div data-testid="capi-details-section-metadata"><p data-box="0 700">of the host</p></div>`),
      ),
    ).toEqual([]);
    expect(widerThanDrawer(drawerOf('<p data-box="32 301">a pixel</p>'))).toEqual([]);
  });

  it("is three elements at most", () => {
    const html = [400, 500, 600, 700].map((right) => `<p data-box="0 ${right}">to ${right}</p>`).join("");

    expect(widerThanDrawer(drawerOf(html)).map((each) => /"([^"]*)"/.exec(each)?.[1])).toEqual([
      "to 700",
      "to 600",
      "to 500",
    ]);
  });
});
