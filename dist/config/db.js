"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectToDb = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const connectToDb = async () => {
    try {
        await mongoose_1.default.connect(process.env.MONGO_URI);
        console.log("Mongo connection is successfully establised");
    }
    catch (error) {
        console.error("MongoDb connection error");
        process.exit(1);
    }
};
exports.connectToDb = connectToDb;
