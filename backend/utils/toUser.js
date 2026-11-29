// The user object every route sends back (register, login, /auth/me, PATCH /users/me).
// One definition so all routes return exactly the same shape: the mobile app stores
// whichever one answered last. Never includes the password or role.
// To return a new field everywhere, add it here.
const toUser = (user) => ({
    id: user._id,
    login: user.login,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    bag: user.bag,
    // false right after register: the apps show the "enter your code" screen
    emailVerified: user.emailVerified
});

module.exports = {toUser};
