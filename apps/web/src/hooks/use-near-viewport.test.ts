import { describe, expect, test, vi } from "vitest";

import {
  type NearViewportWindow,
  observeNearViewport,
} from "@/hooks/use-near-viewport";

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  observed: Element[] = [];
  disconnected = false;

  constructor(
    private readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(el: Element) {
    this.observed.push(el);
  }

  disconnect() {
    this.disconnected = true;
  }

  fire(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

const createWindow = (withIntersectionObserver = true) => {
  FakeIntersectionObserver.instances = [];
  const listeners = new Map<string, Set<() => void>>();
  const win: NearViewportWindow = {
    IntersectionObserver: withIntersectionObserver
      ? (FakeIntersectionObserver as unknown as typeof IntersectionObserver)
      : undefined,
    addEventListener: (type: string, listener: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      listeners.get(type)?.delete(listener);
    },
  };
  const dispatch = (type: string) => {
    for (const listener of listeners.get(type) ?? []) listener();
  };
  const listenerCount = (type: string) => listeners.get(type)?.size ?? 0;
  return { win, dispatch, listenerCount };
};

const element = {} as Element;

describe("observeNearViewport", () => {
  test("calls onNear once the element comes within the root margin, then stops observing", () => {
    const { win, listenerCount } = createWindow();
    const onNear = vi.fn();

    observeNearViewport(element, onNear, win);
    const observer = FakeIntersectionObserver.instances[0];
    expect(observer.options?.rootMargin).toBe("300px 0px");
    expect(observer.observed).toEqual([element]);

    observer.fire(false);
    expect(onNear).not.toHaveBeenCalled();

    observer.fire(true);
    expect(onNear).toHaveBeenCalledTimes(1);
    expect(observer.disconnected).toBe(true);
    expect(listenerCount("beforeprint")).toBe(0);
  });

  test("calls onNear when the page is about to print, before it was scrolled near", () => {
    const { win, dispatch, listenerCount } = createWindow();
    const onNear = vi.fn();

    observeNearViewport(element, onNear, win);
    dispatch("beforeprint");

    expect(onNear).toHaveBeenCalledTimes(1);
    expect(FakeIntersectionObserver.instances[0].disconnected).toBe(true);
    expect(listenerCount("beforeprint")).toBe(0);
  });

  test("calls onNear immediately when IntersectionObserver is unavailable", () => {
    const { win, listenerCount } = createWindow(false);
    const onNear = vi.fn();

    observeNearViewport(element, onNear, win);

    expect(onNear).toHaveBeenCalledTimes(1);
    expect(listenerCount("beforeprint")).toBe(0);
  });

  test("never calls onNear after cleanup", () => {
    const { win, dispatch, listenerCount } = createWindow();
    const onNear = vi.fn();

    const cleanup = observeNearViewport(element, onNear, win);
    cleanup();
    dispatch("beforeprint");

    expect(onNear).not.toHaveBeenCalled();
    expect(FakeIntersectionObserver.instances[0].disconnected).toBe(true);
    expect(listenerCount("beforeprint")).toBe(0);
  });
});
