import { customType } from 'drizzle-orm/pg-core';

export interface Location {
  latitude: number;
  longitude: number;
}

/**
 * A point on the globe. Postgres sends it as hexadecimal EWKB: 1 byte for the byte order (always
 * little-endian here), 4 for the type, 4 for the coordinate system, then the two numbers.
 */
export const location = customType<{ data: Location; driverData: string }>({
  dataType: () => 'geography(Point, 4326)',

  toDriver: ({ latitude, longitude }) =>
    `SRID=4326;POINT(${String(longitude)} ${String(latitude)})`,

  fromDriver: (value) => {
    const bytes = Buffer.from(value, 'hex');

    return { longitude: bytes.readDoubleLE(9), latitude: bytes.readDoubleLE(17) };
  },
});
