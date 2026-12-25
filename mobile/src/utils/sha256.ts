import { CryptoDigestAlgorithm, digest } from 'expo-crypto';

/** SHA-256 of a base64 file, as lowercase hex. */
export async function sha256(base64: string) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  return Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, bytes)), b => b.toString(16).padStart(2, '0')).join('');
}
