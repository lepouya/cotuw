import { createGraphicsOptions } from "./graphics-options";
import { createGraphicsPreferences } from "./graphics-preferences";
import type { GraphicsPreferences } from "./graphics-preferences";
import { createKeyboardOptions } from "./keyboard-options";
import { createKeyboardPreferences } from "./keyboard-preferences";
import type { KeyboardPreferences } from "./keyboard-preferences";
import { errorMessage } from "../errors";
import { createAudioControls } from "./audio-controls";
import { mountFeature } from "./dom";
import { createMatchSummary } from "./match-summary";
import { createMissionSetup } from "./mission-setup";
import { createSavePanel } from "./save-panel";
import { createTabPanels } from "./tab-navigation";
import markup from "./dialogs.html?raw";
import "./dialogs.css";

import type { MatchSummary } from "../match-summary";
import type { ScenarioPopup } from "../simulation/mission-file";
import type { MissionResult } from "../simulation/mission-result";
import type { AudioControlDevice } from "./audio-controls";
import type { FeatureScope } from "./dom";
import type { MissionChoice } from "./mission-setup";
import type { SaveOperations } from "./save-panel";

export type MenuMode = "home" | "menu" | "loaded" | "result" | "quit";
export type MenuView = {
  mode: MenuMode;
  title: string;
  description: string;
  continueLabel?: string;
  canInspect?: boolean;
  /** A finished skirmish's summary, shown above the menu actions. */
  summary?: MatchSummary;
  /** Styles a result menu by its verdict. */
  outcome?: MissionResult["kind"];
  mission?: { saveName: string; canSave: boolean; canRestart: boolean };
};

type DialogMission = {
  playing: () => boolean;
  pause: (options?: { keepInteractions?: boolean }) => void;
  resume: () => void;
  dismissPopup: (id: string) => void;
};
type DialogOptions = SaveOperations & {
  version: string;
  audio: AudioControlDevice;
  keyboard?: KeyboardPreferences;
  graphics?: GraphicsPreferences;
  /** Returns the same handle throughout a mission for pause restoration. */
  mission: () => DialogMission | undefined;
  focusWorld: () => void;
  notify: (message: string) => void;
  cancelLoad: () => void;
  start: (choice: MissionChoice) => void;
  restart: () => void;
  /** Releases the mission, then shows the title screen. */
  exitToTitle: () => Promise<void>;
  showTitle: () => void;
  quit: () => Promise<void>;
  /** Selects the title theme (undefined) or a faction preview theme in setup. */
  onMenuTheme?: (faction?: string) => void;
};
type Panel = "actions" | "save" | "load" | "options" | "setup";

const canSave = (view: MenuView) => !!view.mission?.canSave;
const onlyIn =
  (...modes: MenuMode[]) =>
  (view: MenuView) =>
    modes.includes(view.mode);
/**
 * Controls a menu view can withhold; withheld controls are hidden and
 * disabled. Child panels mark save-dependent controls `data-requires-save`.
 */
const CONTROL_RULES: Record<string, (view: MenuView) => boolean> = {
  "new-mission": onlyIn("home"),
  "open-options": (view) => view.mode === "home" || !!view.mission,
  "quit-game": onlyIn("home"),
  "inspect-loaded-mission": (view) => !!view.canInspect,
  "return-to-title": onlyIn("quit"),
  "load-mission": (view) => view.mode !== "quit",
  "resume-mission": (view) => !!view.continueLabel,
  "exit-mission": (view) => !!view.mission,
  "restart-mission": (view) => !!view.mission?.canRestart,
  "save-mission": canSave,
  "quicksave-mission": canSave,
};
const ruleFor = (control: HTMLElement) =>
  CONTROL_RULES[control.id] ??
  ("requiresSave" in control.dataset ? canSave : undefined);

