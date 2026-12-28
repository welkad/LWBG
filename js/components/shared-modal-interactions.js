// js/components/shared-modal-interactions.js
// Shared focus-trapping, keyboard, and backdrop/contextmenu helpers for modals.

const FOCUSABLE_SELECTORS = [  
  "button:not([disabled])",
  "[href]",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

/**
 * Check if an HTML element is disabled.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
function isElementDisabled(el) {
  if (
    el instanceof HTMLButtonElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    return el.disabled;
  }
  return el.hasAttribute("disabled");
}

/**
 * Collect visible, enabled focusable elements inside a root container.
 * @param {ParentNode | null | undefined} root
 * @returns {HTMLElement[]}
 */
export function getFocusableElements(root) {
  if (!root) return [];

  return /** @type {HTMLElement[]} */ (
    Array.from(root.querySelectorAll(FOCUSABLE_SELECTORS)).filter((el) => {
      if (!(el instanceof HTMLElement)) return false;
      if (isElementDisabled(el)) return false;
      if (el.offsetParent === null) return false;
      return getComputedStyle(el).visibility !== "hidden";
    })
  );
}

/**
 * Trap Tab / Shift+Tab cycling inside a modal host.
 * @param {HTMLElement} host
 * @param {KeyboardEvent} event
 * @param {ParentNode} [scope]
 * @returns {boolean} True if handled
 */
export function trapTabKey(host, event, scope = host) {
  if (event.key !== "Tab") return false;

  const focusables = getFocusableElements(scope);
  if (focusables.length === 0) return false;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;

  if (event.shiftKey) {
    if (!active || !host.contains(active) || active === first) {
      event.preventDefault();
      last.focus();
      return true;
    }
  } else if (!active || !host.contains(active) || active === last) {
    event.preventDefault();
    first.focus();
    return true;
  }

  return false;
}

/**
 * Focus first matching modal candidate, falling back to first focusable element.
 * @param {ParentNode | null | undefined} root
 * @param {string[]} selectors
 * @param {{
 *  delayMs?: number,
 *  useRaf?: boolean,
 *  selectText?: boolean,
 *  preventScroll?: boolean,
 *  isActive?: () => boolean,
 * }} [options]
 */
export function focusInitialElement(root, selectors, options = {}) {
  if (!root) return;

  const {
    delayMs = 0,
    useRaf = false,
    selectText = false,
    preventScroll = false,
    isActive,
  } = options;

  const applyFocus = () => {
    if (isActive && !isActive()) return;

    let target = /** @type {HTMLElement | null} */ (null);
    for (const selector of selectors) {
      const candidate = /** @type {HTMLElement | null} */ (
        root.querySelector(selector)
      );
      if (!candidate) continue;
      if (isElementDisabled(candidate)) continue;
      if (candidate.offsetParent === null) continue;
      if (getComputedStyle(candidate).visibility === "hidden") continue;
      target = candidate;
      break;
    }

    if (!target) {
      target = getFocusableElements(root)[0] ?? null;
    }

    if (!target) return;
    target.focus({ preventScroll });

    if (!target.matches(":focus-visible")) {
      target.dataset.initialFocus = "true";
      const clearInitialFocus = () => {
        delete target.dataset.initialFocus;
        target.removeEventListener("blur", clearInitialFocus);
        target.removeEventListener("pointerdown", clearInitialFocus);
      };
      target.addEventListener("blur", clearInitialFocus, { once: true });
      target.addEventListener("pointerdown", clearInitialFocus, { once: true });
    }

    if (selectText && target instanceof HTMLInputElement) {
      target.select();
    }
  };

  if (useRaf) {
    requestAnimationFrame(applyFocus);
    return;
  }

  if (delayMs > 0) {
    setTimeout(applyFocus, delayMs);
    return;
  }

  applyFocus();
}

/**
 * Check if currently focused element is a button-like control.
 * @param {Element | null} active
 * @returns {boolean}
 */
export function isButtonLikeElement(active) {
  if (!(active instanceof HTMLElement)) return false;
  if (active instanceof HTMLButtonElement) return true;
  return /** @type {HTMLElement} */ (active)
    .getAttribute("role") === "button";
}

/**
 * Bind capture-phase Escape + Tab trapping (and optional custom key handler)
 * @param {{
 *  host: HTMLElement,
 *  onEscape: (event: KeyboardEvent) => void,
 *  onKeyDown?: (event: KeyboardEvent) => boolean | void,
 *  trapScope?: () => ParentNode | null,
 *  isSuspended?: () => boolean,
 * }} config
 */
export function attachModalKeyController(config) {
  const {
    host,
    onEscape,
    onKeyDown,
    trapScope,
    isSuspended,
  } = config;

  const handler = (/** @type {KeyboardEvent} */ event) => {
    if (!host.isConnected) return;
    if (host.style.display === "none") return;
    if (isSuspended?.()) return;

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onEscape(event);
      return;
    }

    const scope = trapScope?.() ?? host;
    if (trapTabKey(host, event, scope)) {
      event.stopPropagation();
      return;
    }

    if (onKeyDown?.(event)) {
      event.stopPropagation();
    }
  };

  document.addEventListener("keydown", handler, { capture: true });

  return () => {
    document.removeEventListener("keydown", handler, { capture: true });
  };
}

