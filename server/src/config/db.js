import mongoose from "mongoose";

export async function connectDb(uri) {
  if (!uri) {
    throw new Error("MongoDB connection URI is missing.");
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
