import { useTranslation } from 'react-i18next';
import { cn } from '~/lib/utils';
import type { MapCanvasProps } from './map-canvas';
import { useMapCanvas } from './use-map-canvas';

export interface WorldMapProps extends Omit<MapCanvasProps, 'onFail'> {
  /** Gives the map its size, before and after it loads, so nothing on the page moves. */
  className: string;
}

/**
 * A map of the world in our style (docs/frontend/platform.md "Maps"). Its code loads when it comes
 * into view. The page around it must say in words what the map shows. Needs the texts `map`.
 */
export function WorldMap({ className, ...map }: WorldMapProps) {
  const { t } = useTranslation('map');
  const { ref, Canvas, hasFailed, fail } = useMapCanvas();

  return (
    <div ref={ref} className={cn('relative overflow-hidden bg-map-land', className)}>
      {hasFailed && (
        <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm">
          {t('failed')}
        </p>
      )}
      {!hasFailed && Canvas && <Canvas {...map} onFail={fail} />}
    </div>
  );
}
