import User from "../models/userModel.js";
import validator from "validator";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const createToken = (user) => {
  const jwtSecret = process.env.JWT_SECRET;
  const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "7d";
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not configured.");
  }
  return jwt.sign(
    { id: user._id, tokenVersion: user.tokenVersion ?? 0 },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );
};

// REGISTER A USER
export async function registerUser(req, res) {
  const rawName = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const rawEmail =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!rawName || !rawEmail || !password) {
    return res.status(400).json({
      success: false,
      message: "All fields are required.",
    });
  }
  if (!validator.isEmail(rawEmail)) {
    return res.status(400).json({
      success: false,
      message: "Invalid email.",
    });
  }
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters.",
    });
  }

  try {
    if (await User.findOne({ email: rawEmail })) {
      return res.status(409).json({
        success: false,
        message: "User already exists.",
      });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: rawName,
      email: rawEmail,
      password: hashed,
    });
    const token = createToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("Register error:", err?.message || "Unknown error");
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
}

// LOGIN A USER
export async function loginUser(req, res) {
  const rawEmail =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!rawEmail || !password) {
    return res.status(400).json({
      success: false,
      message: "Both email and password are required.",
    });
  }

  try {
    const user = await User.findOne({ email: rawEmail });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = createToken(user);
    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("Login error:", err?.message || "Unknown error");
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
}

// LOGOUT USER (invalidate existing tokens server-side)
export async function logoutUser(req, res) {
  try {
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (err) {
    console.error("Logout error:", err?.message || "Unknown error");
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
}

// GET USER DETAILS
export async function getCurrentUser(req, res) {
  try {
    const user = await User.findById(req.user._id).select("name email createdAt");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }
    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error("Get user error:", err?.message || "Unknown error");
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
}

// UPDATE USER DETAILS
export async function updateProfile(req, res) {
  const rawName = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const rawEmail =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!rawName || !rawEmail || !validator.isEmail(rawEmail)) {
    return res.status(400).json({
      success: false,
      message: "Valid name and email are required.",
    });
  }

  try {
    const exists = await User.findOne({
      email: rawEmail,
      _id: { $ne: req.user._id },
    });
    if (exists) {
      return res.status(409).json({
        success: false,
        message: "Email already in use.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: rawName, email: rawEmail },
      { new: true, runValidators: true, select: "name email" }
    );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("Update profile error:", err?.message || "Unknown error");
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
}

// CHANGE PASSWORD
export async function updatePassword(req, res) {
  const currentPassword =
    typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword =
    typeof req.body.newPassword === "string" ? req.body.newPassword : "";

  if (!currentPassword || !newPassword || newPassword.length < 8) {
    return res.status(400).json({
      success: false,
      message: "New password must be at least 8 characters.",
    });
  }

  try {
    const user = await User.findById(req.user._id).select("password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (err) {
    console.error("Update password error:", err?.message || "Unknown error");
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
}
