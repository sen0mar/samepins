import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { loadMapCanvas } from './load-map-canvas';
import type { MapCanvasProps } from './map-canvas';

/** Starts loading a little before the visitor gets there. */
const EARLY = '200px';

/** Loads the map's code when `ref` comes near the screen, and says when there can be no map. */
export function useMapCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  const [Canvas, setCanvas] = useState<ComponentType<MapCanvasProps>>();
  const [hasFailed, setHasFailed] = useState(false);

  const fail = useCallback(() => {
    setHasFailed(true);
  }, []);

  useEffect(() => {
    if (!ref.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;

        observer.disconnect();
        loadMapCanvas().then((loaded) => {
          setCanvas(() => loaded);
        }, fail);
      },
      { rootMargin: EARLY },
    );
    observer.observe(ref.current);

    return () => {
      observer.disconnect();
    };
  }, [fail]);

  return { ref, Canvas, hasFailed, fail };
}
