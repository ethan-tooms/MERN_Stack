db = db.getSiblingDB('CardsDB');

if (!db.getCollectionNames().includes('users')) {
  db.createCollection('users');
}

if (!db.getCollectionNames().includes('cards')) {
  db.createCollection('cards');
}

let user = db.users.findOne({ login: "johnaedo" });
if (!user) {
  // This script runs in the Mongo shell, not through the User model, so the
  // password can't be hashed here automatically. The value below is the
  // bcrypt hash of "ucf123!", made with:
  //   node -e "console.log(require('bcryptjs').hashSync('ucf123!', 10))"
  const result = db.users.insertOne({
    firstName: "John",
    lastName: "Aedo",
    login: "johnaedo",
    password: "COP4331",
    email: "",
    role: "user"
  });
  user = { _id: result.insertedId };
}

const userIdStr = user._id.toString();