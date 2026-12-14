import type { AuthenticateSessionInput, AuthenticateSessionOutput } from '@/app/accounts/authenticate-session.dto.js';
import { hashToken } from '@/app/accounts/session.js';
import type { SessionRepository } from '@/app/accounts/session.repository.js';

export class AuthenticateSessionUseCase {
  constructor(private readonly sessions: SessionRepository) {}

  async execute({ token }: AuthenticateSessionInput): Promise<AuthenticateSessionOutput> {
    return { user: await this.sessions.findUser(hashToken(token)) };
  }
}
