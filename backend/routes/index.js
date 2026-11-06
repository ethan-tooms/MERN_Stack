const express = require('express');
const router = express.Router();

// health checkpoint
router.get('/health', (req, res) => {
  res.json({status: 'ok'})
})

router.use('/auth', require('./auth'));
// router.use('/users', require('./users'));
// router.use('/courses', require('./courses'));
// router.use('/rounds', require('./rounds'));
// router.use('/stats', require('./stats'));

router.use('/docs', require('./docs'));

module.exports = router;