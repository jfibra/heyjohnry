import { test, expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * Scroll reveals and filterable grids: content is never left invisible.
 * Local server only (see playwright.config.ts); analytics are intercepted.
 */

async function guard(context: BrowserContext) {
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hj_analytics", "denied");
    } catch {}
  });
  await context.route(/^https:\/\/([a-z0-9-]+\.)*(google-analytics\.com|analytics\.google\.com|googletagmanager\.com)\//, (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/api/collect**", (r) => r.fulfill({ status: 204, body: "" }));
  await context.route("**/_vercel/**", (r) => r.fulfill({ status: 204, body: "" }));
}

/** Pages with scroll reveals (every page that uses Reveal, StaggerGroup or a filter grid). */
const PAGES = ["/", "/tools", "/projects", "/projects/signature-outsourcing", "/about", "/services", "/news", "/contact"];

/**
 * Elements on screen whose own opacity is 0. Skips what is meant to be
 * hidden: nothing laid out, visibility: hidden (closed menus) and
 * aria-hidden decorations (hover-only arrows).
 */
async function invisibleOnScreen(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      if (getComputedStyle(el).opacity === "0") {
        const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
        found.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)} "${text}"`);
      }
    }
    return found;
  });
}

/** How visible every card in the filtered grid is (its opacity times its ancestors'), and whether it is on screen. */
async function cardOpacities(page: Page) {
  return page.locator("[data-filter-grid] [data-card]").evaluateAll((cards) =>
    cards.map((c) => {
      let opacity = 1;
      for (let el: Element | null = c; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
      const r = c.getBoundingClientRect();
      return { opacity: String(opacity), onScreen: r.bottom > 0 && r.top < innerHeight, text: (c.textContent ?? "").trim().slice(0, 40) };
    }),
  );
}

/** On-screen elements whose opacity is being animated (inline style, reveal or entrance classes) and isn't 1. */
async function animatingOnScreen(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.body.querySelectorAll<HTMLElement>("*"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.top >= innerHeight) return false;
        const driven = el.style.opacity !== "" || el.hasAttribute("data-reveal") || el.classList.contains("rise-in") || el.classList.contains("card-in");
        return driven && Number(getComputedStyle(el).opacity) < 0.999;
      })
      .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}"`),
  );
}

async function toBottom(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
}

for (const path of ["/tools", "/projects"]) {
  test(`${path}: after picking each category, every card is fully visible within a second`, async ({ context, page }) => {
    await guard(context);
    await page.goto(path);
    const chips = page.locator("[data-filter-bar] button[aria-pressed]");
    const names = await chips.allInnerTexts();
    expect(names.length).toBeGreaterThan(2);
    // Each category, then back to the first, so "All" is also picked after a change.
    for (const name of [...names.slice(1), names[0]]) {
      const chip = chips.filter({ hasText: new RegExp(`^${name.trim()}$`, "i") });
      await chip.click();
      await expect(chip).toHaveAttribute("aria-pressed", "true");
      await page.waitForTimeout(1000);
      const cards = await cardOpacities(page);
      expect(cards.length, `${name} has cards`).toBeGreaterThan(0);
      expect(cards.some((c) => c.onScreen), `${name}: a card is on screen`).toBe(true);
      expect(cards.filter((c) => c.opacity !== "1"), `${name}: cards below full opacity`).toEqual([]);
    }
  });

  test(`${path}: cards reach full opacity within 500 ms of a filter change`, async ({ context, page }) => {
    await guard(context);
    await page.goto(path);
    // A visitor who looks at the page first: the first cards have long finished appearing.
    await page.waitForTimeout(1500);
    const chips = page.locator("[data-filter-bar] button[aria-pressed]");
    // One category, then another: the second one mounts cards the first didn't show.
    for (const i of [1, 2]) {
      await chips.nth(i).click();
      await page.waitForTimeout(500);
      const cards = await cardOpacities(page);
      expect(cards.length, `category ${i} has cards`).toBeGreaterThan(0);
      expect(cards.filter((c) => c.opacity !== "1"), `category ${i}`).toEqual([]);
    }
    // Searching mounts new cards too.
    await page.locator("[data-filter-bar] input").fill("a");
    await chips.first().click();
    await page.waitForTimeout(500);
    const cards = await cardOpacities(page);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.filter((c) => c.opacity !== "1")).toEqual([]);
  });

  test(`${path}: a category picked while the filter bar is above the screen brings the bar and first row back`, async ({ context, page }) => {
    await guard(context);
    await page.goto(path);
    // Room below the grid, so a shorter filtered list can't pull the page up by itself,
    // and no scroll anchoring, which can bring the bar back by luck of the layout.
    await page.evaluate(() => {
      document.body.style.paddingBottom = "6000px";
      document.documentElement.style.overflowAnchor = "none";
      const b = document.querySelector("[data-filter-bar]")!.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + b.bottom + 600, behavior: "instant" });
    });
    const bar = page.locator("[data-filter-bar]");
    expect((await bar.boundingBox())!.y).toBeLessThan(-600);
    // A real click would scroll the chip into view first; click it where it is.
    await page.locator("[data-filter-bar] button[aria-pressed]").nth(1).evaluate((b: HTMLElement) => b.click());
    const inView = () =>
      page.evaluate(() => {
        const header = document.querySelector("header")!.getBoundingClientRect().bottom;
        const b = document.querySelector("[data-filter-bar]")!.getBoundingClientRect();
        const first = document.querySelector("[data-filter-grid] [data-card]")!.getBoundingClientRect();
        return b.top >= header - 1 && b.bottom <= innerHeight && first.top < innerHeight;
      });
    await expect.poll(inView, { timeout: 4000 }).toBe(true);
    // And it stays there once the scroll has settled.
    await page.waitForTimeout(1000);
    expect(await inView()).toBe(true);
  });
}