/** Owns modal interaction and DOM; application operations stay in callbacks. */
export function createDialogs(host: HTMLElement, options: DialogOptions) {
  return mountFeature(host, markup, (scope) =>
    bindDialogs(host.ownerDocument, options, scope),
  );
}

function bindDialogs(
  document: Document,
  options: DialogOptions,
  { lifetime, signal, element }: FeatureScope,
) {
  const dialog = element<HTMLDialogElement>("game-menu");
  const explanation = element<HTMLDialogElement>("explanation");
  const title = element("game-menu-title");
  const description = element("game-menu-description");
  const status = element("game-menu-status");
  const actions = element("game-menu-actions");
  const optionsPanel = element("options-panel");
  const cancelOptions = element("cancel-options");
  const audioRoot = element("menu-audio");
  const keyboardRoot = element("menu-keyboard");
  const graphicsRoot = element("menu-graphics");
  const resume = element("resume-mission");
  const version = element("game-version");
  version.textContent = `Prototype demo · v${options.version}`;
  lifetime.own(createAudioControls(audioRoot, options.audio));
  const keyboard = lifetime.own(
    createKeyboardOptions(
      keyboardRoot,
      options.keyboard ?? createKeyboardPreferences(),
    ),
  );
  lifetime.own(
    createGraphicsOptions(
      graphicsRoot,
      options.graphics ?? createGraphicsPreferences(),
    ),
  );
  const optionTabs = createTabPanels(
    element("options-tabs"),
    [
      {
        tab: element<HTMLButtonElement>("options-tab-graphics"),
        panel: element("options-panel-graphics"),
      },
      {
        tab: element<HTMLButtonElement>("options-tab-audio"),
        panel: element("options-panel-audio"),
      },
      {
        tab: element<HTMLButtonElement>("options-tab-keyboard"),
        panel: element("options-panel-keyboard"),
      },
    ],
    signal,
    () => keyboard.cancel(),
  );
  const back = () => {
    if (!busy) showPanel("actions");
  };
  const savePanel = lifetime.own(
    createSavePanel(element("save-panels"), options, {
      perform,
      report,
      refresh: syncAvailability,
      back,
    }),
  );
  const summary = lifetime.own(createMatchSummary(element("menu-summary")));
  const setupPanel = lifetime.own(
    createMissionSetup(element("setup-panel"), {
      start: options.start,
      back,
      onSelectFaction: (faction) => {
        if (panel === "setup" && view?.mode === "home")
          options.onMenuTheme?.(faction);
      },
    }),
  );
  /** Each panel's exclusive content, opening focus, and replacement text. */
  const panels: Record<
    Panel,
    {
      content: HTMLElement;
      focus: () => HTMLElement | null;
      title?: string;
      description?: string;
    }
  > = {
    actions: {
      content: actions,
      focus: () =>
        view?.summary
          ? summary.selectedTab()
          : actions.querySelector("button:not([hidden]):not(:disabled)"),
    },
    ...savePanel.panels,
    ...setupPanel.panels,
    options: {
      content: optionsPanel,
      focus: () =>
        optionTabs.activePanel().querySelector("input, select, button"),
      title: "Options",
      description: "",
    },
  };
  let revision = 0;
  let disposed = false;
  let busy = false;
  let panelPending = false;
  let panel: Panel = "actions";
  let view: MenuView | undefined;
  let opener: HTMLElement | undefined;
  let menuMission: DialogMission | undefined;
  let resumeOnClose = false;
  let guideBlocked = false;
  let pendingGuide: ScenarioPopup | undefined;
  let shownGuide:
    | { popup: ScenarioPopup; mission: DialogMission; resume: boolean }
    | undefined;

  const isCurrent = (request: number) => !disposed && request === revision;
  const invalidatePanel = () => {
    revision++;
    panelPending = false;
    savePanel.clear();
    keyboard.cancel();
    options.cancelLoad();
  };
  function report(message: string) {
    if (disposed) return;
    if (dialog.open) status.textContent = message;
    else options.notify(message);
  }
  const focusedElement = () => {
    const active = document.activeElement;
    return active instanceof HTMLElement && active !== document.body
      ? active
      : undefined;
  };
  const focusPanel = () => {
    if (!dialog.open) return;
    const target = panels[panel].focus();
    (target && !target.matches(":disabled") ? target : dialog).focus();
  };
  const restoreFocus = () => {
    if (
      opener?.isConnected &&
      opener.getClientRects().length &&
      !opener.matches(":disabled")
    )
      opener.focus({ preventScroll: true });
    else options.focusWorld();
    opener = undefined;
  };
  /** Disabling a focused control drops focus to the document. */
  const restorePanelFocus = () => {
    const active = document.activeElement;
    if (dialog.open && (!dialog.contains(active) || active === dialog))
      focusPanel();
  };
  function syncAvailability() {
    for (const control of dialog.querySelectorAll<
      HTMLInputElement | HTMLButtonElement
    >("button, input")) {
      // Settings remain available during busy work.
      if (optionsPanel.contains(control) && control !== cancelOptions) continue;
      control.disabled =
        busy ||
        !view ||
        !(ruleFor(control)?.(view) ?? true) ||
        (panelPending && "panelWork" in control.dataset);
    }
  }
  const showPanel = (next: Panel) => {
    invalidatePanel();
    status.textContent = "";
    panel = next;
    dialog.classList.toggle(
      "home-menu",
      next === "actions" && view?.mode === "home",
    );
    dialog.classList.toggle("setup-menu", next === "setup");
    for (const [name, { content }] of Object.entries(panels))
      content.hidden = name !== next;
    title.textContent = panels[next].title ?? view?.title ?? "";
    description.textContent =
      panels[next].description ?? view?.description ?? "";
    description.hidden = !description.textContent;
    summary.content.hidden = next !== "actions" || !view?.summary;
    // Keep the title overture playing on setup entry until the player picks a faction.
    if (view?.mode === "home" && next !== "setup")
      options.onMenuTheme?.(undefined);
    syncAvailability();
    focusPanel();
  };

  /** Runs work for the current panel; `lock` disables other panel work. */
  async function perform(
    work: (current: () => boolean) => Promise<void>,
    lock = false,
  ) {
    if (disposed || busy || (lock && panelPending)) return;
    const request = revision;
    if (lock) {
      panelPending = true;
      syncAvailability();
    }
    try {
      await work(() => isCurrent(request));
    } catch (error) {
      if (isCurrent(request)) report(errorMessage(error));
    } finally {
      if (lock && isCurrent(request)) {
        panelPending = false;
        syncAvailability();
        restorePanelFocus();
      }
    }
  }

  function showGuide() {
    const mission = options.mission();
    if (
      disposed ||
      busy ||
      guideBlocked ||
      !mission ||
      !pendingGuide ||
      dialog.open ||
      explanation.open
    )
      return;
    const popup = pendingGuide;
    pendingGuide = undefined;
    opener = focusedElement();
    shownGuide = { popup, mission, resume: mission.playing() };
    // Placement continues after the explanation of it.
    mission.pause({ keepInteractions: true });
    element("explanation-title").textContent = popup.title;
    element("explanation-text").textContent = popup.text;
    explanation.showModal();
    element("dismiss-explanation").focus();
  }
  function dismissGuide() {
    if (busy || !shownGuide) return;
    const shown = shownGuide;
    shownGuide = undefined;
    explanation.close();
    if (shown.mission === options.mission()) {
      shown.mission.dismissPopup(shown.popup.id);
      if (shown.resume) shown.mission.resume();
    }
    restoreFocus();
  }
  function closeMenu(continueMission: boolean) {
    if (busy || !view) return;
    invalidatePanel();
    dialog.close();
    if (continueMission) {
      guideBlocked = false;
      if (menuMission === options.mission()) menuMission?.resume();
    }
    restoreFocus();
    showGuide();
  }
  /** Escape backs out of a panel, then closes only the pause menu. */
  function cancelMenu() {
    if (busy) return;
    if (panel !== "actions") showPanel("actions");
    else if (view?.mode === "menu") closeMenu(resumeOnClose);
  }
  const click = (id: string, action: () => void) =>
    element(id).addEventListener(
      "click",
      () => {
        if (!busy) action();
      },
      { signal },
    );
  const onEscape = (target: HTMLDialogElement, action: () => void) => {
    target.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape") return;
        // Repeated native close requests can become non-cancelable.
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) action();
      },
      { signal },
    );
    target.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        action();
      },
      { signal },
    );
  };
  onEscape(dialog, cancelMenu);
  onEscape(explanation, dismissGuide);
  click("dismiss-explanation", dismissGuide);
  click("resume-mission", () =>
    closeMenu(view?.mode === "menu" ? resumeOnClose : true),
  );
  click("inspect-loaded-mission", () => closeMenu(false));
  click("new-mission", () => showPanel("setup"));
  click("restart-mission", options.restart);
  click("exit-mission", () => void perform(options.exitToTitle));
  click("quit-game", () => void perform(options.quit));
  click("return-to-title", options.showTitle);
  click("open-options", () => {
    optionTabs.select(0);
    showPanel("options");
  });
  click("cancel-options", back);
  click("load-mission", () => {
    showPanel("load");
    void savePanel.showSaves();
  });
  click("save-mission", () => {
    showPanel("save");
    savePanel.suggestName(view?.mission?.saveName ?? "Mission");
  });
  click("quicksave-mission", savePanel.quicksave);

  const resetMission = () => {
    if (disposed) return;
    invalidatePanel();
    pendingGuide = shownGuide = undefined;
    resumeOnClose = guideBlocked = false;
    menuMission = undefined;
    view = undefined;
    summary.show(undefined);
    opener = undefined;
    explanation.close();
    dialog.close();
    status.textContent = "";
  };
  lifetime.defer(() => {
    try {
      resetMission();
    } finally {
      disposed = true;
    }
  });
  return {
    showMenu: (next: MenuView) => {
      if (
        disposed ||
        (next.mode === "menu" && (busy || dialog.open || explanation.open))
      )
        return;
      if (shownGuide) {
        // A result preempts the guide, which returns after continuation.
        pendingGuide = shownGuide.popup;
        shownGuide = undefined;
        explanation.close();
      } else if (!dialog.open) opener = focusedElement();
      menuMission = options.mission();
      resumeOnClose = next.mode === "menu" && !!menuMission?.playing();
      if (next.mission) menuMission?.pause();
      if (next.mode === "result") guideBlocked = true;
      view = next;
      for (const control of dialog.querySelectorAll<HTMLElement>(
        "button, input",
      )) {
        const available = ruleFor(control);
        if (available) control.hidden = !available(next);
      }
      resume.textContent =
        next.mode === "menu" && !resumeOnClose
          ? "Close"
          : (next.continueLabel ?? "Resume");
      // Continuing play leads any menu that offers it.
      resume.classList.toggle("primary-action", !!next.continueLabel);
      version.hidden = !!next.mission;
      dialog.classList.toggle("title-menu", !next.mission);
      dialog.classList.toggle("result-menu", !!next.summary);
      if (next.outcome) dialog.dataset.outcome = next.outcome;
      else delete dialog.dataset.outcome;
      summary.show(next.summary);
      if (!dialog.open) dialog.showModal();
      showPanel("actions");
    },
    offerGuide: (popup: ScenarioPopup) => {
      if (disposed) return;
      pendingGuide = popup;
      showGuide();
    },
    report,
    setBusy: (value: boolean) => {
      if (disposed) return;
      const wasBusy = busy;
      busy = value;
      syncAvailability();
      if (wasBusy && !busy) restorePanelFocus();
      if (!busy) showGuide();
    },
    resetMission,
  };
}
