import type { Facts, Place } from '@/utils/terrastamp';

export type StampJob = {
  id: string;
  /** Upright JPEG, base64. */
  photo: string;
  facts: Facts;
  place: Place;
  /** Tiles for a size x size map centred on the position; empty to draw the simple offline map. */
  map: { size: number; credit: string; tiles: Array<{ data: string; left: number; top: number }> };
  options: {
    title: string; line: string; note: string; coordFormat: 'decimal' | 'dms' | 'plus'; hour12: boolean;
    dateOrder: 'dmy' | 'mdy' | 'ymd'; position: 'bottom' | 'top'; branding: boolean;
  };
};
export type StampOutput = { base64: string } | { error: string };
