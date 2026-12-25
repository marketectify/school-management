import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
// ---------- two step codes (RFC 6238) ----------
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const base32 = bytes => { let bits = ''; for (const byte of bytes) bits += byte.toString(2).padStart(8, '0'); return bits.match(/.{1,5}/g).map(part => alphabet[parseInt(part.padEnd(5, '0'), 2)]).join(''); };
const unbase32 = text => Buffer.from([...text].map(letter => alphabet.indexOf(letter).toString(2).padStart(5, '0')).join('').match(/.{8}/g).map(part => parseInt(part, 2)));
export function totp(secret, step = Math.floor(Date.now() / 30000)) { const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step)); const hash = createHmac('sha1', unbase32(secret)).update(counter).digest(), at = hash[19] & 15; return String((hash.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0'); }
export function checkTotp(secret, code, last = 0) { if (!/^\d{6}$/.test(code ?? '')) return 0; const now = Math.floor(Date.now() / 30000); for (const step of [now, now - 1, now + 1]) if (step > last && timingSafeEqual(Buffer.from(totp(secret, step)), Buffer.from(code))) return step; return 0; }

// Accepts a fresh app code, or one of the backup codes once.
export async function acceptCode(Users, user, code) {
  if (typeof code !== 'string') return false;
  const step = checkTotp(user.totpSecret, code.trim(), user.totpStep ?? 0);
  if (step) return Boolean((await Users.updateOne({ _id: user._id, $or: [{ totpStep: { $lt: step } }, { totpStep: { $exists: false } }] }, { $set: { totpStep: step } })).modifiedCount);
  const digest = createHash('sha256').update(code.trim().toLowerCase()).digest('hex');
  if (!user.totpBackup?.includes(digest)) return false;
  return Boolean((await Users.updateOne({ _id: user._id, totpBackup: digest }, { $pull: { totpBackup: digest } })).modifiedCount);
}
