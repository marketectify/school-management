import { createPublicKey, createPrivateKey, generateKeyPairSync, sign } from 'node:crypto';
import mongoose from 'mongoose';

// Phone notifications without any outside account. The message itself never leaves the school: a push only wakes the
// device, which then asks this server for the notice with the person's own sign in.
const Device = mongoose.model('PushDevice', new mongoose.Schema({ userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true }, endpoint: { type: String, required: true, unique: true, maxlength: 900 } }, { timestamps: true }));
const Key = mongoose.model('PushKey', new mongoose.Schema({ _id: { type: String }, publicKey: { type: String, required: true }, privateKey: { type: String, required: true } }));
const b64 = value => Buffer.from(value).toString('base64url');
let keys;
export async function pushKeys() {
  if (keys) return keys; let row = await Key.findById('main').lean();
  if (!row) { const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' }), jwk = pair.publicKey.export({ format: 'jwk' }); const made = { publicKey: b64(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')])), privateKey: pair.privateKey.export({ format: 'pem', type: 'pkcs8' }) }; row = await Key.findOneAndUpdate({ _id: 'main' }, { $setOnInsert: made }, { upsert: true, new: true }).lean(); }
  return keys = row;
}
export const pushToken = (endpoint, { privateKey }, now = Date.now()) => { const body = b64('{"typ":"JWT","alg":"ES256"}') + '.' + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: 'mailto:info@marketectify.com' })); return body + '.' + b64(sign('sha256', Buffer.from(body), { key: createPrivateKey(privateKey), dsaEncoding: 'ieee-p1363' })); };
export const publicOf = pem => createPublicKey(createPrivateKey(pem));
// Only the push services of the browsers themselves.
export const pushAddress = value => { try { const url = new URL(value); return value.length <= 900 && url.protocol === 'https:' && !url.port && !url.username && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com|[\w-]+\.push\.apple\.com)$/.test(url.hostname); } catch { return false; } };
async function knock(device) {
  const key = await pushKeys(); const answer = await fetch(device.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { TTL: '86400', Urgency: 'high', 'Content-Length': '0', Authorization: 'vapid t=' + pushToken(device.endpoint, key) + ', k=' + key.publicKey } });
  if ([404, 410].includes(answer.status)) await Device.deleteOne({ _id: device._id }); return answer.ok;
}
export async function pushTo(userId) { let reached = 0; for (const device of await Device.find({ userId }).limit(10)) if (await knock(device).catch(() => false)) reached++; return reached; }
export function pushRoutes(router) {
  router.get('/push', async (req, res) => res.json({ key: (await pushKeys()).publicKey, devices: await Device.countDocuments({ userId: req.user._id }) }));
  router.post('/push', async (req, res) => { const endpoint = req.body?.endpoint; if (typeof endpoint !== 'string' || !pushAddress(endpoint)) return res.status(400).json({ message: 'This browser cannot receive notifications here.' }); await Device.updateOne({ endpoint }, { $set: { userId: req.user._id } }, { upsert: true }); res.sendStatus(204); });
  router.post('/push/off', async (req, res) => { if (typeof req.body?.endpoint === 'string') await Device.deleteOne({ endpoint: req.body.endpoint, userId: req.user._id }); res.sendStatus(204); });
  router.post('/push/test', async (req, res) => res.json({ reached: await pushTo(req.user._id) }));
}
