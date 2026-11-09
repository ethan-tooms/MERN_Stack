require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors());
app.use(express.json());


//---------------------------- Routing --------------------------------------
app.get('/openapi.yaml', (req, res) => res.redirect('/api/docs/openapi.yaml'));
app.use('/api', require('./routes'));
const { errorHandler } = require('./middleware/errorHandler');
app.use(errorHandler);

//---------------------------- Start-Up set up -------------------------------
async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from backend/.env');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected successfully via Mongoose');

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`) )
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });
}
module.exports = app;