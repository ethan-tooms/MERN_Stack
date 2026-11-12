const toUser = (user) => ({
    id: user._id,
    login: user.login,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    bag: user.bag
});

module.exports = {toUser};
