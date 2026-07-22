import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../lib/token";
import userModel from "../models/userModel";

const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  // Access authorization header via Express req.headers or req.get()
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "You're not auth user! you can not enter the page.",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = verifyAccessToken(token);
    const user = await userModel.findById(payload.sub);

    if (!user) {
      return res
        .status(401)
        .json({ message: "User not found!, you can not enter the page" });
    }

    if (user.tokenVersion !== payload.tokenVersion) {
      return res.status(401).json({ message: "Token invalidated" });
    }

    const authReq = req as any;

    authReq.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    };

    next();
  } catch (error) {
    return res.status(401).json({ message: "Token invalid" });
  }
};

export default requireAuth;
