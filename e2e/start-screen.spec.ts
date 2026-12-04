import { expect, test } from "./fixtures";
import {
  DESKTOP_WINDOW_PROFILE,
  forEachProfile,
  MOUSE_PROFILE,
  PROFILES,
} from "./profiles";
import {
  activate,
  attachScreenshot,
  collectPageErrors,
  dismissExplanation,
  importMission,
  pressPoint,
} from "./page-helpers";
import { QUICK, WEBKIT } from "./tags";

test("title controls work before the mission renderer loads", async ({
  page,
}) => {
  let rendererRequests = 0;
  let failRenderer!: () => void;
  const holdRenderer = new Promise<void>((resolve) => {
    failRenderer = resolve;
  });
  await page.route(
    (url) => url.pathname === "/src/session.ts",
    async (route) => {
      rendererRequests++;
      await holdRenderer;
      return route.abort();
    },
  );
  await page.goto("/");
  await expect(page.locator("#new-mission")).toBeFocused();
  await page.locator("#open-options").click();
  await expect(page.locator("#game-menu-title")).toHaveText("Options");
  await page.locator("#cancel-options").click();
  expect(rendererRequests).toBe(0);
  await page.locator("#new-mission").click();
  await expect(page.locator("#mission-introduction")).toBeFocused();
  expect(rendererRequests).toBe(0);
  await page.locator("#start-mission").click();
  await expect(page.locator("#mission-loading")).toBeVisible();
  await expect(page.locator(".game-shell")).toHaveAttribute("inert", "");
  failRenderer();
  await expect(page.locator("#game-menu-status")).toContainText(
    "The mission could not start.",
  );
  await expect(page.locator("#mission-loading")).toBeHidden();
  await expect(page.locator(".game-shell")).not.toHaveAttribute("inert", "");
  await expect(page.locator("#new-mission")).toBeEnabled();
  expect(rendererRequests).toBe(1);
});

