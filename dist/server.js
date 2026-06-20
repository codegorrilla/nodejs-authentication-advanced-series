"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const db_1 = require("./config/db");
const app_1 = __importDefault(require("./app"));
const startServer = async () => {
    try {
        await (0, db_1.connectToDb)();
        const port = process.env.PORT;
        app_1.default.listen(port, () => {
            console.log(`Server running successfully at ${port}`);
        });
    }
    catch (error) {
        console.error("Error while starting the server", error);
        process.exit(1);
    }
};
startServer();
