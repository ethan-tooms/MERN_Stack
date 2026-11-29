const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// How much work bcrypt does per hash. Each +1 doubles the time it takes,
// which is what makes stolen hashes slow to crack. 10 is a common default.
const SALT_ROUNDS = 10;

// A 6-digit code sent by email (see utils/codes.js). Only its hash is saved.
// attempts counts wrong guesses, so the code stops working after too many.
const codeSchema = new mongoose.Schema(
	{
		hash: { type: String, required: true },
		expiresAt: { type: Date, required: true },
		attempts: { type: Number, default: 0 }
	},
	{ _id: false }
);

// Mongoose automatically adds an _id field to the schema
const userSchema = new mongoose.Schema(
	{
		firstName: {
			type: String,
			default: '',
			trim: true
		},
		lastName: {
			type: String,
			default: '',
			trim: true
		},
		login: {
			type: String,
			required: [true, 'Login username is required'],
			unique: true,
			trim: true
		},
		password: {
			type: String,
			required: [true, 'Password is required']
		},
		email: {
			type: String,
			default: '',
			trim: true
		},
		phone: {
			type: String,
			default: '',
			trim: true
		},
		bag: {
			type: [String],
			default: ['Driver', '3W', '5W', '4H', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW', 'LW']    
		},
		role: {
			type: String,
			default: 'user',
			trim: true
		},
		// Login is refused until this is true.
		// The default is true on purpose: users saved before email verification existed
		// (like the seed users) don't have this field, and Mongoose fills in the default
		// when it reads them, so they can still log in. Register sets it to false.
		emailVerified: {
			type: Boolean,
			default: true
		},
		// The current codes, if any. Removed once used.
		verifyCode: {
			type: codeSchema,
			default: undefined
		},
		resetCode: {
			type: codeSchema,
			default: undefined
		}
	},
	{
		collection: 'users',
		versionKey: false
	}
);

// Hash the password whenever it is set or changed, so a plain-text
// password is never written to the database.
userSchema.pre('save', async function () {
	if (!this.isModified('password')) return;
	this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

// Compare a login attempt against the stored hash.
userSchema.methods.checkPassword = function (candidate) {
	return bcrypt.compare(candidate, this.password);
};

// Remove the password hash whenever a user document is sent as JSON
// (for example, the document returned by User.create()).
userSchema.set('toJSON', {
	transform: (doc, ret) => {
		delete ret.password;
		delete ret.verifyCode;
		delete ret.resetCode;
		return ret;
	}
});

module.exports = mongoose.model('User', userSchema);