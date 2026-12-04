require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '100kb' }));

app.use('/api/auth', cors(), require('./routes/auth'));
app.use('/api/leads', require('./routes/leads'));

// Serve the built React app in production
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.get(/^\/(?!api).*/, (_req, res, next) =>
  res.sendFile(path.join(dist, 'index.html'), err => err && next()));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

async function start() {
  if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
    console.error('Missing JWT_SECRET or MONGO_URI. Copy server/.env.example to server/.env');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  if (!(await User.countDocuments()) && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await User.create({ email: process.env.ADMIN_EMAIL, password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) });
    console.log('Admin user created:', process.env.ADMIN_EMAIL);
  }
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`CRM running on http://localhost:${port}`));
}
start().catch(e => { console.error(e); process.exit(1); });
