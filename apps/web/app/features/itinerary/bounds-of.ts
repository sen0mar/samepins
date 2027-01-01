interface Place {
  latitude: number;
  longitude: number;
}

/** The smallest box with all these places in it. */
export function boundsOf(
  places: Place[],
): [west: number, south: number, east: number, north: number] {
  const latitudes = places.map(({ latitude }) => latitude);
  const longitudes = places.map(({ longitude }) => longitude);

  return [
    Math.min(...longitudes),
    Math.min(...latitudes),
    Math.max(...longitudes),
    Math.max(...latitudes),
  ];
}
