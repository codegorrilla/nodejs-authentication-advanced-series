import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/authRoutes";
import userRouter from "./routes/userRoutes";
import adminRouter from "./routes/adminRoutes";

const app = express();

app.use(express.json());
app.use(cookieParser());

// Enforce pretty-printed JSON output with 2 spaces indentation
app.set("json spaces", 2);

//default route
app.get("/", (req, res) => {
  //res.json({ message: "Welcome to the Authentication API" });
  res.send("Welcome to the Authentication API");
});

//health check the app
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Server is running",
    timestamp: new Date().toLocaleString(),
  });
  //res.send(`Server is running successfully on ${new Date().toLocaleString()} `);
});

app.use("/auth", authRouter);
app.use("/user", userRouter);
app.use("/admin/", adminRouter);

export default app;
