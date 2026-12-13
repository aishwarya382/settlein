import crypto from 'node:crypto';

const ALGO = 'aes-256-gcm';

export function getKek(version = 1) {
  const envKey = process.env[`LOCKER_KEK_V${version}`];
  if (envKey && /^[0-9a-fA-F]{64}$/.test(envKey)) {
    return Buffer.from(envKey, 'hex');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Missing or invalid LOCKER_KEK_V${version} in production`);
  }
  return crypto.createHash('sha256').update(`dev-kek-v${version}`).digest();
}

function wrapDek(dek, kekVersion) {
  const kek = getKek(kekVersion);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, kek, iv);
  const encrypted = Buffer.concat([cipher.update(dek), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function unwrapDek(wrappedDek, kekVersion) {
  const [ivHex, tagHex, encHex] = wrappedDek.split(':');
  if (!ivHex || !tagHex || !encHex) {
    throw new Error('Malformed wrapped DEK');
  }
  const kek = getKek(kekVersion);
  const decipher = crypto.createDecipheriv(ALGO, kek, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
}

export function encryptBuffer(plaintextBuffer, kekVersion = Number(process.env.LOCKER_KEK_VERSION || 1)) {
  const dek = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, dek, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const sha256 = crypto.createHash('sha256').update(plaintextBuffer).digest('hex');

  return {
    ciphertext,
    sha256,
    crypto: {
      wrappedDek: wrapDek(dek, kekVersion),
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      algo: ALGO,
      kekVersion,
    },
  };
}

export function decryptBuffer(ciphertext, cryptoMeta) {
  const dek = unwrapDek(cryptoMeta.wrappedDek, cryptoMeta.kekVersion);
  const decipher = crypto.createDecipheriv(
    cryptoMeta.algo || ALGO,
    dek,
    Buffer.from(cryptoMeta.iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(cryptoMeta.authTag, 'hex'));
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
