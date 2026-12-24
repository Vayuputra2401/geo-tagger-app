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
  /** Set when fences are configured. */
  fence?: FenceCheck;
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

export interface LatLon { lat: number; lon: number }
/** A circle; radius is in metres. */
export interface CircleFence extends LatLon { id?: string | number; name?: string; radius: number; polygon?: undefined }
export interface PolygonFence { id?: string | number; name?: string; polygon: LatLon[]; holes?: LatLon[][] }
export type Fence = CircleFence | PolygonFence;
/** A checked fence, with its id and name filled in. */
export type NormalizedFence = Fence & { id: string; name: string };

export interface FenceCheck {
  inside: boolean;
  /** The fence the position is deepest inside, or the nearest one. */
  id: string;
  name: string;
  /** Metres to that fence's edge. */
  distance: number;
  /** false when the edge is closer than the GPS accuracy. */
  certain: boolean;
  /** Every fence the position is inside. */
  insideIds: string[];
}

export interface FenceEvent {
  type: 'enter' | 'exit' | 'dwell';
  fence: NormalizedFence;
  /** Metres to the fence's edge. */
  distance: number;
  position: GeolocationPosition;
}

export type CoordFormat = 'decimal' | 'dms' | 'plus';

export interface CaptionLine { text: string; style?: 'title' | 'body' }

export interface Branding { show?: boolean; label?: string; footer?: string; color?: string }

export interface TimeOptions { hour12?: boolean; dateOrder?: 'dmy' | 'mdy' | 'ymd'; locale?: string }

/** Parts of the stamp that can be switched on or off. */
export type StampField = 'caption' | 'title' | 'address' | 'coords' | 'accuracy' | 'fence' | 'time' | 'note' | 'map' | 'branding';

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
  coordFormat?: CoordFormat | CoordFormat[];
  fences?: Fence[];
  /** 'require' refuses photos outside every fence. */
  fenceMode?: 'record' | 'require';
  /** Metres outside the edge that 'require' still accepts. */
  fenceTolerance?: number;
  /** Refuse photos with GPS vaguer than this many metres; 0 = no limit. */
  maxAccuracy?: number;
  /** Add the file's SHA-256 to the result. */
  hash?: boolean;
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
  /** SHA-256 of blob as hex, when the hash option is on. */
  sha256?: string;
}

export class NoLocationError extends Error {}
export class OutsideFenceError extends Error { constructor(fence: FenceCheck | null); fence: FenceCheck | null }
export class LowAccuracyError extends Error { constructor(accuracy: number, limit: number); accuracy: number; limit: number }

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
  /** Set fences here; reading gives them back with ids and names filled in. */
  fences: Fence[];
  readonly monitor: GeofenceMonitor;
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
    'geotag-fence': CustomEvent<FenceEvent>;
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
  opts?: { caption?: CaptionLine[]; note?: string; branding?: Branding; font?: string; time?: TimeOptions; flags?: boolean; fields?: StampField[]; style?: StampStyle; coordFormat?: CoordFormat | CoordFormat[] }): HTMLCanvasElement;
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

export function normalizeFences(fences: Fence[] | null | undefined): NormalizedFence[];
export function fencesFromGeoJSON(geojson: unknown): NormalizedFence[];
export function fenceDistance(fence: Fence, lat: number, lon: number): number;
export function checkFences(fences: Fence[] | null | undefined, lat: number, lon: number, accuracy?: number): FenceCheck | null;
export function describeFence(check: FenceCheck | null): string;

/** Fires "enter", "exit" and "dwell" with a FenceEvent as detail, while the page is open. */
export class GeofenceMonitor extends EventTarget {
  constructor(location: LocationWatcher, options?: { fences?: Fence[]; dwellMs?: number; maxAccuracy?: number; confirmFixes?: number });
  readonly fences: NormalizedFence[];
  readonly inside: NormalizedFence[];
  dwellMs: number;
  maxAccuracy: number;
  confirmFixes: number;
  readonly running: boolean;
  setFences(fences: Fence[]): void;
  start(): void;
  stop(): void;
}

export interface TrackPoint extends LatLon {
  alt: number | null;
  acc: number;
  /** Milliseconds since 1970. */
  time: number;
  /** Metres a second. */
  speed: number | null;
  heading: number | null;
  segment: number;
}

