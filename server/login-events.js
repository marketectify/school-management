import mongoose from 'mongoose';
// Kept for 90 days.
export const LoginEvent = mongoose.model('LoginEvent', new mongoose.Schema({ name: { type: String, maxlength: 254 }, ok: Boolean, reason: { type: String, maxlength: 60 }, ip: { type: String, maxlength: 60 }, agent: { type: String, maxlength: 300 }, createdAt: { type: Date, default: Date.now, expires: 90 * 86400 } }), 'login_events');
export const noteLogin = (req, name, ok, reason = '') => { if (mongoose.connection.readyState !== 1) return; LoginEvent.create({ name: String(name).slice(0, 254), ok, reason, ip: String(req.headers?.['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',').at(-1).trim().slice(0, 60), agent: String(req.headers?.['user-agent'] ?? '').slice(0, 300) }).catch(() => {}); };
