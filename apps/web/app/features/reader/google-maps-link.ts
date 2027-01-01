interface Place {
  latitude: number;
  longitude: number;
}

/** Opens the app on a phone that has it (developers.google.com/maps/documentation/urls). */
export function googleMapsLink({ latitude, longitude }: Place): string {
  const query = new URLSearchParams({
    api: '1',
    query: `${String(latitude)},${String(longitude)}`,
  });

  return `https://www.google.com/maps/search/?${query.toString()}`;
}
