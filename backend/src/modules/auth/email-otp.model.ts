import mongoose, { Document, Model, Schema, Types } from "mongoose";

export type EmailOtpDocument = Document & {
  userId: Types.ObjectId;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  consumedAt: Date | null;
  createdAt: Date;
};

const emailOtpSchema = new Schema<EmailOtpDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    codeHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    attempts: { type: Number, required: true, default: 0, min: 0 },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

emailOtpSchema.index({ userId: 1, createdAt: -1 });

export const EmailOtpModel: Model<EmailOtpDocument> =
  mongoose.models.EmailOtp ??
  mongoose.model<EmailOtpDocument>("EmailOtp", emailOtpSchema);
