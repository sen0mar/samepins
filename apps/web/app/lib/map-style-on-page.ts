/**
 * The emergency switch of the map, which only the server knows (docs/frontend/platform.md "Maps"):
 * the first page a visitor opens carries it for the next ones (`data-map-style`, root.tsx).
 */
export const mapStyleOnPage = (): string | undefined =>
  document.documentElement.dataset['mapStyle'];
