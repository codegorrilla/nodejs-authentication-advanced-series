import "dotenv/config";
import { connectToDb } from "./config/db";
import app from "./app";

const startServer = async () => {
  try {
    await connectToDb();

    const port = process.env.PORT;

    app.listen(port, () => {
      console.log(`Server running successfully at ${port}`);
    });
  } catch (error) {
    console.error("Error while starting the server", error);
    process.exit(1);
  }
};

startServer();
