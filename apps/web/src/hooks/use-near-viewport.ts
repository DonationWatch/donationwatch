import { type RefCallback, useCallback, useState } from "react";

/** How far outside the viewport an element counts as "near". */
export const NEAR_VIEWPORT_ROOT_MARGIN = "300px 0px";

export interface NearViewportWindow {
  IntersectionObserver?: typeof IntersectionObserver;
  addEventListener: (type: "beforeprint", listener: () => void) => void;
  removeEventListener: (type: "beforeprint", listener: () => void) => void;
}

/**
 * Calls `onNear` once: the first time `element` comes within
 * {@link NEAR_VIEWPORT_ROOT_MARGIN} of the viewport, or when the page is about
 * to print. Without `IntersectionObserver` it calls `onNear` right away.
 * Returns a cleanup function that stops observing.
 */
export const observeNearViewport = (
  element: Element,
  onNear: () => void,
  win: NearViewportWindow,
): (() => void) => {
  const Observer = win.IntersectionObserver;
  if (!Observer) {
    onNear();
    return () => {};
  }

  const cleanup = () => {
    observer.disconnect();
    win.removeEventListener("beforeprint", handleNear);
  };

  function handleNear() {
    cleanup();
    onNear();
  }

  const observer = new Observer(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        handleNear();
      }
    },
    { rootMargin: NEAR_VIEWPORT_ROOT_MARGIN },
  );
  win.addEventListener("beforeprint", handleNear);
  observer.observe(element);

  return cleanup;
};

/**
 * Latches `true` once the attached element comes near the viewport (or the
 * page prints). Once latched, the ref observes nothing so mounted content
 * stays mounted. Call this above any remount (such as expanding a card) so
 * the latch survives it.
 */
export const useNearViewport = (): [boolean, RefCallback<Element>] => {
  const [isNear, setIsNear] = useState(false);
  const ref = useCallback<RefCallback<Element>>(
    (element) => {
      if (!element || isNear) return;
      return observeNearViewport(element, () => setIsNear(true), window);
    },
    [isNear],
  );
  return [isNear, ref];
};
