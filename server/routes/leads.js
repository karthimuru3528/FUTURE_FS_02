const router = require('express').Router();
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const Lead = require('../models/Lead');
const auth = require('../middleware/auth');

const origins = (process.env.PUBLIC_FORM_ORIGINS || '*').split(',').map(s => s.trim());
const pubCors = cors({ origin: origins.includes('*') ? true : origins });
const STATUSES = ['new', 'contacted', 'converted'];

// PUBLIC: website contact form posts here (no login)
router.options('/public', pubCors);
router.post('/public', pubCors, rateLimit({ windowMs: 60 * 1000, max: 10 }), async (req, res) => {
  const { name, email, phone, message, source } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'name and email are required' });
  await Lead.create({ name, email, phone, message, source: source || 'website' });
  res.status(201).json({ ok: true });
});

// ADMIN ONLY below
router.use(auth);

router.get('/stats', async (_req, res) => {
  const rows = await Lead.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]);
  const out = { new: 0, contacted: 0, converted: 0 };
  rows.forEach(r => (out[r._id] = r.n));
  const due = await Lead.countDocuments({ followUps: { $elemMatch: { done: false, dueDate: { $lte: new Date() } } } });
  res.json({ ...out, total: out.new + out.contacted + out.converted, followUpsDue: due });
});

router.get('/', async (req, res) => {
  const { status, q } = req.query;
  const f = {};
  if (STATUSES.includes(status)) f.status = status;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    f.$or = [{ name: rx }, { email: rx }, { source: rx }];
  }
  res.json(await Lead.find(f).sort({ createdAt: -1 }).limit(500));
});

router.post('/', async (req, res) => {
  const { name, email, phone, message, source } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'name and email are required' });
  res.status(201).json(await Lead.create({ name, email, phone, message, source: source || 'manual' }));
});

router.get('/:id', async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  lead ? res.json(lead) : res.status(404).json({ error: 'Lead not found' });
});

router.patch('/:id', async (req, res) => {
  const allowed = ['name', 'email', 'phone', 'message', 'source', 'status'];
  const upd = {};
  allowed.forEach(k => req.body[k] !== undefined && (upd[k] = req.body[k]));
  if (upd.status && !STATUSES.includes(upd.status)) return res.status(400).json({ error: 'Invalid status' });
  const lead = await Lead.findByIdAndUpdate(req.params.id, upd, { new: true, runValidators: true });
  lead ? res.json(lead) : res.status(404).json({ error: 'Lead not found' });
});

router.delete('/:id', async (req, res) => {
  await Lead.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

// Notes
router.post('/:id/notes', async (req, res) => {
  if (!req.body.text) return res.status(400).json({ error: 'Note text is required' });
  const lead = await Lead.findByIdAndUpdate(req.params.id, { $push: { notes: { text: req.body.text } } }, { new: true });
  lead ? res.json(lead) : res.status(404).json({ error: 'Lead not found' });
});
router.delete('/:id/notes/:noteId', async (req, res) => {
  res.json(await Lead.findByIdAndUpdate(req.params.id, { $pull: { notes: { _id: req.params.noteId } } }, { new: true }));
});

// Follow-ups
router.post('/:id/followups', async (req, res) => {
  const { text, dueDate } = req.body;
  if (!text || !dueDate) return res.status(400).json({ error: 'text and dueDate are required' });
  res.json(await Lead.findByIdAndUpdate(req.params.id, { $push: { followUps: { text, dueDate } } }, { new: true }));
});
router.patch('/:id/followups/:fid', async (req, res) => {
  res.json(await Lead.findOneAndUpdate(
    { _id: req.params.id, 'followUps._id': req.params.fid },
    { $set: { 'followUps.$.done': !!req.body.done } }, { new: true }));
});
router.delete('/:id/followups/:fid', async (req, res) => {
  res.json(await Lead.findByIdAndUpdate(req.params.id, { $pull: { followUps: { _id: req.params.fid } } }, { new: true }));
});

module.exports = router;
