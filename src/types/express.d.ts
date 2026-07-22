declare namespace Express {
  interface Request {
    user?: {
      id: string;
      role: "user" | "admin";
      tokenVersion: number;
    };
  }
}
