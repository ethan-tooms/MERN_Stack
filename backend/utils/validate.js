const CLUBS = ['Driver', '3W', '5W', '7W', '3H', '4H', '5H', '3i', '4i',
               '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW'];

// true if it looks like an email
const isValidEmail = (email) => String(email).includes('@');

// returns "(xxx) xxx-xxxx", or null if it isn't 10 digits
const normalizePhone = (phone) => {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length !== 10) return null;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
};

// true if 1–14 different known clubs
const isValidBag = (bag) =>
  Array.isArray(bag) &&
  bag.length >= 1 && bag.length <= 14 &&
  new Set(bag).size === bag.length &&
  bag.every((club) => CLUBS.includes(club));

module.exports = { CLUBS, isValidEmail, normalizePhone, isValidBag };