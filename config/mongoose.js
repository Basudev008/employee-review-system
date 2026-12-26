const mongoose = require("mongoose");

mongoose.set("strictQuery", false);

const MONGODB_URL =
  process.env.MONGODB_URL || "mongodb://localhost/employee-review-system";

mongoose.connect(MONGODB_URL, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const db = mongoose.connection;

db.on("error", console.error.bind(console, "connection error to db:"));

module.exports = db;
