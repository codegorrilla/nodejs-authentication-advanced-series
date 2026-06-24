import { Router } from "express";
import {
  loginHandler,
  refreshHandler,
  registerHandler,
  verifyEmailhandler,
} from "../controllers/authController";

const router = Router();

router.post("/register", registerHandler);
router.post("/login", loginHandler);
router.get("/verify-email", verifyEmailhandler);
router.post("/refresh", refreshHandler);

export default router;
