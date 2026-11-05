db = db.getSiblingDB('pinpoint');

if (!db.getCollectionNames().includes('users')) {
  db.createCollection('users');
}

let user = db.users.findOne({ login: "johnaedo" });
if (!user) {
  // This script runs in the Mongo shell, not through the User model, so the
  // password can't be hashed here automatically. The value below is the
  // bcrypt hash of "COP4331", made with:
  //   node -e "console.log(require('bcryptjs').hashSync('COP4331', 10))"
  const result = db.users.insertOne({
    firstName: "John",
    lastName: "Aedo",
    login: "johnaedo",
    password: "$2b$10$Fpf80wOdwoKKcnVRhc68KOn8yJGNJFLcmgKC4qyueZcQXHD1xA.Vy",
    email: "cs@ucf.edu",
    phone: "111-111-1111",
    role: "user"
  });
  user = { _id: result.insertedId };
}

let user2 = db.users.findOne({ login: "test" });
if (!user2) {
  // This script runs in the Mongo shell, not through the User model, so the
  // password can't be hashed here automatically. The value below is the
  // bcrypt hash of "COP4331", made with:
  //   node -e "console.log(require('bcryptjs').hashSync('COP4331', 10))"
  const result = db.users.insertOne({
    firstName: "test",
    lastName: "test",
    login: "test",
    password: "$2b$10$Fpf80wOdwoKKcnVRhc68KOn8yJGNJFLcmgKC4qyueZcQXHD1xA.Vy",
    email: "test@example.com",
    phone: "222-222-2222",
    role: "user"
  });
  user2 = { _id: result.insertedId };
}