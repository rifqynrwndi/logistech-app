"use client";

import { useEffect, type RefObject } from "react";

/**
 * Keep the keyboard-active option visible inside a scrollable dropdown.
 */
export function useScrollActiveOption(
  containerRef: RefObject<HTMLElement | null>,
  activeIndex: number,
  active: boolean,
  attribute = "data-option-index",
) {
  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const option = container.querySelector<HTMLElement>(
      `[${attribute}="${activeIndex}"]`,
    );
    if (!option) return;

    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < container.scrollTop) {
      container.scrollTop = top;
    } else if (bottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = bottom - container.clientHeight;
    }
  }, [containerRef, activeIndex, active, attribute]);
}