/**
 * Bind consistent backdrop click and contextmenu dismissal for modal host.
 * @param {{
 *  host: HTMLElement,
 *  onDismiss: () => void,
 *  dismissSelectors?: string[],
 *  isDismissBlocked?: () => boolean,
 *  stopBackdropClick?: boolean,
 * }} config
 */
export function attachModalDismissListeners(config) {
  const {
    host,
    onDismiss,
    dismissSelectors = [".modal-backdrop", "#modal-close", "#modal-cancel"],
    isDismissBlocked,
    stopBackdropClick = false,
  } = config;

  const onClick = (/** @type {MouseEvent} */ event) => {
    if (!host.isConnected) return;
    const target = /** @type {HTMLElement | null} */ (event.target);
    if (!target) return;

    const matched = dismissSelectors.some((selector) => 
      selector === ".modal-backdrop"
        ? target.classList.contains("modal-backdrop")
        : Boolean(target.closest(selector)),
    );

    if (!matched) return;
    if (target.classList.contains("modal-backdrop") && isDismissBlocked?.()) {
      return;
    }

    if (stopBackdropClick && target.classList.contains("modal-backdrop")) {
      event.preventDefault();
      event.stopPropagation();
    }

    onDismiss();
  };

  const onContextMenu = (/** @type {MouseEvent} */ event) => {
    if (!host.isConnected) return;
    event.preventDefault();
    onDismiss();
  };

  host.addEventListener("click", onClick);
  host.addEventListener("contextmenu", onContextMenu);

  return () => {
    host.removeEventListener("click", onClick);
    host.removeEventListener("contextmenu", onContextMenu);
  };
}

/**
 * Helper to resolve deepest focused HTMLElement across shadow DOM boundaries.
 * @param {Document | ShadowRoot} [root]
 * @returns {HTMLElement | null}
 */
export function getDeepActiveElement(root = document) {
  let current = /** @type {Element | null} */ (root.activeElement);
  while (current instanceof HTMLElement && current.shadowRoot?.activeElement) {
    current = current.shadowRoot.activeElement;
  }
  return current instanceof HTMLElement ? current : null;
}

/**
 * Handle ArrowLeft and ArrowRight on toggle switches inside a modal scope.
 * Returns true when handled so attachModalKeyController stops propagation.
 * @param {KeyboardEvent} event
 * @param {{
 *  root: ParentNode | null | undefined,
 *  selector?: string,
 *  onToggle: (
 *    switchEl: HTMLElement, nextChecked: boolean, event: KeyboardEvent) => void,
 *  getChecked?: (switchEl: HTMLElement) => boolean,
 *  isDisabled?: (switchEl: HTMLElement) => boolean,
 * }} config
 * @returns {boolean}
 */
export function handleSwitchArrowKey(event, config) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
    return false;
  }

  const {
    root,
    selector = '[role="switch"], [data-toggle-switch]',
    onToggle,
    getChecked,
    isDisabled,
  } = config;

  if (!root) return false;
  const active = getDeepActiveElement(document);
  if (!(active instanceof HTMLElement)) return false;
  const switchEl = /** @type {HTMLElement | null} */ (active.closest(selector));
  if (!switchEl || !root.contains(switchEl)) return false;
  if (isDisabled?.(switchEl) ?? isElementDisabled(switchEl)) {
    return false;
  }
  if (switchEl.getAttribute("aria-disabled") === "true") {
    return false;
  }

  const currentChecked = getChecked
    ? getChecked(switchEl)
    : switchEl instanceof HTMLInputElement
      ? switchEl.checked
      : switchEl.getAttribute("aria-checked") === "true";

  const nextChecked = event.key === "ArrowRight";
  if (nextChecked === currentChecked) {
    // Consume key so it doesn't leak, or return false for another handler
    event.preventDefault();
    return true;
  }

  event.preventDefault();
  onToggle(switchEl, nextChecked, event);
  return true;
}