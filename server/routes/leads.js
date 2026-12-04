
const router = require('express').Router();
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const Lead = require('../models/Lead');
const auth = require('../middleware/auth');

const origins = (process.env.PUBLIC_FORM_ORIGINS || '*')
  .split(',')
  .map(s => s.trim());

const pubCors = cors({
  origin: origins.includes('*') ? true : origins
});

const STATUSES = ['new', 'contacted', 'converted'];

// PUBLIC: Website contact form (no login required)
router.options('/public', pubCors);

router.post(
  '/public',
  pubCors,
  rateLimit({ windowMs: 60 * 1000, max: 10 }),
  async (req, res) => {
    try {
      const { name, email, phone, message, source } = req.body;

      if (!name || !email) {
        return res.status(400).json({
          error: 'name and email are required'
        });
      }

      await Lead.create({
        name,
        email,
        phone,
        message,
        source: source || 'website'
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Public lead error:', err);
      res.status(500).json({ error: 'Could not submit lead' });
    }
  }
);

// ADMIN ONLY below
router.use(auth);

// DASHBOARD STATISTICS
router.get('/stats', async (_req, res) => {
  try {
    const rows = await Lead.aggregate([
      {
        $group: {
          _id: '$status',
          n: { $sum: 1 }
        }
      }
    ]);

    const out = {
      new: 0,
      contacted: 0,
      converted: 0
    };

    rows.forEach(r => {
      if (STATUSES.includes(r._id)) {
        out[r._id] = r.n;
      }
    });

    const due = await Lead.countDocuments({
      followUps: {
        $elemMatch: {
          done: false,
          dueDate: { $lte: new Date() }
        }
      }
    });

    res.json({
      ...out,
      total: out.new + out.contacted + out.converted,
      followUpsDue: due
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Could not load statistics' });
  }
});

// ADVANCED ANALYTICS
// ADVANCED ANALYTICS
router.get('/analytics', async (_req, res) => {
  try {
    const now = new Date();

    // Last 30 days
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - 29);
    startDate.setHours(0, 0, 0, 0);

    // Daily lead creation
    const daily = await Lead.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt'
            }
          },
          leads: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Lead sources
    const sources = await Lead.aggregate([
      {
        $group: {
          _id: {
            $ifNull: ['$source', 'Unknown']
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Last 6 calendar months, including the current month
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );

    // Monthly performance:
    // Group leads by the month they were originally created.
    const monthlyRows = await Lead.aggregate([
      {
        $match: {
          createdAt: { $gte: monthStart }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m',
              date: '$createdAt',
              timezone: 'UTC'
            }
          },
          newLeads: { $sum: 1 },
          conversions: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'converted'] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          month: '$_id',
          newLeads: 1,
          conversions: 1,
          conversionRate: {
            $round: [
              {
                $multiply: [
                  {
                    $divide: [
                      '$conversions',
                      { $max: ['$newLeads', 1] }
                    ]
                  },
                  100
                ]
              },
              1
            ]
          }
        }
      },
      { $sort: { month: 1 } }
    ]);

    // Fill months with zero values so the frontend never displays "-"
    const monthlyMap = new Map(
      monthlyRows.map(item => [item.month, item])
    );

    const monthly = [];

    for (let i = 0; i < 6; i++) {
      const date = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)
      );

      const monthKey = [
        date.getUTCFullYear(),
        String(date.getUTCMonth() + 1).padStart(2, '0')
      ].join('-');

      const existing = monthlyMap.get(monthKey);

      monthly.push(
        existing || {
          month: monthKey,
          newLeads: 0,
          conversions: 0,
          conversionRate: 0
        }
      );
    }

    res.json({
      daily: daily.map(item => ({
        date: item._id,
        leads: item.leads
      })),

      sources: sources.map(item => ({
        source: item._id,
        count: item.count
      })),

      monthly
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({
      error: 'Could not load analytics'
    });
  }
});

// EXPORT LEADS AS CSV
router.get('/export.csv', async (req, res) => {
  try {
    const { status, q } = req.query;
    const filter = {};

    if (STATUSES.includes(status)) {
      filter.status = status;
    }

    if (q) {
      const rx = new RegExp(
        String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );

      filter.$or = [
        { name: rx },
        { email: rx },
        { source: rx }
      ];
    }

    const leads = await Lead.find(filter)
      .sort({ createdAt: -1 })
      .limit(10000)
      .lean();

    const escapeCSV = value => {
      const text = value == null ? '' : String(value);

      // Protect spreadsheet users from formula injection
      const safe = /^[=+\-@\t\r]/.test(text)
        ? "'" + text
        : text;

      return '"' + safe.replace(/"/g, '""') + '"';
    };

    const headers = [
      'Name',
      'Email',
      'Phone',
      'Source',
      'Status',
      'Message',
      'Created At'
    ];

    const rows = leads.map(lead => [
      lead.name,
      lead.email,
      lead.phone,
      lead.source,
      lead.status,
      lead.message,
      lead.createdAt
        ? new Date(lead.createdAt).toISOString()
        : ''
    ]);

    const csv = [
      headers.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');

    res.setHeader(
      'Content-Disposition',
      'attachment; filename="leadflow-leads.csv"'
    );

    // UTF-8 BOM helps Excel display text correctly
    res.send('\uFEFF' + csv);
  } catch (err) {
    console.error('CSV export error:', err);
    res.status(500).json({ error: 'Could not export leads' });
  }
});

// GET ALL FOLLOW-UPS FOR CALENDAR
router.get('/followups', async (req, res) => {
  try {
    const { from, to, status = 'all' } = req.query;

    const allowedStatuses = ['all', 'upcoming', 'overdue', 'completed'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        error: 'Invalid follow-up status'
      });
    }

    const startDate = from ? new Date(from) : null;
    const endDate = to ? new Date(to) : null;

    if (
      (from && Number.isNaN(startDate.getTime())) ||
      (to && Number.isNaN(endDate.getTime()))
    ) {
      return res.status(400).json({
        error: 'Invalid date range'
      });
    }

    if (startDate) startDate.setHours(0, 0, 0, 0);
    if (endDate) endDate.setHours(23, 59, 59, 999);

    const leads = await Lead.find({
      'followUps.0': { $exists: true }
    })
      .select('name email phone status followUps')
      .limit(2000)
      .lean();

    const now = new Date();
    const followUps = [];

    leads.forEach(lead => {
      (lead.followUps || []).forEach(item => {
        const dueDate = new Date(item.dueDate);

        if (Number.isNaN(dueDate.getTime())) return;

        if (startDate && dueDate < startDate) return;
        if (endDate && dueDate > endDate) return;

        if (status === 'completed' && !item.done) return;
        if (status === 'upcoming' && (item.done || dueDate < now)) return;
        if (status === 'overdue' && (item.done || dueDate >= now)) return;

        followUps.push({
          _id: item._id,
          text: item.text,
          dueDate: item.dueDate,
          done: item.done,
          lead: {
            _id: lead._id,
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            status: lead.status
          }
        });
      });
    });

    followUps.sort(
      (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
    );

    res.json(followUps);
  } catch (err) {
    console.error('Calendar follow-ups error:', err);

    res.status(500).json({
      error: 'Could not load calendar follow-ups'
    });
  }
});


// GET ALL LEADS
router.get('/', async (req, res) => {
  try {
    const { status, q } = req.query;
    const filter = {};

    if (STATUSES.includes(status)) {
      filter.status = status;
    }

    if (q) {
      const rx = new RegExp(
        String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );

      filter.$or = [
        { name: rx },
        { email: rx },
        { source: rx }
      ];
    }

    const leads = await Lead.find(filter)
      .sort({ createdAt: -1 })
      .limit(500);

    res.json(leads);
  } catch (err) {
    console.error('Get leads error:', err);
    res.status(500).json({ error: 'Could not load leads' });
  }
});

// CREATE LEAD
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, message, source } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        error: 'name and email are required'
      });
    }

    const lead = await Lead.create({
      name,
      email,
      phone,
      message,
      source: source || 'manual'
    });

    res.status(201).json(lead);
  } catch (err) {
    console.error('Create lead error:', err);
    res.status(500).json({ error: 'Could not create lead' });
  }
});

