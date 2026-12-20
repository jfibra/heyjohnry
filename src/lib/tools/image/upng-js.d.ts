/** The parts of upng-js (MIT) the image compressor uses. */
declare module "upng-js" {
  interface Decoded {
    width: number;
    height: number;
    depth: number;
    ctype: number;
    tabs: Record<string, unknown> & { PLTE?: number[] };
    data: ArrayBuffer;
  }
  const UPNG: {
    /** RGBA frames → PNG. `colors` 0 is lossless; 2–256 reduces to that many colors (a palette PNG). */
    encode(frames: ArrayBuffer[], width: number, height: number, colors: number, delays?: number[], forbidPlte?: boolean): ArrayBuffer;
    decode(png: ArrayBuffer): Decoded;
    toRGBA8(img: Decoded): ArrayBuffer[];
  };
  export default UPNG;
}
