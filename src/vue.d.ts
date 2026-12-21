import type { DefineComponent } from 'vue';
import type { GeoTaggerAttributes, GeoTaggerProperties, StampResult } from './index.js';

export interface GeoTaggerVueEmits {
  stamped: (result: StampResult, event: CustomEvent<StampResult>) => void;
  download: (result: StampResult, event: CustomEvent<StampResult>) => void;
  error: (detail: { error: unknown; stage: 'camera' | 'capture' | 'file' }, event: CustomEvent) => void;
  settings: (detail: undefined, event: CustomEvent) => void;
  timerchange: (detail: { seconds: number }, event: CustomEvent) => void;
}

export declare const GeoTagger: DefineComponent<GeoTaggerAttributes & GeoTaggerProperties>;
export default GeoTagger;
