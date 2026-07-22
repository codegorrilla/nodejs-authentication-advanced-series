"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetPasswordPageHandler = exports.resetPasswordHandler = exports.forgotPasswordHandler = exports.logoutHandler = exports.refreshHandler = exports.loginHandler = exports.verifyEmailhandler = exports.registerHandler = void 0;
const authSchema_1 = require("./authSchema");
const userModel_1 = __importDefault(require("../models/userModel"));
const hash_1 = require("../lib/hash");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const email_1 = require("../lib/email");
const token_1 = require("../lib/token");
const crypto_1 = __importDefault(require("crypto"));
const getAppUrl = () => {
    return process.env.APP_URL || `http://localhost:${process.env.PORT}`;
};
const registerHandler = async (req, res) => {
    try {
        const result = authSchema_1.registerSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data!",
                errors: result.error.flatten(),
            });
        }
        const { name, email, password } = result.data;
        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await userModel_1.default.findOne({ email: normalizedEmail });
        //checking if the user exists via email id
        if (existingUser) {
            return res.status(409).json({
                message: "Email already in use! try with a different email",
            });
        }
        //hashing password
        const passwordHash = await (0, hash_1.hashPassword)(password);
        //new user registration
        const newlyCreatedUser = await userModel_1.default.create({
            email: normalizedEmail,
            passwordHash,
            role: "user",
            isEmailVerified: false,
            twoFactorEnabled: false,
            name,
        });
        //email verification
        const verifyToken = jsonwebtoken_1.default.sign({
            sub: newlyCreatedUser.id,
        }, process.env.JWT_ACCESS_SECRET, {
            expiresIn: "1d",
        });
        const vertifyUrl = `${getAppUrl()}/auth/verify-email?token=${verifyToken}`;
        await (0, email_1.sendEmail)(newlyCreatedUser, "Verify your email", `<p>Please verify your email by clicking on this link:</p>
      <p><a href="${vertifyUrl}">${vertifyUrl}</a></p>`);
        return res.status(201).json({
            message: "User registered",
            user: {
                id: newlyCreatedUser.id,
                email: newlyCreatedUser.email,
                role: newlyCreatedUser.role,
                isEmailVerified: newlyCreatedUser.isEmailVerified,
            },
        });
    }
    catch (error) {
        console.log("Error", error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.registerHandler = registerHandler;
const verifyEmailhandler = async (req, res) => {
    const token = req.query.token;
    if (!token) {
        return res.status(400).json({
            message: "Verification token is missing",
        });
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_ACCESS_SECRET);
        const user = await userModel_1.default.findById(payload.sub);
        if (!user) {
            return res.status(400).json({ message: "User not found" });
        }
        if (user.isEmailVerified) {
            return res.json({ message: "Email is already verified" });
        }
        user.isEmailVerified = true;
        await user.save();
        return res.json({ message: "Email is now verified! You can login" });
    }
    catch (error) {
        console.log("Error", error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.verifyEmailhandler = verifyEmailhandler;
const loginHandler = async (req, res) => {
    try {
        const result = authSchema_1.loginSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data!",
                errors: result.error.flatten(),
            });
        }
        const { email, password } = result.data;
        const normalizedEmail = email.toLowerCase().trim();
        const user = await userModel_1.default.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const ok = await (0, hash_1.checkPassword)(password, user.passwordHash);
        if (!ok) {
            return res.status(400).json({ message: "Invalid password" });
        }
        // this will restrict user to be able to login right after the registration as without verifying their email id , no user will be able to login
        if (!user.isEmailVerified) {
            return res
                .status(403)
                .json({ message: "Please verify your email before logging in." });
        }
        const accessToken = (0, token_1.createAccessToken)(user.id, user.role, user.tokenVersion);
        const refreshToken = (0, token_1.createRefreshToken)(user.id, user.tokenVersion);
        const isProd = process.env.NODE_ENV === "production";
        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: isProd,
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return res.status(200).json({
            message: "Logged in successfully",
            accessToken,
            user: {
                id: user.id,
                email: user.email,
                isEmailVerified: user.isEmailVerified,
                twoFactorEnabled: user.twoFactorEnabled,
            },
        });
    }
    catch (error) {
        console.log("Error during login:", error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.loginHandler = loginHandler;
const refreshHandler = async (req, res) => {
    try {
        const token = req.cookies?.refreshToken;
        if (!token) {
            return res.status(401).json({ message: "Refresh token is missing" });
        }
        const payload = (0, token_1.verifyRefreshToken)(token);
        const user = await userModel_1.default.findById(payload.sub);
        if (!user) {
            return res.status(401).json({ message: "User nout found." });
        }
        if (user.tokenVersion !== payload.tokenVersion) {
            return res.status(401).json({ message: "Refresh token is not valid." });
        }
        const newAccessToken = (0, token_1.createAccessToken)(user.id, user.role, user.tokenVersion);
        const newRefreshToken = (0, token_1.createRefreshToken)(user.id, user.tokenVersion);
        const isProd = process.env.NODE_ENV === "production";
        res.cookie("refreshToken", newRefreshToken, {
            httpOnly: true,
            secure: isProd,
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return res.status(200).json({
            message: "Token refreshed",
            accessToken: newAccessToken,
            user: {
                id: user.id,
                email: user.email,
                isEmailVerified: user.isEmailVerified,
                twoFactorEnabled: user.twoFactorEnabled,
            },
        });
    }
    catch (error) {
        console.log("Error", error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.refreshHandler = refreshHandler;
const logoutHandler = async (req, res) => {
    res.clearCookie("refreshToken", { path: "/" });
    return res.status(200).json({
        message: "Logged out successfully",
    });
};
exports.logoutHandler = logoutHandler;
const forgotPasswordHandler = async (req, res) => {
    const { email } = req.body;
    if (!email) {
        return res.status(400).json({ message: "Email is required" });
    }
    const normalizedEmail = email.toLowerCase().trim();
    try {
        const user = await userModel_1.default.findOne({ email: normalizedEmail });
        if (!user) {
            return res.json({
                mesage: "If an account with this email exists, we will send you a reset link",
            });
        }
        const rawToken = crypto_1.default.randomBytes(32).toString("hex");
        const tokenHash = crypto_1.default
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");
        user.resetPasswordToken = tokenHash;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
        await user.save();
        const resetUrl = `${getAppUrl()}/auth/reset-password?token=${rawToken}`;
        await (0, email_1.sendEmail)(user.email, "Reset your password", `<p> You requested passowrd reset. click on the below link to reset the password.</p>
      <p><a href='${resetUrl}'>${resetUrl}</a></p>
      `);
        return res.json({
            mesage: "If an account with this email exists, we will send you a reset link",
        });
    }
    catch (error) {
        console.log("Error", error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.forgotPasswordHandler = forgotPasswordHandler;
const resetPasswordHandler = async (req, res) => {
    const { token, password } = req.body;
    if (!token) {
        return res.status(400).json({ message: "Reset token is missing." });
    }
    if (!password || password.length < 6) {
        return res
            .status(400)
            .json({ message: "Password must be at least 6 charatcers long" });
    }
    try {
        const tokenHash = crypto_1.default.createHash("sha256").update(token).digest("hex");
        const user = await userModel_1.default.findOne({
            resetPasswordToken: tokenHash,
            resetPasswordExpires: { $gt: new Date() }, // expiry must be in future
        });
        if (!user) {
            return res.status(400).json({ message: "Invalid or expired token" });
        }
        const newPasswordhash = await (0, hash_1.hashPassword)(password);
        user.passwordHash = newPasswordhash;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        user.tokenVersion = user.tokenVersion + 1; //revoke all existing tokens
        await user.save();
        return res.json({
            message: "Password reset successfully.",
        });
    }
    catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
exports.resetPasswordHandler = resetPasswordHandler;
const getErrorPage = (title, message) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-primary: #0b0f19;
      --bg-secondary: rgba(255, 255, 255, 0.03);
      --border-color: rgba(255, 255, 255, 0.08);
      --text-primary: #f3f4f6;
      --text-secondary: #9ca3af;
      --error-color: #ef4444;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Outfit', sans-serif;
      background-color: var(--bg-primary);
      color: var(--text-primary);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      position: relative;
      overflow: hidden;
    }

    body::before {
      content: "";
      position: absolute;
      width: 400px;
      height: 400px;
      background: radial-gradient(circle, rgba(239, 68, 68, 0.1) 0%, rgba(0, 0, 0, 0) 70%);
      top: -100px;
      left: -100px;
      z-index: 0;
    }

    .container {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 440px;
    }

    .card {
      background: rgba(17, 24, 39, 0.7);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid var(--border-color);
      border-radius: 24px;
      padding: 40px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
      text-align: center;
    }

    .status-icon.error {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      color: var(--error-color);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
    }

    .status-icon.error svg {
      width: 32px;
      height: 32px;
      stroke: currentColor;
      stroke-width: 2.5;
      fill: none;
    }

    h1 {
      font-size: 24px;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 12px;
      letter-spacing: -0.5px;
    }

    .subtitle {
      font-size: 14px;
      color: var(--text-secondary);
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="status-icon error">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
      </div>
      <h1>${title}</h1>
      <p class="subtitle">${message}</p>
    </div>
  </div>
</body>
</html>
`;
const getResetPage = () => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-primary: #0b0f19;
      --bg-secondary: rgba(255, 255, 255, 0.03);
      --border-color: rgba(255, 255, 255, 0.08);
      --text-primary: #f3f4f6;
      --text-secondary: #9ca3af;
      --accent-color: #6366f1;
      --accent-gradient: linear-gradient(135deg, #6366f1 0%, #a855f7 100%);
      --error-color: #ef4444;
      --success-color: #10b981;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Outfit', sans-serif;
      background-color: var(--bg-primary);
      color: var(--text-primary);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      overflow-x: hidden;
      position: relative;
    }

    body::before {
      content: "";
      position: absolute;
      width: 400px;
      height: 400px;
      background: radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, rgba(0, 0, 0, 0) 70%);
      top: -100px;
      left: -100px;
      z-index: 0;
    }
    
    body::after {
      content: "";
      position: absolute;
      width: 400px;
      height: 400px;
      background: radial-gradient(circle, rgba(168, 85, 247, 0.15) 0%, rgba(0, 0, 0, 0) 70%);
      bottom: -100px;
      right: -100px;
      z-index: 0;
    }

    .container {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 440px;
    }

    .card {
      background: rgba(17, 24, 39, 0.7);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid var(--border-color);
      border-radius: 24px;
      padding: 40px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
      transition: transform 0.3s ease, box-shadow 0.3s ease;
    }

    .card:hover {
      box-shadow: 0 20px 40px rgba(99, 102, 241, 0.1);
    }

    .header {
      text-align: center;
      margin-bottom: 32px;
    }

    .logo-container {
      width: 56px;
      height: 56px;
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;
      color: var(--accent-color);
      box-shadow: inset 0 0 12px rgba(99, 102, 241, 0.1);
    }

    .logo-container svg {
      width: 28px;
      height: 28px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    h1 {
      font-size: 24px;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 8px;
      letter-spacing: -0.5px;
    }

    .subtitle {
      font-size: 14px;
      color: var(--text-secondary);
    }

    .form-group {
      margin-bottom: 20px;
      position: relative;
    }

    label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-secondary);
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .input-wrapper {
      position: relative;
    }

    .input-icon {
      position: absolute;
      left: 16px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-secondary);
      display: flex;
      align-items: center;
      pointer-events: none;
    }

    .input-icon svg {
      width: 20px;
      height: 20px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }

    input {
      width: 100%;
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 14px 16px 14px 48px;
      font-size: 15px;
      color: var(--text-primary);
      font-family: inherit;
      transition: all 0.2s ease;
      outline: none;
    }

    input:focus {
      border-color: var(--accent-color);
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
      background: rgba(0, 0, 0, 0.3);
    }

    .toggle-password {
      position: absolute;
      right: 16px;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      color: var(--text-secondary);
      cursor: pointer;
      display: flex;
      align-items: center;
      padding: 4px;
      border-radius: 4px;
      transition: color 0.2s;
    }

    .toggle-password:hover {
      color: var(--text-primary);
    }

    .toggle-password svg {
      width: 18px;
      height: 18px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }

    .validation-rules {
      margin-top: 8px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    .rule-item {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 4px;
      transition: color 0.2s;
    }

    .rule-item svg {
      width: 14px;
      height: 14px;
      stroke: currentColor;
      stroke-width: 2.5;
      fill: none;
    }

    .rule-item.valid {
      color: var(--success-color);
    }

    .rule-item.invalid {
      color: var(--text-secondary);
    }

    .btn-submit {
      width: 100%;
      background: var(--accent-gradient);
      border: none;
      border-radius: 12px;
      padding: 14px;
      font-size: 15px;
      font-weight: 600;
      color: white;
      cursor: pointer;
      transition: all 0.2s ease;
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-top: 28px;
    }

    .btn-submit:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 16px rgba(99, 102, 241, 0.35);
      filter: brightness(1.1);
    }

    .btn-submit:active:not(:disabled) {
      transform: translateY(1px);
    }

    .btn-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      box-shadow: none;
    }

    .spinner {
      width: 18px;
      height: 18px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: white;
      animation: spin 0.8s linear infinite;
      display: none;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .message {
      padding: 14px 16px;
      border-radius: 12px;
      font-size: 14px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 24px;
      display: none;
      animation: fadeIn 0.3s ease;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .message.error {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      color: #fca5a5;
      display: flex;
    }

    .message.success {
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid rgba(16, 185, 129, 0.2);
      color: #a7f3d0;
      display: flex;
    }

    .message svg {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
      stroke: currentColor;
      stroke-width: 2;
      fill: none;
    }

    .status-card {
      text-align: center;
      padding: 8px 0;
      animation: fadeIn 0.4s ease;
    }

    .status-icon.success {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid rgba(16, 185, 129, 0.2);
      color: var(--success-color);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
    }

    .status-icon.success svg {
      width: 32px;
      height: 32px;
      stroke: currentColor;
      stroke-width: 2.5;
      fill: none;
    }

    .status-btn {
      display: inline-block;
      text-decoration: none;
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      color: var(--text-primary);
      padding: 12px 24px;
      font-size: 14px;
      font-weight: 500;
      margin-top: 24px;
      transition: all 0.2s;
    }

    .status-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.15);
    }
  </style>
</head>
<body>

  <div class="container">
    <div class="card" id="mainCard">
      
      <div id="formState">
        <div class="header">
          <div class="logo-container">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <h1>Reset password</h1>
          <p class="subtitle">Enter your new secure password below</p>
        </div>

        <div id="alertMessage" class="message"></div>

        <form id="resetForm" novalidate>
          <div class="form-group">
            <label for="password">New Password</label>
            <div class="input-wrapper">
              <span class="input-icon">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </span>
              <input type="password" id="password" placeholder="••••••••" required autocomplete="new-password">
              <button type="button" class="toggle-password" onclick="togglePasswordVisibility('password')">
                <svg id="password-eye" viewBox="0 0 24 24">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
            </div>
            
            <div class="validation-rules">
              <div class="rule-item invalid" id="ruleLength">
                <svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5" stroke="currentColor" stroke-width="2.5" fill="none"></path></svg>
                <span>At least 6 characters long</span>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label for="confirmPassword">Confirm Password</label>
            <div class="input-wrapper">
              <span class="input-icon">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </span>
              <input type="password" id="confirmPassword" placeholder="••••••••" required autocomplete="new-password">
              <button type="button" class="toggle-password" onclick="togglePasswordVisibility('confirmPassword')">
                <svg id="confirmPassword-eye" viewBox="0 0 24 24">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
            </div>
            
            <div class="validation-rules">
              <div class="rule-item invalid" id="ruleMatch">
                <svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5" stroke="currentColor" stroke-width="2.5" fill="none"></path></svg>
                <span>Passwords must match</span>
              </div>
            </div>
          </div>

          <button type="submit" class="btn-submit" id="submitBtn" disabled>
            <span>Reset Password</span>
            <div class="spinner" id="btnSpinner"></div>
          </button>
        </form>
      </div>

      <div id="successState" class="status-card" style="display: none;">
        <div class="status-icon success">
          <svg viewBox="0 0 24 24">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" stroke="currentColor" stroke-width="2.5" fill="none"></path>
            <polyline points="22 4 12 14.01 9 11.01" stroke="currentColor" stroke-width="2.5" fill="none"></polyline>
          </svg>
        </div>
        <h1>Reset Successful</h1>
        <p class="subtitle" style="margin-top: 8px;">Your password has been successfully updated. You can now use your new password to sign in.</p>
      </div>

    </div>
  </div>

  <script>
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const submitBtn = document.getElementById('submitBtn');
    const btnSpinner = document.getElementById('btnSpinner');
    const alertMessage = document.getElementById('alertMessage');
    const formState = document.getElementById('formState');
    const successState = document.getElementById('successState');
    
    const ruleLength = document.getElementById('ruleLength');
    const ruleMatch = document.getElementById('ruleMatch');

    let isLengthValid = false;
    let isMatchValid = false;

    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');

    function togglePasswordVisibility(fieldId) {
      const field = document.getElementById(fieldId);
      const eyeIcon = document.getElementById(fieldId + '-eye');
      if (field.type === 'password') {
        field.type = 'text';
        eyeIcon.innerHTML = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>';
      } else {
        field.type = 'password';
        eyeIcon.innerHTML = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
      }
    }

    function validateForm() {
      const pwd = passwordInput.value;
      const confirmPwd = confirmPasswordInput.value;

      isLengthValid = pwd.length >= 6;
      if (isLengthValid) {
        ruleLength.classList.remove('invalid');
        ruleLength.classList.add('valid');
      } else {
        ruleLength.classList.remove('valid');
        ruleLength.classList.add('invalid');
      }

      isMatchValid = pwd && pwd === confirmPwd;
      if (isMatchValid) {
        ruleMatch.classList.remove('invalid');
        ruleMatch.classList.add('valid');
      } else {
        ruleMatch.classList.remove('valid');
        ruleMatch.classList.add('invalid');
      }

      submitBtn.disabled = !(isLengthValid && isMatchValid);
    }

    passwordInput.addEventListener('input', validateForm);
    confirmPasswordInput.addEventListener('input', validateForm);

    document.getElementById('resetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!isLengthValid || !isMatchValid) return;

      submitBtn.disabled = true;
      btnSpinner.style.display = 'block';
      alertMessage.style.display = 'none';
      alertMessage.className = 'message';

      try {
        const response = await fetch('/auth/reset-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            token: token,
            password: passwordInput.value
          })
        });

        const result = await response.json();

        if (response.ok) {
          formState.style.display = 'none';
          successState.style.display = 'block';
        } else {
          showError(result.message || 'Something went wrong. Please try again.');
        }
      } catch (err) {
        showError('Network error. Please check your connection and try again.');
      } finally {
        btnSpinner.style.display = 'none';
        if (successState.style.display !== 'block') {
          submitBtn.disabled = false;
        }
      }
    });

    function showError(msg) {
      alertMessage.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg><span>' + msg + '</span>';
      alertMessage.className = 'message error';
      alertMessage.style.display = 'flex';
    }
  </script>
</body>
</html>
`;
const resetPasswordPageHandler = async (req, res) => {
    const token = req.query.token;
    if (!token) {
        return res
            .status(400)
            .send(getErrorPage("Token Missing", "The password reset token is missing from the URL. Please use the complete link provided in your email."));
    }
    try {
        const tokenHash = crypto_1.default.createHash("sha256").update(token).digest("hex");
        const user = await userModel_1.default.findOne({
            resetPasswordToken: tokenHash,
            resetPasswordExpires: { $gt: new Date() }, // expiry must be in future
        });
        if (!user) {
            return res
                .status(400)
                .send(getErrorPage("Link Invalid or Expired", "This password reset link is invalid, expired, or has already been used. Please request a new link to reset your password."));
        }
        return res.send(getResetPage());
    }
    catch (error) {
        console.log("Error in resetPasswordPageHandler:", error);
        return res
            .status(500)
            .send(getErrorPage("Internal Server Error", "An unexpected error occurred while processing your request. Please try again later."));
    }
};
exports.resetPasswordPageHandler = resetPasswordPageHandler;
