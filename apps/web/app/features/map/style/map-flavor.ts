import type { Flavor } from '@protomaps/basemaps';
import type { MapColours } from './map-colours';

/** The same colour for all of these. A name that Flavor needs and nobody paints is a type error. */
const paint = <Name extends string>(colour: string, names: readonly Name[]) =>
  Object.fromEntries(names.map((name) => [name, colour])) as Record<Name, string>;

const LAND = [
  ...(['background', 'earth', 'hospital', 'industrial', 'school', 'pedestrian'] as const),
  ...(['glacier', 'sand', 'beach', 'aerodrome', 'military', 'pier'] as const),
] as const;

const PARK = ['park_a', 'park_b', 'wood_a', 'wood_b', 'scrub_a', 'scrub_b', 'zoo'] as const;

const ROAD = [
  ...(['other', 'minor_service', 'minor_a', 'minor_b', 'link', 'major', 'highway'] as const),
  ...(['tunnel_other', 'tunnel_minor', 'tunnel_link', 'tunnel_major', 'tunnel_highway'] as const),
  ...(['bridges_other', 'bridges_minor', 'bridges_link', 'bridges_major'] as const),
  'bridges_highway',
] as const;

const ROAD_CASING = [
  ...(['minor_service_casing', 'minor_casing', 'link_casing'] as const),
  ...(['major_casing_early', 'major_casing_late'] as const),
  ...(['highway_casing_early', 'highway_casing_late'] as const),
  ...(['tunnel_other_casing', 'tunnel_minor_casing', 'tunnel_link_casing'] as const),
  ...(['tunnel_major_casing', 'tunnel_highway_casing'] as const),
  ...(['bridges_other_casing', 'bridges_minor_casing', 'bridges_link_casing'] as const),
  ...(['bridges_major_casing', 'bridges_highway_casing'] as const),
  ...(['buildings', 'runway', 'railway'] as const),
] as const;

const LABEL = [
  ...(['roads_label_minor', 'roads_label_major', 'subplace_label', 'city_label'] as const),
  ...(['state_label', 'country_label', 'address_label'] as const),
] as const;

const LABEL_HALO = [
  ...(['roads_label_minor_halo', 'roads_label_major_halo', 'subplace_label_halo'] as const),
  ...(['city_label_halo', 'state_label_halo', 'address_label_halo'] as const),
] as const;

/** Our colours in the form Protomaps' layers want them: a quiet map, so our pins stand out. */
export function mapFlavor(colours: MapColours): Flavor {
  const { land, park } = colours;

  return {
    ...paint(land, LAND),
    ...paint(park, PARK),
    ...paint(colours.water, ['water']),
    ...paint(colours.road, ROAD),
    ...paint(colours['road-casing'], ROAD_CASING),
    ...paint(colours.boundary, ['boundaries']),
    ...paint(colours.label, LABEL),
    ...paint(colours['label-halo'], LABEL_HALO),
    ...paint(colours['water-label'], ['ocean_label']),
    // Seen from far away, before there are parks.
    landcover: {
      ...paint(land, ['barren', 'farmland', 'glacier', 'urban_area']),
      ...paint(park, ['forest', 'grassland', 'scrub']),
    },
    regular: 'Noto Sans Medium',
  };
}
