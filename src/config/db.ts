import mongoose from "mongoose";

const connectToDb = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI!);
    console.log("Mongo connection is successfully establised");
  } catch (error) {
    console.error("MongoDb connection error");
    process.exit(1);
  }
};

export { connectToDb };
