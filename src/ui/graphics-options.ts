import { createButton, createElement as el, mountFeature } from "./dom";
import { bindBuildingAnimationControl } from "./building-animation-control";
import { isRenderScale, RENDER_SCALES } from "./graphics-preferences";
import "./graphics-options.css";

import type { GraphicsPreferences } from "./graphics-preferences";

export function createGraphicsOptions(
  root: HTMLElement,
  preferences: GraphicsPreferences,
) {
  return mountFeature(root, "", ({ lifetime, signal }) => {
    const view = root.ownerDocument.defaultView;
    const reducedMotionQuery = view?.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    );
    const scale = el(
      "select",
      { id: "graphics-render-scale" },
      ...Object.entries(RENDER_SCALES).map(([value, name]) =>
        el("option", { value }, name),
      ),
    );
    const shadows = el("input", {
      id: "graphics-contact-shadows",
      type: "checkbox",
    });
    const wildlife = el("input", {
      id: "graphics-ambient-wildlife",
      type: "checkbox",
    });
    const animations = el("input", {
      id: "graphics-building-animations",
      type: "checkbox",
    });
    const motionNote = el(
      "p",
      { id: "graphics-motion-note", class: "muted", hidden: true },
      "Paused while system reduced motion is enabled.",
    );
    const reset = createButton("Reset graphics defaults", {
      id: "graphics-reset",
    });

    const sync = () => {
      const current = preferences.settings();
      scale.value = current.renderScale;
      shadows.checked = current.contactShadows;
      wildlife.checked = current.ambientWildlife;
    };

    const listen = { signal };
    scale.addEventListener(
      "change",
      () => {
        if (isRenderScale(scale.value))
          preferences.update({ renderScale: scale.value });
      },
      listen,
    );
    shadows.addEventListener(
      "change",
      () => preferences.update({ contactShadows: shadows.checked }),
      listen,
    );
    wildlife.addEventListener(
      "change",
      () => preferences.update({ ambientWildlife: wildlife.checked }),
      listen,
    );
    reset.addEventListener("click", () => preferences.reset(), listen);
    lifetime.defer(preferences.onChange(sync));
    lifetime.defer(
      bindBuildingAnimationControl(
        animations,
        preferences,
        reducedMotionQuery,
        motionNote,
      ),
    );

    root.append(
      el(
        "fieldset",
        {
          id: "graphics-options",
          class: "graphics-options",
          "aria-label": "Graphics options",
        },
        el("legend", { class: "section-label" }, "Graphics"),
        el(
          "label",
          { class: "graphics-scale", for: "graphics-render-scale" },
          "Render scale",
          scale,
        ),
        el("label", { class: "graphics-toggle" }, shadows, "Contact shadows"),
        el("label", { class: "graphics-toggle" }, wildlife, "Ambient wildlife"),
        el(
          "label",
          { class: "graphics-toggle" },
          animations,
          "Building idle animations",
        ),
        motionNote,
        reset,
      ),
    );
    sync();
    return {};
  });
}
