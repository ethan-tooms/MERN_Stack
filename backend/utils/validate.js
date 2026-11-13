// Input checks shared by register (authController) and PATCH /users/me (usersController).
// These only answer "is it valid?" (or return the cleaned value);
// the controllers decide the status code and the error message.

// Every club a bag can contain (from mobile's API_REQUESTS.md).
// models/User.js uses 13 of them as the default bag.
const CLUBS = ['Driver', '3W', '5W', '7W', '3H', '4H', '5H', '3i', '4i',
               '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW'];

// true if it looks like an email
const isValidEmail = (email) => String(email).includes('@');

// returns "(xxx) xxx-xxxx", or null if it isn't 10 digits
// Accepts any format: "4075550100", "407-555-0100", "(407) 555-0100", "407.555.0100"
const normalizePhone = (phone) => {
  const digits = String(phone).replace(/\D/g, ''); // keep only the digits
  if (digits.length !== 10) return null;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
};

// true if 1–14 different known clubs
const isValidBag = (bag) =>
  Array.isArray(bag) &&
  bag.length >= 1 && bag.length <= 14 &&
  new Set(bag).size === bag.length &&        // a Set drops duplicates: same size = no duplicates
  bag.every((club) => CLUBS.includes(club)); // every club is on the list

module.exports = { CLUBS, isValidEmail, normalizePhone, isValidBag };
