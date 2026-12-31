/** The map's code is larger than the rest of the app: only a page that shows a map gets it. */
export const loadMapCanvas = async () => (await import('./map-canvas')).MapCanvas;
