/** SHA-256 of a Blob or ArrayBuffer as lowercase hex. Browsers only offer it on HTTPS or localhost. */
export async function sha256Hex(data) {
  const buf = data instanceof Blob ? await data.arrayBuffer() : data;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
}
