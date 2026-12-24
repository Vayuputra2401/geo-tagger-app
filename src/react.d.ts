import type { ForwardRefExoticComponent, RefAttributes, CSSProperties } from 'react';
import type { GeoTaggerAttributes, GeoTaggerProperties, GeoTaggerElement, StampResult, FenceEvent } from './index.js';

export interface GeoTaggerProps extends GeoTaggerAttributes, GeoTaggerProperties {
  className?: string;
  style?: CSSProperties;
  id?: string;
  onStamped?: (result: StampResult, event: CustomEvent<StampResult>) => void;
  /** Call event.preventDefault() to handle saving yourself. */
  onDownload?: (result: StampResult, event: CustomEvent<StampResult>) => void;
  onError?: (detail: { error: unknown; stage: 'camera' | 'capture' | 'file' }, event: CustomEvent) => void;
  onSettings?: (detail: undefined, event: CustomEvent) => void;
  onFence?: (detail: FenceEvent, event: CustomEvent<FenceEvent>) => void;
  onTimerChange?: (detail: { seconds: number }, event: CustomEvent) => void;
}

export declare const GeoTagger: ForwardRefExoticComponent<GeoTaggerProps & RefAttributes<GeoTaggerElement>>;
export default GeoTagger;
