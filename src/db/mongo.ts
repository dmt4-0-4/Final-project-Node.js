import mongoose from "mongoose";

export async function connectMongo(url: string) {
    await mongoose.connect(url, { serverSelectionTimeoutMS: 5000 });
    return mongoose.connection;
}