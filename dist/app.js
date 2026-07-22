"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const app = (0, express_1.default)();
app.use(express_1.default.json());
app.use((0, cookie_parser_1.default)());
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
app.use("/auth", authRoutes_1.default);
exports.default = app;
