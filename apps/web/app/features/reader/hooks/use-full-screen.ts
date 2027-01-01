import { useEffect, useRef, useState } from 'react';

/**
 * Something over the whole page, until Escape. Not the browser's own: iPhones only have it for videos.
 * Give `ref` to what is shown: meanwhile, a keyboard or screen reader can't reach the page behind it.
 */
export function useFullScreen() {
  const ref = useRef<HTMLElement>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    if (!isFullScreen || !ref.current) return;

    const closeWithEscape = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') setIsFullScreen(false);
    };
    const giveBack = setAside(everythingAround(ref.current));
    document.addEventListener('keydown', closeWithEscape);
    // The page behind must not scroll along.
    document.body.style.overflow = 'hidden';

    return () => {
      giveBack();
      document.removeEventListener('keydown', closeWithEscape);
      document.body.style.overflow = '';
    };
  }, [isFullScreen]);

  return { ref, isFullScreen, setIsFullScreen };
}

/** What is next to an element, next to its parent, and so on up to the page. */
function everythingAround(element: Element): Element[] {
  const parent = element.parentElement;
  if (!parent || element === document.body) return [];

  const siblings = [...parent.children].filter((child) => child !== element);

  return [...siblings, ...everythingAround(parent)];
}

/** Returns how to undo it, without touching what was set aside before. */
function setAside(elements: Element[]): () => void {
  const changed = elements.filter((element) => !element.hasAttribute('inert'));
  for (const element of changed) element.setAttribute('inert', '');

  return () => {
    for (const element of changed) element.removeAttribute('inert');
  };
}
