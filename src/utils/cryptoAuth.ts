function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function derivePasswordHash(
  password: string,
  saltBase64?: string,
  iterations = 150000
): Promise<{ hash: string; salt: string; iterations: number }> {
  const subtle = globalThis.crypto.subtle;
  const saltBytes = saltBase64
    ? fromBase64(saltBase64)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));

  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new Uint8Array(saltBytes).buffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    hash: toBase64(new Uint8Array(derivedBits)),
    salt: toBase64(saltBytes),
    iterations,
  };
}

export async function verifyPassword(
  password: string,
  expectedHash: string,
  saltBase64: string,
  iterations = 150000
): Promise<boolean> {
  const { hash } = await derivePasswordHash(password, saltBase64, iterations);
  return constantTimeEqual(hash, expectedHash);
}

export async function sha256Hex(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  let buffer: ArrayBuffer;
  if (typeof data === 'string') {
    buffer = new TextEncoder().encode(data).buffer;
  } else if (data instanceof Uint8Array) {
    buffer = new Uint8Array(data).buffer;
  } else {
    buffer = data;
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function encryptBytesWithPassword(
  plainBytes: Uint8Array,
  password: string
): Promise<Uint8Array> {
  const subtle = globalThis.crypto.subtle;
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));

  const keyMat = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const aesKey = await subtle.deriveKey(
    { name: 'PBKDF2', salt: salt.buffer, iterations: 120000, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer },
    aesKey,
    new Uint8Array(plainBytes).buffer
  );

  const cipherBytes = new Uint8Array(cipherBuf);
  const magic = new TextEncoder().encode('EBKENC1');
  const out = new Uint8Array(magic.length + salt.length + iv.length + cipherBytes.length);
  out.set(magic, 0);
  out.set(salt, magic.length);
  out.set(iv, magic.length + salt.length);
  out.set(cipherBytes, magic.length + salt.length + iv.length);
  return out;
}

export async function decryptBytesWithPassword(
  payload: Uint8Array,
  password: string
): Promise<Uint8Array> {
  const magic = new TextDecoder().decode(payload.slice(0, 7));
  if (magic !== 'EBKENC1') {
    throw new Error('Arquivo criptografado inválido.');
  }
  const salt = payload.slice(7, 23);
  const iv = payload.slice(23, 35);
  const cipher = payload.slice(35);

  const subtle = globalThis.crypto.subtle;
  const keyMat = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const aesKey = await subtle.deriveKey(
    { name: 'PBKDF2', salt: salt.buffer, iterations: 120000, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const plainBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer },
    aesKey,
    cipher.buffer
  );
  return new Uint8Array(plainBuf);
}
