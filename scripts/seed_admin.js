require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/user");

const MONGODB_URL =
  process.env.MONGODB_URL || "mongodb://localhost/employee-review-system";

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || process.argv[2] || "")
    .trim()
    .toLowerCase();
  const password = process.env.ADMIN_PASSWORD || process.argv[3] || "";
  const name = (process.env.ADMIN_NAME || process.argv[4] || "Admin").trim();

  if (!email) {
    console.error(
      "Usage: ADMIN_EMAIL=admin@example.com [ADMIN_PASSWORD=secret] [ADMIN_NAME='Admin'] npm run seed:admin\n" +
        "   or: npm run seed:admin -- admin@example.com secret 'Admin Name'"
    );
    process.exit(1);
  }

  mongoose.set("strictQuery", false);
  await mongoose.connect(MONGODB_URL, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  const existing = await User.findOne({ email });
  if (existing) {
    existing.isAdmin = true;
    await existing.save();
    console.log(`Promoted existing user ${email} to admin.`);
  } else {
    if (password.length < 6) {
      console.error(
        "A password of at least 6 characters is required to create a new admin user."
      );
      await mongoose.disconnect();
      process.exit(1);
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      name,
      email,
      password: hashedPassword,
      isAdmin: true,
      reviewArray: [],
      reviews: [],
    });
    console.log(`Created new admin user ${email}.`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch(async (err) => {
  console.error("Failed to seed admin:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