forEachProfile([...PROFILES, DESKTOP_WINDOW_PROFILE], (profile) => {
  test(
    "options, load, exit, and new mission work before a session exists",
    { tag: profile === MOUSE_PROFILE ? [QUICK, WEBKIT] : WEBKIT },
    async ({ page }, info) => {
      const errors = collectPageErrors(page, { console: true });
      const models: string[] = [];
      page.on("request", (request) => {
        if (request.url().endsWith(".glb")) models.push(request.url());
      });
      const press = (id: string) =>
        activate(page.locator(`#${id}`), profile.touch);
      await page.goto("/");
      await expect(page.locator("#new-mission")).toBeFocused();
      await expect(page.locator("#game-version")).toHaveText(
        /^Prototype demo · v\d+\.\d+\.\d+$/,
      );
      await expect(page.locator(".game-shell")).toBeHidden();
      await expect(page.locator("#save-mission")).toBeHidden();
      await expect(page.locator("#restart-mission")).toBeHidden();
      await attachScreenshot(page, info, `title-${profile.name}`);

      await press("open-options");
      await expect(page.locator("#game-menu-title")).toHaveText("Options");
      await press("options-tab-audio");
      const slider = page.locator("#audio-master-volume");
      await expect(slider).toHaveValue("50");
      await slider.scrollIntoViewIfNeeded();
      const box = (await slider.boundingBox())!;
      const point = { x: box.x + box.width / 4, y: box.y + box.height / 2 };
      await pressPoint(page, point, profile.touch);
      const volume = await slider.inputValue();
      expect(Number(volume)).toBeLessThan(40);
      await press("audio-sound-mute");
      await press("cancel-options");
      await press("load-mission");
      await expect(page.locator("#save-entries")).toHaveText(
        "No saved missions yet.",
      );
      await press("cancel-load");
      await press("quit-game");
      await expect(page.locator("#game-menu-title")).toHaveText(
        "Thanks for playing",
      );
      await expect(page.locator("#game-menu-description")).toContainText(
        "close this browser tab",
      );
      await press("return-to-title");
      expect(models).toEqual([]);

      await press("new-mission");
      await expect(page.locator("#mission-introduction")).toBeFocused();
      await expect(page.locator("#choose-circle")).toContainText(
        "Grow a living Circle grove",
      );
      await expect(page.locator("#choose-circle")).not.toContainText(
        /development|pending/i,
      );
      await attachScreenshot(page, info, `faction-choice-${profile.name}`);
      await press("cancel-mission-setup");
      await expect(page.locator("#new-mission")).toBeFocused();
      await press("new-mission");
      await press("start-mission");
      await dismissExplanation(page, "Welcome, Commander", profile.touch);
      await expect(page.locator("#game-canvas")).toHaveAttribute(
        "data-models-ready",
        "true",
      );
      await expect(page.locator("#materials-counter")).toHaveText("150");
      await expect(page.locator(".game-shell")).toBeVisible();
      await expect(page.locator("#mission-loading")).toBeHidden();
      await press("open-menu");
      await expect(slider).toHaveValue(volume);
      await expect(page.locator("#audio-sound-mute")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await press("exit-mission");
      await expect(page.locator("#new-mission")).toBeFocused();
      await expect(page.locator(".game-shell")).toBeHidden();
      expect(
        await page.evaluate(async () => {
          const { EngineStore } = await import("/e2e/harness.ts");
          return EngineStore.Instances.length;
        }),
      ).toBe(0);
      expect(errors).toEqual([]);
    },
  );
});

test(
  "the starting screen rejects invalid imports and loads an existing save paused",
  { tag: WEBKIT },
  async ({ page }) => {
    await page.goto("/");
    await importMission(page, '{"version":0}');
    await expect(page.locator("#game-menu-status")).toContainText(
      "not a mission file",
    );
    await expect(page.locator(".game-shell")).toBeHidden();
    await page.evaluate(async () => {
      const { level, missionSource } = await import("/e2e/missions.ts");
      const mission = level();
      mission.state.tick = 60;
      mission.state.economy!.stockpiles[0].amount = 77;
      localStorage.setItem(
        "cotuw.save.manual-title",
        missionSource(mission, mission.state, {
          name: "Frontier foothold",
          savedAt: "2026-10-15T12:00:00.000Z",
        }),
      );
    });
    await page.locator("#cancel-load").click();
    await page.locator("#load-mission").click();
    const entry = page
      .locator("#save-entries li")
      .filter({ hasText: "Frontier foothold" });
    await entry.getByRole("button", { name: "Load", exact: true }).click();
    await expect(page.locator("#game-menu-title")).toHaveText("Mission loaded");
    await expect(page.locator("#materials-counter")).toHaveText("77");
    await expect(page.locator("#mission-time")).toHaveText("0:01");
    await page.locator("#inspect-loaded-mission").click();
    await expect(page.locator("#pause-mission")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator("#open-menu").click();
    await page.locator("#exit-mission").click();
    await page.locator("#new-mission").click();
    await page.locator("#start-mission").click();
    await dismissExplanation(page, "Welcome, Commander");
    await expect(page.locator("#materials-counter")).toHaveText("150");
  },
);

test(
  "keyboard navigation returns from Options and Load without dismissing the title screen",
  { tag: WEBKIT },
  async ({ page, browserName }) => {
    // WebKit follows macOS's option-tab convention for buttons.
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.goto("/");
    await expect(page.locator("#new-mission")).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.locator("#load-mission")).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.locator("#open-options")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#graphics-render-scale")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#new-mission")).toBeFocused();
    await page.keyboard.press(tab);
    await page.keyboard.press("Enter");
    await expect(page.locator("#import-mission")).toBeFocused();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.locator("#new-mission")).toBeFocused();
    await expect(page.locator("#game-menu")).toBeVisible();
    await expect(page.locator(".game-shell")).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(page.locator("#mission-introduction")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#new-mission")).toBeFocused();
    await page.keyboard.press("Enter");
    for (let step = 0; step < 3; step++) await page.keyboard.press(tab);
    await expect(page.locator("#choose-circle")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#choose-circle")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    for (let step = 0; step < 4; step++) await page.keyboard.press(tab);
    await expect(page.locator("#start-mission")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#explanation-title")).toHaveText(
      "Welcome, Guide",
    );
  },
);

test(
  "the setup screen applies difficulty independently of faction",
  { tag: WEBKIT },
  async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");
    await page.locator("#new-mission").click();
    const hard = page.locator("#difficulty-hard");
    await expect(page.locator("#difficulty-normal")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await hard.click();
    await expect(hard).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#difficulty-normal")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const width = async (selector: string) =>
      (await page.locator(selector).boundingBox())!.width;
    expect(await width("#difficulty-choices")).toBe(
      await width(".faction-choices"),
    );
    await page.locator("#choose-circle").click();
    await page.locator("#start-mission").click();
    await dismissExplanation(page, "Welcome, Guide");
    await expect(page.locator("#game-canvas")).toHaveAttribute(
      "data-difficulty",
      "hard",
    );
    expect(errors).toEqual([]);
  },
);

test(
  "the setup screen launches a skirmish against the other faction",
  { tag: WEBKIT },
  async ({ page }, info) => {
    const errors = collectPageErrors(page, { console: true });
    await page.goto("/");
    await page.locator("#new-mission").click();
    await page.locator("#mission-skirmish").click();
    await expect(page.locator("#choose-circle")).toContainText(
      "against an ARC base",
    );
    await page.locator("#choose-circle").click();
    await page.locator("#difficulty-easy").click();
    await attachScreenshot(page, info, "skirmish-setup");
    await page.locator("#start-mission").click();
    const canvas = page.locator("#game-canvas");
    await expect(canvas).toHaveAttribute("data-terrain-ready", "true");
    await expect(canvas).toHaveAttribute("data-difficulty", "easy");
    await expect(page.locator("body")).toContainText("Lifebloom");
    await page.locator("#tab-goals").click();
    await expect(page.locator("#scenario-description")).toContainText(
      "rally Sentinels near the workers",
    );
    await page.keyboard.press("Escape");
    await page.locator("#restart-mission").click();
    await expect(canvas).toHaveAttribute("data-terrain-ready", "true");
    await expect(canvas).toHaveAttribute("data-difficulty", "easy");
    expect(errors).toEqual([]);
  },
);

test.describe("skirmish links", () => {
  for (const { query, faction, resource, difficulty } of [
    {
      query: "skirmish=arc-circle",
      faction: "arc",
      resource: "Materials",
      difficulty: "normal",
    },
    {
      query: "skirmish=arc-circle&player=east&difficulty=hard",
      faction: "circle",
      resource: "Lifebloom",
      difficulty: "hard",
    },
    {
      query: "skirmish=arc-arc&player=east&difficulty=easy",
      faction: "arc",
      resource: "Materials",
      difficulty: "easy",
    },
  ])
    test(
      `${query} starts a ${faction} match`,
      { tag: WEBKIT },
      async ({ page }, info) => {
        const errors = collectPageErrors(page, { console: true });
        await page.goto(`/?${query}`);
        const canvas = page.locator("#game-canvas");
        await expect(canvas).toHaveAttribute("data-terrain-ready", "true");
        await expect(canvas).toHaveAttribute("data-models-ready", "true");
        await expect(page.locator("body")).toContainText(resource);
        await attachScreenshot(page, info, `skirmish-${faction}`);
        await page.locator("#tab-goals").click();
        await expect(page.locator("#scenario-description")).toContainText(
          faction === "circle"
            ? "rally Sentinels near the workers"
            : "Establish income and build an army",
        );
        await expect(page.locator("#scenario-goals-note")).toHaveText(
          "An owner with no completed buildings is eliminated. Not counted: Relay Station.",
        );
        await page.keyboard.press("Escape");
        await expect(page.locator("#restart-mission")).toBeVisible();
        await page.locator("#restart-mission").click();
        await expect(page.locator("#game-menu")).toBeHidden();
        await expect(canvas).toHaveAttribute("data-terrain-ready", "true");
        await expect(canvas).toHaveAttribute("data-difficulty", difficulty);
        expect(errors).toEqual([]);
      },
    );
});
