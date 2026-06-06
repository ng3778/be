const mongoose = require("mongoose");
require("dotenv").config();

async function dbConnect() {
  mongoose
    .connect(process.env.DB_URL)
    .then(() => console.log("Connected to MongoDB!"))
    .catch((error) => console.error("MongoDB connection error:", error));
}
module.exports = dbConnect;
