export type VerificationEmail = {
  to: string;
  code: string;
};

export interface EmailService {
  sendVerificationEmail(email: VerificationEmail): Promise<void>;
}

export class InMemoryEmailAdapter implements EmailService {
  private readonly verificationMessages: VerificationEmail[] = [];

  async sendVerificationEmail(message: VerificationEmail): Promise<void> {
    this.verificationMessages.push({ ...message });
  }

  takeLastVerificationMessage(email: string): VerificationEmail | undefined {
    for (
      let index = this.verificationMessages.length - 1;
      index >= 0;
      index -= 1
    ) {
      const message = this.verificationMessages[index];
      if (message?.to === email) {
        return message;
      }
    }
    return undefined;
  }
}

export class DevelopmentEmailAdapter implements EmailService {
  private readonly verificationMessages: VerificationEmail[] = [];

  async sendVerificationEmail(message: VerificationEmail): Promise<void> {
    this.verificationMessages.push({ ...message });
  }

  takeLastVerificationMessage(email: string): VerificationEmail | undefined {
    for (
      let index = this.verificationMessages.length - 1;
      index >= 0;
      index -= 1
    ) {
      const message = this.verificationMessages[index];
      if (message?.to === email) {
        return message;
      }
    }
    return undefined;
  }
}
