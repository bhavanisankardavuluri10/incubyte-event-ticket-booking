import { UserModel, type UserDocument, type UserRole } from "./user.model.js";

export type CreateUserInput = {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
};

export class UserRepository {
  async create(input: CreateUserInput): Promise<UserDocument> {
    return UserModel.create(input);
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return UserModel.findOne({ email }).select("+passwordHash");
  }

  async findById(id: string): Promise<UserDocument | null> {
    return UserModel.findById(id);
  }

  async markEmailVerified(userId: string, verifiedAt: Date): Promise<void> {
    await UserModel.updateOne(
      { _id: userId, emailVerifiedAt: null },
      { $set: { emailVerifiedAt: verifiedAt } },
    );
  }
}
