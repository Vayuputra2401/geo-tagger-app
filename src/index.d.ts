// Type declarations for terrastamp.

export interface Facts {
  lat: number;
  lon: number;
  alt?: number | null;
  /** Reported accuracy in metres. */
  acc?: number;
  /** Local time, "YYYY:MM:DD HH:MM:SS". */
  when: string;
  /** UTC offset, "+05:30". */
  offset: string;
  /** Where the position and time came from. */
  source?: string;
  raw?: unknown;
}

export interface Place {
  desc: { title: string; line: string } | null;
  /** Which resolver gave the address. */
  source: string;
  near: Array<{ km: number; name: string; pin: number; district: string; state: string }>;
  saved: { p: SavedPlace; d: number } | null;
}

export interface SavedPlace { name: string; addr: string; lat: number; lon: number; [k: string]: unknown }

export interface CaptionLine { text: string; style?: 'title' | 'body' }

export interface Branding { show?: boolean; label?: string; footer?: string; color?: string }

export interface TimeOptions { hour12?: boolean; dateOrder?: 'dmy' | 'mdy' | 'ymd'; locale?: string }

/** Parts of the stamp that can be switched on or off. */
export type StampField = 'caption' | 'title' | 'address' | 'coords' | 'accuracy' | 'time' | 'note' | 'map' | 'branding';

export interface StampStyle {
  /** Background of the text panel, any CSS colour. */
  panel?: string;
  /** Main text colour. */
  ink?: string;
  /** Colour of caption lines and the divider. */
  muted?: string;
  /** Size of the stamp relative to the default, 0.5 to 2. */
  scale?: number;
  position?: 'bottom' | 'top';
}

export type ImageFormat = 'jpeg' | 'webp' | 'png';

export interface Resolver {
  name: string;
  /** Offline resolvers still run in offline mode. */
  offline: boolean;
  resolve(lat: number, lon: number): Promise<{ title: string; line: string; near?: Place['near'] } | null>;
}

export interface GeoTaggerOptions {
  googleMapsKey?: string;
  mapType?: 'hybrid' | 'satellite' | 'roadmap' | 'terrain';
  tileUrl?: string;
  tileAttribution?: string;
  indiaPost?: boolean;
  indiaPostBaseUrl?: string;
  resolvers?: Resolver[] | null;
  offline?: boolean;
  places?: SavedPlace[];
  caption?: CaptionLine[];
  note?: string;
  branding?: Branding;
  font?: string;
  time?: TimeOptions;
  /** Language for addresses and the weekday, such as 'hi' or 'fr'. */
  language?: string;
  fields?: StampField[] | null;
  stampStyle?: StampStyle;
  format?: ImageFormat;
  /** false: write no EXIF tags. Only JPEG carries EXIF. */
  exif?: boolean;
  goodAccuracy?: number;
  sharpenMs?: number;
  quality?: number;
  fileSuffix?: string;
  software?: string;
  location?: LocationWatcher;
}

export interface StampResult {
  blob: Blob;
  fileName: string;
  facts: Facts;
  place: Place;
  map: HTMLCanvasElement | null;
  mapNote: string;
  /** MIME type of blob, such as 'image/jpeg'. */
  type: string;
  canvas: HTMLCanvasElement;
  bitmap: CanvasImageSource & { width: number; height: number };
  file?: File;
}

export class NoLocationError extends Error {}

export class LocationWatcher extends EventTarget {
  constructor(opts?: { geolocation?: Geolocation });
  readonly supported: boolean;
  last: GeolocationPosition | null;
  error: GeolocationPositionError | null;
  watchId: number | null;
  start(): void;
  stop(): void;
  age(): number;
  fresh(maxAgeMs?: number, options?: { fallbackMs?: number; timeoutMs?: number }): Promise<GeolocationPosition>;
  refresh(): void;
  sharpen(first: GeolocationPosition, goodMetres?: number, ms?: number): Promise<GeolocationPosition>;
  capture(goodMetres?: number, ms?: number): Promise<GeolocationPosition>;
}

export class Camera {
  constructor(video: HTMLVideoElement);
  readonly active: boolean;
  facing: 'environment' | 'user';
  start(facing?: 'environment' | 'user'): Promise<MediaStream>;
  flip(): Promise<MediaStream>;
  stop(): void;
  grab(): Promise<ImageBitmap>;
}

export class GeoTagger extends EventTarget {
  constructor(options?: GeoTaggerOptions);
  options: Required<Omit<GeoTaggerOptions, 'location'>>;
  location: LocationWatcher;
  configure(options: GeoTaggerOptions): void;
  stampFrame(bitmap: CanvasImageSource & { width: number; height: number }, when?: Date): Promise<StampResult>;
  stampFile(file: File | Blob): Promise<StampResult>;
  render(result: StampResult): Promise<StampResult>;
}

/** The <geo-tagger> element. Import 'terrastamp/element' to register it. */
export interface GeoTaggerElement extends HTMLElement {
  caption: CaptionLine[];
  places: SavedPlace[];
  note: string;
  branding: Branding | null;
  options: GeoTaggerOptions;
  readonly location: LocationWatcher;
  result: StampResult | null;
  start(): Promise<boolean>;
  stop(): void;
  capture(): Promise<StampResult | null>;
  stampFile(file: File): Promise<StampResult | null>;
  restamp(): Promise<StampResult | null>;
  retake(): void;
  download(): void;
  share(): Promise<void>;
}