// =========================================
// LEAD SOURCE ANALYSIS
// =========================================
router.get('/source-analysis', async (req, res) => {
  try {
    const results = await Lead.aggregate([
      {
        $group: {
          _id: {
            $ifNull: ['$source', 'Unknown']
          },
          total: { $sum: 1 },
          converted: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'converted'] },
                1,
                0
              ]
            }
          },
          contacted: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'contacted'] },
                1,
                0
              ]
            }
          },
          newLeads: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'new'] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          source: '$_id',
          total: 1,
          converted: 1,
          contacted: 1,
          newLeads: 1,
          conversionRate: {
            $round: [
              {
                $multiply: [
                  { $divide: ['$converted', '$total'] },
                  100
                ]
              },
              1
            ]
          }
        }
      },
      { $sort: { total: -1 } }
    ]);

    res.json(results);
  } catch (err) {
    console.error('Source analysis error:', err);
    res.status(500).json({
      error: 'Could not load source analysis'
    });
  }
});

// =========================================
// NOTIFICATION CENTER
// =========================================
router.get('/notifications', async (req, res) => {
  try {
    const now = new Date();

    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 7);

    const [recentLeads, leadsWithFollowUps] = await Promise.all([
      Lead.find({
        createdAt: { $gte: recentDate }
      })
        .select('name email createdAt status')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),

      Lead.find({
        'followUps.0': { $exists: true }
      })
        .select('name email followUps')
        .lean()
    ]);

    const notifications = [];

    recentLeads.forEach(lead => {
      notifications.push({
        type: 'new_lead',
        title: 'New lead received',
        message: `${lead.name} submitted a new lead`,
        date: lead.createdAt,
        leadId: lead._id,
        leadName: lead.name
      });
    });

    leadsWithFollowUps.forEach(lead => {
      (lead.followUps || []).forEach(item => {
        const dueDate = new Date(item.dueDate);

        if (!item.done && dueDate < now) {
          notifications.push({
            type: 'overdue',
            title: 'Overdue follow-up',
            message: `${item.text} — ${lead.name}`,
            date: item.dueDate,
            leadId: lead._id,
            leadName: lead.name,
            followUpId: item._id
          });
        }
      });
    });

    notifications.sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

    res.json(notifications.slice(0, 50));
  } catch (err) {
    console.error('Notification error:', err);
    res.status(500).json({
      error: 'Could not load notifications'
    });
  }
});


