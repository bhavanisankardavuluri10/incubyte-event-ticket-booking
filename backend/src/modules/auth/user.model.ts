import mongoose, { Document, Model, Schema } from "mongoose";

export type UserRole = "user" | "admin" | "staff";

export type UserDocument = Document & {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const userSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["user", "admin", "staff"],
      default: "user",
      required: true,
    },
    emailVerifiedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

userSchema.set("toJSON", {
  transform: (_document, returned) => {
    const safeReturned = returned as Partial<{
      passwordHash: unknown;
      _id: unknown;
      createdAt: unknown;
      updatedAt: unknown;
    }>;
    delete safeReturned.passwordHash;
    delete safeReturned._id;
    delete safeReturned.createdAt;
    delete safeReturned.updatedAt;
    return returned;
  },
});

export const UserModel: Model<UserDocument> =
  mongoose.models.User ?? mongoose.model<UserDocument>("User", userSchema);
