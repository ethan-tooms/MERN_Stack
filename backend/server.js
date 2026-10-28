require('dotenv').config();
const mongoose = require('mongoose');

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from backend/.env');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected successfully via Mongoose');
}

start().catch((err) => {
  console.error('Database connection failed:', err.message);
  process.exit(1);
});