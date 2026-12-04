
require('dotenv').config();

const dns = require('dns');

// Reliable DNS servers for MongoDB Atlas SRV lookup
dns.setServers(['8.8.8.8', '1.1.1.1']);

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
  res.sendFile(path.join(dist, 'index.html'), err => err && next())
);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    error: 'Something went wrong on the server'
  });
});

// Create an account only if its email does not already exist.
// Existing accounts and passwords are never overwritten.
async function createAccount({ name, email, password, label }) {
  if (!email || !password) {
    console.log(`${label} account skipped: credentials not configured.`);
    return;
  }

  const normalizedEmail = String(email).toLowerCase().trim();

  const existingUser = await User.findOne({
    email: normalizedEmail
  });

  if (existingUser) {
    console.log(`${label} account already exists: ${normalizedEmail}`);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await User.create({
    name: name || 'Admin',
    email: normalizedEmail,
    password: hashedPassword
  });

  console.log(`${label} account created: ${normalizedEmail}`);
}

async function start() {
  if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
    console.error(
      'Missing JWT_SECRET or MONGO_URI. Check your environment variables.'
    );
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log('MongoDB connected successfully.');

  // Create your personal admin account if it does not exist.
  await createAccount({
    name: process.env.ADMIN_NAME || 'Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    label: 'Personal admin'
  });

  // Create a separate reviewer demo account if configured.
  await createAccount({
    name: process.env.DEMO_ADMIN_NAME || 'Demo Admin',
    email: process.env.DEMO_ADMIN_EMAIL,
    password: process.env.DEMO_ADMIN_PASSWORD,
    label: 'Demo admin'
  });

  const port = process.env.PORT || 5000;

  app.listen(port, () => {
    console.log(`CRM running on port ${port}`);
  });
}

start().catch(error => {
  console.error('Server startup failed:', error);
  process.exit(1);
});
