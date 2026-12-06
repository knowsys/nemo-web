import type { PointerEvent as ReactPointerEvent } from "react";

/**
 * Follows the drag of a resizer, from the press of a pointer until its release
 *
 * While it lasts, the whole page shows the cursor of the resizer and selects no text.
 */
export function followDrag(
  event: ReactPointerEvent<HTMLElement>,
  onMove: (event: PointerEvent) => void,
) {
  const resizer = event.currentTarget;
  resizer.setPointerCapture(event.pointerId);

  const onEnd = () => {
    resizer.removeEventListener("pointermove", onMove);
    resizer.removeEventListener("pointerup", onEnd);
    resizer.removeEventListener("pointercancel", onEnd);
    resizer.classList.remove("is-dragging");
    delete document.body.dataset.resizing;
  };
  resizer.addEventListener("pointermove", onMove);
  resizer.addEventListener("pointerup", onEnd);
  resizer.addEventListener("pointercancel", onEnd);
  resizer.classList.add("is-dragging");
  document.body.dataset.resizing = getComputedStyle(resizer).cursor;
}