declare global {
  interface HTMLElementTagNameMap { 'geo-tagger': GeoTaggerElement }
  interface HTMLElementEventMap {
    'geotag-stamped': CustomEvent<StampResult>;
    'geotag-download': CustomEvent<StampResult>;
    'geotag-error': CustomEvent<{ error: unknown; stage: 'camera' | 'capture' | 'file' }>;
    'geotag-settings': CustomEvent<undefined>;
    'geotag-timerchange': CustomEvent<{ seconds: number }>;
  }
}

export function lookupAddress(lat: number, lon: number, opts?: { acc?: number; resolvers?: Resolver[]; places?: SavedPlace[]; offline?: boolean }): Promise<Place>;
export function osmResolver(opts?: { endpoint?: string; language?: string }): Resolver;
export function googleResolver(opts: { key: string; language?: string }): Resolver;
export function indiaPostResolver(opts?: { baseUrl?: string }): Resolver;
export function matchPlace(places: SavedPlace[], lat: number, lon: number, acc?: number): { p: SavedPlace; d: number } | null;
export function distanceMetres(lat1: number, lon1: number, lat2: number, lon2: number): number;
export function inIndia(lat: number, lon: number): boolean;
export function cellKeys(index: unknown, lat: number, lon: number): string[];
export function nearest(index: unknown, cells: unknown[], lat: number, lon: number, k: number): Place['near'];
export function describeNear(near: Place['near']): { title: string; line: string } | null;

export const OSM_TILES: string;
export function loadMap(lat: number, lon: number, opts?: {
  provider?: 'osm' | 'google'; googleKey?: string; mapType?: string; tileUrl?: string; attribution?: string;
  zoom?: number; size?: number; offline?: boolean;
}): Promise<HTMLCanvasElement | null>;
export function drawMapImage(g: CanvasRenderingContext2D, x: number, y: number, s: number, map: HTMLCanvasElement, font?: string): void;
export function drawOfflineMap(g: CanvasRenderingContext2D, x: number, y: number, s: number, near?: Place['near'], font?: string): void;

export const DEFAULT_BRANDING: Required<Branding>;
export const DEFAULT_STAMP_STYLE: Required<StampStyle>;
export const STAMP_FIELDS: StampField[];
export function renderStamp(bitmap: CanvasImageSource & { width: number; height: number }, facts: Facts, place: Place | null, map: HTMLCanvasElement | null,
  opts?: { caption?: CaptionLine[]; note?: string; branding?: Branding; font?: string; time?: TimeOptions; flags?: boolean; fields?: StampField[]; style?: StampStyle }): HTMLCanvasElement;
export function encodeImage(cv: HTMLCanvasElement, facts: Facts, place: Place | null,
  opts?: { format?: ImageFormat; quality?: number; exif?: boolean; software?: string; fileSuffix?: string }): Promise<{ blob: Blob; fileName: string; type: string }>;
export function encodeJpeg(cv: HTMLCanvasElement, facts: Facts, place: Place | null,
  opts?: { quality?: number; exif?: boolean; software?: string; fileSuffix?: string }): Promise<{ blob: Blob; fileName: string; type: string }>;

export function readExif(buf: ArrayBuffer | Uint8Array): unknown | null;
export function photoFacts(exif: unknown): Partial<Facts> & { make?: string; model?: string; orientation?: number };
export function buildExif(facts: Partial<Facts> & { desc?: string; make?: string; model?: string }, w: number, h: number, software?: string): Uint8Array;
export function insertExif(jpeg: Uint8Array, tiff: Uint8Array): Uint8Array;
export function gpsFromFix(lat: number, lon: number, alt: number | null, acc: number, t: Date): Record<number, { type: number; val: unknown }>;

export function parseWhen(s: string): { y: number; mo: number; d: number; h: number; mi: number; s: number } | null;
export function formatWhen(when: string, offset?: string, opts?: TimeOptions): string;
export function exifStamp(d: Date): string;
export function deviceOffset(t: { y: number; mo: number; d: number; h: number; mi: number }): string;
export function fileNameFor(when: string, suffix?: string, ext?: string): string;

/** Attributes of <geo-tagger>, as camelCase props for the React and Vue wrappers. */
export interface GeoTaggerAttributes {
  googleMapsKey?: string;
  mapType?: 'hybrid' | 'satellite' | 'roadmap' | 'terrain';
  offline?: boolean;
  /** Self-timer in whole seconds, 0 to 60. */
  timer?: number;
  facing?: 'environment' | 'user';
  noUpload?: boolean;
  noShare?: boolean;
  settingsButton?: boolean;
  noBranding?: boolean;
  brandingLabel?: string;
  brandingFooter?: string;
  fileSuffix?: string;
  lang?: string;
  /** Comma-separated StampField names, such as "title,coords,time,map". */
  stampFields?: string;
  stampPosition?: 'bottom' | 'top';
  stampScale?: number;
  dateFormat?: 'dmy' | 'mdy' | 'ymd';
  clock?: 12 | 24 | '12' | '24';
  format?: ImageFormat;
  /** JPEG or WebP quality, 0.1 to 1. */
  quality?: number;
  noExif?: boolean;
}

/** Object-valued properties shared by the element and the wrappers. */
export interface GeoTaggerProperties {
  caption?: CaptionLine[];
  places?: SavedPlace[];
  note?: string;
  branding?: Branding | null;
  options?: GeoTaggerOptions;
}