// GET SINGLE LEAD
router.get('/:id', async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    res.json(lead);
  } catch (err) {
    console.error('Get lead error:', err);
    res.status(500).json({ error: 'Could not load lead' });
  }
});

// UPDATE LEAD
router.patch('/:id', async (req, res) => {
  try {
    const allowed = [
      'name',
      'email',
      'phone',
      'message',
      'source',
      'status'
    ];

    const update = {};

    allowed.forEach(key => {
      if (req.body[key] !== undefined) {
        update[key] = req.body[key];
      }
    });

    if (
      update.status &&
      !STATUSES.includes(update.status)
    ) {
      return res.status(400).json({
        error: 'Invalid status'
      });
    }

    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      update,
      {
        new: true,
        runValidators: true
      }
    );

    if (!lead) {
      return res.status(404).json({
        error: 'Lead not found'
      });
    }

    res.json(lead);
  } catch (err) {
    console.error('Update lead error:', err);
    res.status(500).json({ error: 'Could not update lead' });
  }
});

// DELETE LEAD
router.delete('/:id', async (req, res) => {
  try {
    await Lead.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete lead error:', err);
    res.status(500).json({ error: 'Could not delete lead' });
  }
});

// ADD NOTE
router.post('/:id/notes', async (req, res) => {
  try {
    if (!req.body.text) {
      return res.status(400).json({
        error: 'Note text is required'
      });
    }

    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          notes: { text: req.body.text }
        }
      },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({
        error: 'Lead not found'
      });
    }

    res.json(lead);
  } catch (err) {
    console.error('Add note error:', err);
    res.status(500).json({ error: 'Could not add note' });
  }
});

// DELETE NOTE
router.delete('/:id/notes/:noteId', async (req, res) => {
  try {
    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      {
        $pull: {
          notes: { _id: req.params.noteId }
        }
      },
      { new: true }
    );

    res.json(lead);
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ error: 'Could not delete note' });
  }
});

// ADD FOLLOW-UP
router.post('/:id/followups', async (req, res) => {
  try {
    const { text, dueDate } = req.body;

    if (!text || !dueDate) {
      return res.status(400).json({
        error: 'text and dueDate are required'
      });
    }

    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          followUps: { text, dueDate }
        }
      },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({
        error: 'Lead not found'
      });
    }

    res.json(lead);
  } catch (err) {
    console.error('Add follow-up error:', err);
    res.status(500).json({ error: 'Could not add follow-up' });
  }
});

// UPDATE FOLLOW-UP
router.patch('/:id/followups/:fid', async (req, res) => {
  try {
    const lead = await Lead.findOneAndUpdate(
      {
        _id: req.params.id,
        'followUps._id': req.params.fid
      },
      {
        $set: {
          'followUps.$.done': !!req.body.done
        }
      },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({
        error: 'Lead or follow-up not found'
      });
    }

    res.json(lead);
  } catch (err) {
    console.error('Update follow-up error:', err);
    res.status(500).json({ error: 'Could not update follow-up' });
  }
});

// DELETE FOLLOW-UP
router.delete('/:id/followups/:fid', async (req, res) => {
  try {
    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      {
        $pull: {
          followUps: { _id: req.params.fid }
        }
      },
      { new: true }
    );

    res.json(lead);
  } catch (err) {
    console.error('Delete follow-up error:', err);
    res.status(500).json({ error: 'Could not delete follow-up' });
  }
});

module.exports = router;
