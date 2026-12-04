const mongoose = require('mongoose');
const Lead = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  message: { type: String, trim: true },
  source: { type: String, default: 'website', trim: true },
  status: { type: String, enum: ['new', 'contacted', 'converted'], default: 'new' },
  notes: [{ text: String, createdAt: { type: Date, default: Date.now } }],
  followUps: [{ text: String, dueDate: Date, done: { type: Boolean, default: false } }]
}, { timestamps: true });
module.exports = mongoose.model('Lead', Lead);
