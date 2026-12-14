import { z } from 'zod';
import { accountName, email, newPassword } from '@/app/accounts/account.js';

export const signUpForm = z.object({ name: accountName, email, password: newPassword });
