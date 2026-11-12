const { User } = require('../models');
const { createToken } = require('../middleware/auth');
const { toUser } = require('../utils/toUser');
const { isValidEmail, normalizePhone } = require('../utils/validate');


exports.register = async (req, res) => {
    const { firstName, lastName, login, password, email } = req.body;
    if(!(login && password)) {
        return res.status(400).json({ error: 'Login and password are required' });
    }
    if(await User.findOne({ login: String(login) })){
        return res.status(409).json({ error: 'Login already exists'})
    }
    // If email => check email
    if (req.body.email !== undefined && !isValidEmail(req.body.email)){
        return res.status(400).json({ error: 'Please enter a valid email. (e.g., janedoe@gmail.com)' });
    }

    // if phone => check phone
    if (req.body.phone !== undefined && req.body.phone !== '') {
        const phone = normalizePhone(req.body.phone);
        if (!phone) {
            return res.status(400).json({ error: 'Please enter a 10-digit phone number.' });
        }
        req.body.phone = phone;
    }
    const user = await User.create({
        firstName, lastName, login, password, email, phone:  req.body.phone, role: 'user'
    });
    return res.status(201).json({ message: 'User successfully registered', 
                            token: createToken(user), user: toUser(user) });

}

exports.login = async (req, res) => {
    const {login, password} = req.body;
    if(!(login && password)) {
        return res.status(400).json({ error: 'login and password are required' });
    }
    const user = await User.findOne({ login: String(login) })
    if(!user){
        return res.status(401).json({ error: 'Invalid login or password'})
    } 
    const correctPassword = await user.checkPassword(String(password));
    if(!correctPassword){
        return res.status(401).json({ error: 'Invalid login or password'})
    } 
    return res.status(200).json({ message: 'User logged in', 
                                token: createToken(user), user: toUser(user) });
}

exports.me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if(!user){
      return res.status(404).json({ error: 'User not found.'})
  }
  return res.status(200).json({ user: toUser(user)});
}