import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { LocaleCode } from "@/types/domain";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  image?: string;
  emailVerified?: Date | null;
  preferredLocale: LocaleCode;
  preferredTheme: "dark" | "light" | "system";
  emailNotificationsEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, select: false },
    image: { type: String },
    emailVerified: { type: Date, default: null },
    preferredLocale: { type: String, enum: ["en", "fa"], default: "en" },
    preferredTheme: { type: String, enum: ["dark", "light", "system"], default: "dark" },
    emailNotificationsEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>("User", UserSchema);
