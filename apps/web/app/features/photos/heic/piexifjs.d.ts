/** The little we use of it. The package has no types of its own. */
declare module 'piexifjs' {
  type Rational = [number, number];

  interface Exif {
    '0th': Record<number, string | number>;
    GPS: Record<number, string | Rational[]>;
  }

  const piexif: {
    /** One character per byte. */
    dump: (exif: Exif) => string;
    ImageIFD: { Make: number; Model: number; Orientation: number };
    GPSIFD: {
      GPSLatitudeRef: number;
      GPSLatitude: number;
      GPSLongitudeRef: number;
      GPSLongitude: number;
    };
    GPSHelper: { degToDmsRational: (degrees: number) => Rational[] };
  };

  export default piexif;
}
