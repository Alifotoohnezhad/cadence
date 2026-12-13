import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { LocaleCode } from "@/types/domain";

export type OAuthProviderName = "google" | "github";

export interface IConnectedAccount {
  provider: OAuthProviderName;
  providerAccountId: string;
  email: string | null;
  connectedAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  image?: string | null;
  emailVerified?: Date | null;
  preferredLocale: LocaleCode;
  preferredTheme: "dark" | "light" | "system";
  emailNotificationsEnabled: boolean;
  connectedAccounts: IConnectedAccount[];
  lastLoginAt?: Date | null;
  lastActivityAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ConnectedAccountSchema = new Schema<IConnectedAccount>(
  {
    provider: { type: String, enum: ["google", "github"], required: true },
    providerAccountId: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true, default: null },
    connectedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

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
    image: { type: String, default: null },
    emailVerified: { type: Date, default: null },
    preferredLocale: { type: String, enum: ["en", "fa"], default: "en" },
    preferredTheme: { type: String, enum: ["dark", "light", "system"], default: "dark" },
    emailNotificationsEnabled: { type: Boolean, default: true },
    connectedAccounts: { type: [ConnectedAccountSchema], default: [] },
    lastLoginAt: { type: Date, default: null },
    lastActivityAt: { type: Date, default: null },
  },
  { timestamps: true }
);

UserSchema.index(
  { "connectedAccounts.provider": 1, "connectedAccounts.providerAccountId": 1 },
  { sparse: true }
);

export const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>("User", UserSchema);
