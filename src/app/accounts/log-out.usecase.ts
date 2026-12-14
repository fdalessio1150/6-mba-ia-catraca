import type { LogOutInput } from '@/app/accounts/log-out.dto.js';
import { hashToken } from '@/app/accounts/session.js';
import type { SessionRepository } from '@/app/accounts/session.repository.js';

export class LogOutUseCase {
  constructor(private readonly sessions: SessionRepository) {}

  async execute({ token }: LogOutInput): Promise<void> {
    await this.sessions.delete(hashToken(token));
  }
}
