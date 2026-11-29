// 6-digit codes sent by email, for email verification and password reset.
// Only a bcrypt hash of the code is saved (like passwords), so someone who can
// read the database still can't use a code.

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// How long a code works after it's sent
const CODE_TTL_MINUTES = 15;
// Wrong guesses allowed before the code stops working (a 6-digit code could
// otherwise be guessed by trying many times). The user then asks for a new one.
const MAX_ATTEMPTS = 5;

// Returns the code to email, and what to save on the user ({ hash, expiresAt, attempts })
const newCode = async () => {
  // crypto.randomInt is unpredictable, unlike Math.random()
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  return {
    code,
    stored: {
      hash: await bcrypt.hash(code, 10),
      expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
      attempts: 0
    }
  };
};

// Compares a code typed by the user with the saved one.
// Returns 'ok', 'wrong', 'expired', 'locked' (too many wrong tries) or 'missing' (no code was sent).
// The order matters: an expired or locked code is refused before it's even compared.
const checkCode = async (stored, code) => {
  if (!stored || !stored.hash) return 'missing';
  if (stored.expiresAt < new Date()) return 'expired';
  if (stored.attempts >= MAX_ATTEMPTS) return 'locked';
  return (await bcrypt.compare(String(code), stored.hash)) ? 'ok' : 'wrong';
};

module.exports = { newCode, checkCode, CODE_TTL_MINUTES, MAX_ATTEMPTS };
