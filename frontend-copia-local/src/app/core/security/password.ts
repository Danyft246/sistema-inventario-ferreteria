// PBKDF2 usa una sal aleatoria por contraseña; no se guarda el texto original.
const ITERATIONS = 210000;
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return hex(new Uint8Array(bits));
}
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return ['pbkdf2', ITERATIONS, hex(salt), await derive(password, salt, ITERATIONS)].join('$');
}
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [kind, count, saltHex, digest] = hash.split('$');
  if (
    kind !== 'pbkdf2' ||
    !/^\d+$/.test(count) ||
    !/^[0-9a-f]{32}$/.test(saltHex || '') ||
    !/^[0-9a-f]{64}$/.test(digest || '')
  )
    return false;
  const iterations = Number(count);
  if (iterations < 1 || iterations > 1000000) return false;
  const salt = Uint8Array.from(saltHex.match(/../g)!, (h) => parseInt(h, 16));
  const actual = await derive(password, salt, iterations);
  let different = 0;
  for (let i = 0; i < digest.length; i++) different |= digest.charCodeAt(i) ^ actual.charCodeAt(i);
  return different === 0;
}
