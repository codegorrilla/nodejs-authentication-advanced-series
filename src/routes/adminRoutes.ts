import { Router, Request, Response } from "express";
import requireAuth from "../middleware/requireAuth";
import requireRole from "../middleware/requireRole";
import userModel from "../models/userModel";

const router = Router();

router.get(
  "/users",
  requireAuth,
  requireRole("admin"),
  async (req: Request, res: Response) => {
    try {
      const users = await userModel
        .find(
          {},
          {
            email: 1,
            role: 1,
            isEmailVerified: 1,
            createdAt: 1,
          },
        )
        .sort({ createdAt: -1 });

      const result = users.map((user) => ({
        id: user.id,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
      }));

      return res.json({ users: result });
    } catch (error) {
      console.log("Error", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  },
);

export default router;
