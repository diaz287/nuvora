import { z } from "zod";

export const customerFormSchema = z.object({
  customerType: z.enum(["INDIVIDUAL", "BUSINESS"]),
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(150, "Name must be at most 150 characters"),
  companyName: z.string().trim().max(150).optional(),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(255)
    .or(z.literal(""))
    .optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(1000).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().min(1, "Country is required").max(100),
  source: z
    .enum([
      "WEBSITE",
      "SOCIAL_MEDIA",
      "MARKETPLACE",
      "REFERRAL",
      "WALK_IN",
      "OTHER",
      "",
    ])
    .optional(),
  sourceDetail: z.string().trim().max(100).optional(),
  status: z.enum(["LEAD", "PROSPECT", "CUSTOMER", "INACTIVE"]),
  tagIds: z.array(z.string().uuid()).optional(),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;

export const noteFormSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Note cannot be empty")
    .max(5000, "Note must be at most 5000 characters"),
});

export type NoteFormValues = z.infer<typeof noteFormSchema>;

export const createTagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tag name is required")
    .max(50, "Tag name must be at most 50 characters"),
  color: z.string().trim().max(20).optional(),
});

export type CreateTagFormValues = z.infer<typeof createTagSchema>;
