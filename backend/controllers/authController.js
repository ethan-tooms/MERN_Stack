const bcrypt = require('bcryptjs');
const { User } = require('../models');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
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
        
        await User.create({ 
        firstName, lastName, 
        login, password: hashedPass, 
        email, role: 'user'})
        return res.status(201).json({message: 'User successfully registered'})
    }
    catch{
        return res.status(500).json({error: 'Server error'})
    }
}

exports.login = async (req, res) => {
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
}