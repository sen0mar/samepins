import { useEffect, useRef, type ReactNode } from 'react';

/** The heading of what has just replaced a form. It takes the keyboard's place, which went with it. */
export function StepHeading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <h2 ref={heading} tabIndex={-1} className="text-xl outline-none">
      {children}
    </h2>
  );
}