test("/projects: plain scrolling shows every card, Signature Outsourcing included", async ({ context, page }) => {
  await guard(context);
  await page.goto("/projects");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 350) {
    await page.mouse.wheel(0, 350);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1000);
  const card = page.locator("[data-filter-grid] [data-card]", { hasText: "Signature Outsourcing" });
  await expect(card).toHaveCount(1);
  expect(await card.evaluate((c) => getComputedStyle(c).opacity)).toBe("1");
  expect((await cardOpacities(page)).filter((c) => c.opacity !== "1")).toEqual([]);
  expect(await invisibleOnScreen(page)).toEqual([]);
});

for (const path of PAGES) {
  test(`${path}: after a jump to the bottom, nothing on screen is left at opacity 0`, async ({ context, page }) => {
    await guard(context);
    await page.goto(path);
    expect(await invisibleOnScreen(page), "at the top").toEqual([]);
    await toBottom(page);
    await page.waitForTimeout(1000);
    expect(await invisibleOnScreen(page), "at the bottom").toEqual([]);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const path of PAGES) {
    test(`${path}: everything shows at the top and after a jump to the bottom`, async ({ context, page }) => {
      await guard(context);
      await page.goto(path);
      await page.waitForTimeout(1000);
      expect(await invisibleOnScreen(page), "at the top").toEqual([]);
      await toBottom(page);
      await page.waitForTimeout(1000);
      expect(await invisibleOnScreen(page), "at the bottom").toEqual([]);
    });
  }
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing is hidden or animated: content is fully visible at once", async ({ context, page }) => {
    await guard(context);
    for (const path of ["/", "/tools", "/projects", "/about", "/services"]) {
      await page.goto(path);
      expect(await animatingOnScreen(page), `${path} at the top`).toEqual([]);
      await toBottom(page);
      await page.waitForTimeout(100);
      expect(await animatingOnScreen(page), `${path} at the bottom`).toEqual([]);
    }
    await page.goto("/tools");
    await page.waitForTimeout(1000);
    await page.locator("[data-filter-bar] button[aria-pressed]").nth(1).click();
    await page.waitForTimeout(50);
    const cards = await cardOpacities(page);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.filter((c) => c.opacity !== "1")).toEqual([]);
  });
});

test("the server HTML never sends content at opacity 0", async ({ request }) => {
  for (const path of PAGES) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/style="[^"]*opacity:\s*0(?![.\d])/);
  }
});
