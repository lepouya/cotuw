import type { GraphicsPreferences } from "./graphics-preferences";

/** Keeps each animation checkbox in sync with the shared preference. */
export function bindBuildingAnimationControl(
  input: HTMLInputElement,
  preferences: GraphicsPreferences,
  reducedMotion: MediaQueryList | undefined,
  note?: HTMLElement,
) {
  const controller = new AbortController();
  const { signal } = controller;
  const sync = () => {
    const reduced = reducedMotion?.matches ?? false;
    input.disabled = reduced;
    input.checked = !reduced && preferences.settings().buildingAnimations;
    if (note) note.hidden = !reduced;
  };
  const unsubscribe = preferences.onChange(sync);
  reducedMotion?.addEventListener("change", sync, { signal });
  input.addEventListener(
    "change",
    () => preferences.update({ buildingAnimations: input.checked }),
    { signal },
  );
  sync();
  return () => {
    controller.abort();
    unsubscribe();
  };
}
