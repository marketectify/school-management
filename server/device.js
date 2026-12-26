import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { models } from './db.js';
import hr from './actions/hr.js';
import { clientIp } from './system.js';

// Attendance machines that can send to a server (ZKTeco "ADMS" or cloud setting) talk to these addresses.
// Only a machine whose serial number is on the devices page with direct sending switched on is heard.
export function deviceRoutes() {
  const router = express.Router(); router.use(rateLimit({ windowMs: 60_000, limit: 120, keyGenerator: req => clientIp(req) || 'unknown' })); const text = (res, body, status = 200) => res.status(status).type('text/plain').send(body);
  router.use(async (req, res, next) => { const serial = typeof req.query.SN === 'string' ? req.query.SN.trim() : ''; const device = /^[\w-]{4,60}$/.test(serial) && await models.devices.findOne({ serial, direct: 'On' }); if (!device) return text(res, 'Unknown device', 403); req.device = device; next(); });
  router.get('/cdata', (req, res) => text(res, ['GET OPTION FROM: ' + req.device.serial, 'ATTLOGStamp=None', 'OPERLOGStamp=9999', 'ErrorDelay=60', 'Delay=30', 'TransTimes=00:00;12:00', 'TransInterval=1', 'TransFlag=TransData AttLog', 'TimeZone=5', 'Realtime=1', 'Encrypt=None', ''].join('\n')));
  router.get('/getrequest', async (req, res) => { await models.devices.updateOne({ _id: req.device._id }, { $set: { status: 'Online' } }); text(res, 'OK'); });
  router.post('/devicecmd', (_req, res) => text(res, 'OK'));
  router.post('/cdata', express.text({ type: () => true, limit: '90kb' }), async (req, res) => { if (req.query.table !== 'ATTLOG') return text(res, 'OK'); const lines = String(req.body ?? '').split(/\r?\n/).filter(line => line.trim()); if (!lines.length) return text(res, 'OK: 0'); try { await hr['device-import'].run({ schoolId: req.device.schoolId ?? null, body: { deviceId: String(req.device._id), text: lines.join('\n') } }); } catch (error) { if (!(error.status >= 400 && error.status < 500)) throw error; } text(res, 'OK: ' + lines.length); });
  return router;
}
