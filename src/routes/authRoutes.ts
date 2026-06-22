import { Router } from "express";
import {
  loginHandler,
  registerHandler,
  verifyEmailhandler,
} from "../controllers/authController";

const router = Router();

router.post("/register", registerHandler);
router.post("/login", loginHandler);
router.get("/verify-email", verifyEmailhandler);

export default router;