/** Fires "point" with a TrackPoint as detail. */
export class TrackRecorder extends EventTarget {
  constructor(location: LocationWatcher, options?: { minDistance?: number; maxAccuracy?: number; maxSpeed?: number });
  points: TrackPoint[];
  readonly segments: TrackPoint[][];
  readonly recording: boolean;
  /** Metres. */
  distance: number;
  /** Milliseconds, not counting pauses. */
  duration: number;
  /** Metres a second. */
  readonly averageSpeed: number;
  maxSpeed: number;
  start(): void;
  pause(): void;
  clear(): void;
}
export function pathDistance(points: Array<LatLon & { segment?: number }>): number;

export const COORD_FORMATS: CoordFormat[];
export function formatCoords(lat: number, lon: number, format?: CoordFormat): string;
export function formatDms(lat: number, lon: number): string;
export function plusCode(lat: number, lon: number): string;
export function mapLinks(lat: number, lon: number): { google: string; apple: string; osm: string; geo: string };
export function formatDistance(metres: number): string;
export function bearingDegrees(lat1: number, lon1: number, lat2: number, lon2: number): number;

export interface ExportPhoto { facts: Facts; place?: Pick<Place, 'desc'> | null; fileName?: string; sha256?: string }
export type ExportTrack = Array<LatLon & { alt?: number | null; time: number; segment?: number }>;
export interface GeoJSONCollection {
  type: 'FeatureCollection';
  features: Array<{ type: 'Feature'; geometry: { type: 'Point'; coordinates: number[] } | { type: 'MultiLineString'; coordinates: number[][][] }; properties: Record<string, unknown> }>;
}
export function toGeoJSON(photos?: ExportPhoto[], options?: { track?: ExportTrack }): GeoJSONCollection;
export function toCSV(photos?: ExportPhoto[]): string;
export function toGPX(photos?: ExportPhoto[], options?: { track?: ExportTrack; name?: string }): string;
export function toKML(photos?: ExportPhoto[], options?: { track?: ExportTrack; name?: string }): string;
export function sha256Hex(data: Blob | ArrayBuffer): Promise<string>;

/** A stored photo, without the image. Works as an ExportPhoto too. */
export interface QueueItem<T = unknown> {
  id: string;
  fileName: string;
  /** MIME type of the image. */
  type: string;
  /** Bytes. */
  size: number;
  facts: Facts;
  place: Pick<Place, 'desc'>;
  sha256: string;
  /** What you passed to add(). */
  data: T;
  /** Milliseconds since 1970. */
  addedAt: number;
  /** 'failed' means the server refused it. */
  status: 'waiting' | 'failed';
  attempts: number;
  /** Why the last attempt failed. */
  error: string;
}
export interface QueueCounts { waiting: number; failed: number }
export interface UploadQueueOptions<T = unknown> {
  /** Where to POST each photo. Needed unless you pass upload. */
  url?: string;
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  /** Replaces the built-in POST. Throw to retry later; throw an error with permanent: true to reject. */
  upload?: (item: QueueItem<T> & { blob: Blob }, options: { signal: AbortSignal }) => Promise<Response | void>;
  /** Queues with different names don't share photos. */
  name?: string;
  timeoutMs?: number;
  /** First wait after a failure; it doubles each time up to maxRetryMs. */
  retryMs?: number;
  maxRetryMs?: number;
}
/** Fires "change" (QueueCounts), "uploaded" ({ item, response }) and "rejected" ({ item, error }). */
export class UploadQueue<T = unknown> extends EventTarget {
  constructor(options: UploadQueueOptions<T>);
  start(): void;
  stop(): void;
  add(result: { blob: Blob; facts: Facts; fileName?: string; place?: Pick<Place, 'desc'> | null; sha256?: string }, data?: T): Promise<QueueItem<T>>;
  list(): Promise<QueueItem<T>[]>;
  file(id: string): Promise<Blob | null>;
  counts(): Promise<QueueCounts>;
  remove(id: string): Promise<void>;
  retry(id?: string): Promise<void>;
  flush(): Promise<void>;
}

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
  fenceMode?: 'record' | 'require';
  /** Seconds inside a fence before the dwell event. */
  fenceDwell?: number;
  /** Metres. */
  maxAccuracy?: number;
  /** 'decimal', 'dms' or 'plus', or several separated by commas. */
  coordFormat?: string;
  hash?: boolean;
}

/** Object-valued properties shared by the element and the wrappers. */
export interface GeoTaggerProperties {
  caption?: CaptionLine[];
  places?: SavedPlace[];
  fences?: Fence[];
  note?: string;
  branding?: Branding | null;
  options?: GeoTaggerOptions;
}
