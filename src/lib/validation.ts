import { z } from "zod";

// User-facing messages live here so the API and the forms say the same thing.

export const signupSchema = z.object({
  email: z
    .string({ error: "Enter your email" })
    .trim()
    .toLowerCase()
    .min(1, "Enter your email")
    .max(254, "That email is too long")
    .pipe(z.email("Enter a valid email address")),
  password: z
    .string({ error: "Enter a password" })
    .min(1, "Enter a password")
    .min(8, "Use at least 8 characters")
    .max(128, "Use at most 128 characters"),
});

export const loginSchema = z.object({
  email: z.string({ error: "Enter your email" }).trim().toLowerCase().min(1, "Enter your email"),
  password: z.string({ error: "Enter your password" }).min(1, "Enter your password"),
});

/** For the lists work: creating and renaming a list. */
export const listNameSchema = z.object({
  name: z
    .string({ error: "Enter a list name" })
    .trim()
    .min(1, "Enter a list name")
    .max(100, "Keep list names to 100 characters"),
});

/** For the items work: adding and editing an item. */
export const itemTextSchema = z.object({
  text: z
    .string({ error: "Enter some text" })
    .trim()
    .min(1, "Enter some text")
    .max(500, "Keep items to 500 characters"),
});

export const itemUpdateSchema = itemTextSchema
  .partial()
  .extend({ done: z.boolean({ error: "Done must be true or false" }).optional() })
  .refine(({ text, done }) => text !== undefined || done !== undefined, {
    message: "Provide item text or completion status",
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Check ids from the URL before they reach the database, so junk ids give a 404 rather than a 500. */
export const isUuid = (value: string) => UUID.test(value);
