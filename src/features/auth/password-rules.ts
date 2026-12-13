import { z } from 'zod'

/** The platform's password rule (Password::defaults in AuthServiceProvider). */
export const PASSWORD_MIN = 8

/** A new password typed twice. */
export const newPasswordSchema = z
  .object({
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`),
    password_confirmation: z.string().min(1, 'Type the password again'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'The two passwords are not the same',
  })
