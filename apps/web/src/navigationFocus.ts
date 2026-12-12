export type MenuDirection = "left" | "right" | "up" | "down";

const focusable =
  "button, a[href], input:not([type=hidden]), select, textarea, [tabindex]";

export function focusTargets(scope: HTMLElement) {
  return [...scope.querySelectorAll<HTMLElement>(focusable)].filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(":disabled, [aria-disabled=true]") &&
      !element.closest("[inert], [data-controller-skip]") &&
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility === "visible",
  );
}

export function focusControl(element: HTMLElement) {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function defaultControl(
  scope: HTMLElement,
  targets: HTMLElement[],
  waitForPrimary = false,
) {
  const primary = targets.find((element) =>
    element.hasAttribute("data-controller-start"),
  );
  if (
    primary ||
    (waitForPrimary && scope.querySelector("[data-controller-start]"))
  )
    return primary;
  return (
    targets.find(
      (element) =>
        element.closest("main") && scope.contains(element.closest("main")),
    ) ?? targets[0]
  );
}

export function moveFocus(scope: HTMLElement, direction: MenuDirection) {
  const targets = focusTargets(scope);
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !targets.includes(active)) {
    const first = defaultControl(scope, targets);
    if (!first) return false;
    focusControl(first);
    return true;
  }
  const origin = active.getBoundingClientRect();
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "left" || direction === "up" ? -1 : 1;
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const candidate of targets) {
    if (candidate === active) continue;
    const target = candidate.getBoundingClientRect();
    const dx = (target.left + target.right - origin.left - origin.right) / 2;
    const dy = (target.top + target.bottom - origin.top - origin.bottom) / 2;
    const forward = sign * (horizontal ? dx : dy);
    if (forward <= 2) continue;
    const side = Math.abs(horizontal ? dy : dx);
    const overlap = horizontal
      ? Math.min(origin.bottom, target.bottom) -
        Math.max(origin.top, target.top)
      : Math.min(origin.right, target.right) -
        Math.max(origin.left, target.left);
    const score = forward + side * (overlap > 0 ? 1 : 3);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  if (!best) return false;
  focusControl(best);
  return true;
}

type Adjustable = HTMLSelectElement | HTMLInputElement;

export function isAdjustable(element: HTMLElement): element is Adjustable {
  return (
    element instanceof HTMLSelectElement ||
    (element instanceof HTMLInputElement &&
      ["range", "number", "date"].includes(element.type))
  );
}

export function stepControl(element: Adjustable, step: number) {
  const before = element.value;
  if (element instanceof HTMLSelectElement) {
    const options = [...element.options];
    let next = element.selectedIndex + step;
    while (
      options[next] &&
      (options[next].disabled || options[next].closest("optgroup:disabled"))
    )
      next += step;
    if (options[next]) element.selectedIndex = next;
  } else {
    const count = element.type === "range" ? 5 : 1;
    if (step > 0) element.stepUp(count);
    else element.stepDown(count);
  }
  if (element.value === before) return false;
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
