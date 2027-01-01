import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { diameterOf, MapMarks } from './map-marks';

vi.mock('react-map-gl/maplibre', () => ({
  Marker: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
    <div data-testid="mark" role="presentation" onClick={onClick}>
      {children}
    </div>
  ),
  useMap: () => ({ current: { getZoom: () => 10, on: vi.fn(), off: vi.fn() } }),
}));

const lisbon = { latitude: 38.7, longitude: -9.15 };

it('draws a number for an exact place, and an empty circle for an area', () => {
  render(
    <MapMarks pins={[{ ...lisbon, number: 3, day: 9 }]} areas={[{ ...lisbon, radiusKm: 5 }]} />,
  );
  const [area, pin] = screen.getAllByTestId('mark');

  expect(area).toHaveTextContent('');
  expect(pin).toHaveTextContent('3');
  // The ninth day has the colour of the first again.
  expect(pin?.firstChild).toHaveClass('bg-day-1');
});

it('tells which pin is pressed, and sets apart the chosen one and the other days', () => {
  const onSelect = vi.fn();
  const pins = [1, 2, 3].map((number) => ({ ...lisbon, number, day: number === 3 ? 2 : 1 }));
  render(<MapMarks pins={pins} activeDay={1} selected={2} onSelect={onSelect} />);
  const [first, second, third] = screen.getAllByTestId('mark');

  if (first) fireEvent.click(first);

  expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
  expect(first?.firstChild).toHaveClass('size-7');
  expect(second?.firstChild).toHaveClass('size-10');
  expect(third?.firstChild).toHaveClass('opacity-60');
});

it('keeps an area as large as it is on the ground', () => {
  const area = { ...lisbon, radiusKm: 5 };

  expect(diameterOf(area, 11) / diameterOf(area, 10)).toBeCloseTo(2, 1);
  expect(diameterOf(area, 2)).toBe(44);
});
