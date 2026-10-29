require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const bcrypt = require('bcryptjs');
const { User } = require('./models'); 
const jwt = require('jsonwebtoken');  

const app = express();
app.use(cors());
app.use(express.json());


//---------------------------- endpoints --------------------------------------
// health checkpoint
app.get('/api/health', (req, res) => {
  res.json({status: 'ok'})
})

// register
app.post('/api/register', async (req, res) => {
  try{
    const { firstName, lastName, login, password, email } = req.body;
    if(!(login && password)) {
      return res.status(400).json({ error: 'Login and password are required' });
    }
    const exists = await User.findOne({ login: String(login) })
    if(exists){
      return res.status(409).json({ error: 'Login already exists'})
    } 
    const hashedPass = await bcrypt.hash(password, 10)
    
    const user = await User.create({ 
    firstName, lastName, 
    login, password: hashedPass, 
    email, role: 'user'})
    return res.status(200).json({message: 'User successfully registered'})
  }
  catch{
    return res.status(500).json({error: 'Server error'})
  }
})

//login
app.post('/api/login', async (req, res) => {
  try{
    const {login, password} = req.body;
    if(!(login && password)) {
      return res.status(400).json({ error: 'login and password are required' });
    }
    const user = await User.findOne({ login: String(login) })
    if(!user){
      return res.status(401).json({ error: 'Invalid login or password'})
    } 
    const correctPassword = await bcrypt.compare(password, user.password)
    if(!correctPassword){
      return res.status(401).json({ error: 'Invalid login or password'})
    } 
    const token = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET,
                           { expiresIn: '1h' });
    return res.status(200).json({
      message: 'User logged in', token,
      user: {
        id: user._id,
        login: user.login,
        firstName: user.firstName,
        lastName: user.lastName
      }
    });
  }
  catch{
    return res.status(500).json({error: 'Server error'})
  }
})
  
async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from backend/.env');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected successfully via Mongoose');

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`) )
}

start().catch((err) => {
  console.error('Database connection failed:', err.message);
  process.exit(1);
});