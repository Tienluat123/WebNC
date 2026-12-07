import { useLayoutEffect, useRef, useState } from 'react';

/** Expand the existing panel so the Leaflet instance and selections survive. */
export function useMapExpansion() {
  const panel = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    if (!expanded || !panel.current) return;
    const element = panel.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const outside: [HTMLElement, boolean][] = [];
    // Disable every branch outside this panel, including app navigation.
    for (
      let branch = element;
      branch.parentElement;
      branch = branch.parentElement
    ) {
      for (const sibling of branch.parentElement.children) {
        if (sibling !== branch && sibling instanceof HTMLElement) {
          outside.push([sibling, sibling.inert]);
          sibling.inert = true;
        }
      }
      if (branch.parentElement === document.body) break;
    }
    document.body.style.overflow = 'hidden';
    element.querySelector<HTMLButtonElement>('.map-expand')?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setExpanded(false);
      } else if (event.key === 'Tab') {
        const controls = Array.from(
          element.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], summary, [tabindex="0"]',
          ),
        ).filter(
          (control) =>
            control.getClientRects().length && !control.closest('[inert]'),
        );
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      outside.forEach(([sibling, inert]) => (sibling.inert = inert));
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, [expanded]);

  return { panel, expanded, setExpanded };
}
