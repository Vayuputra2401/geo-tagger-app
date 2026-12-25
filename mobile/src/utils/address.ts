import * as Location from 'expo-location';
import { indiaPostResolver, lookupAddress, type Place } from './terrastamp';

const phone = {
  name: 'Phone',
  offline: false,
  async resolve(lat: number, lon: number) {
    const lookup = Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    const late = new Promise<null>(r => setTimeout(() => r(null), 8000));
    const a = (await Promise.race([lookup, late]))?.[0];
    if (!a) return null;
    const city = a.city || a.subregion || '';
    // name is often just the street again, so repeated parts are dropped.
    const street = [a.streetNumber, a.street].filter(Boolean).join(' ');
    const parts = [a.name, street, a.district, city, [a.region, a.postalCode].filter(Boolean).join(' '), a.country];
    const line = a.formattedAddress || parts.filter((p, i) => p && parts.indexOf(p) === i && !(i === 0 && street.includes(p))).join(', ');
    return line ? { title: [city, a.region, a.country].filter(Boolean).join(', '), line } : null;
  }
};

const post = indiaPostResolver();

/** Address from the phone's own service, or from the India Post list inside the app when offline. */
export const findAddress = (lat: number, lon: number, acc: number, offline: boolean): Promise<Place> =>
  lookupAddress(lat, lon, { acc, offline, resolvers: [phone, post] });
