import { z } from "zod";

const origin = z.url().refine((value) => {
  const url = new URL(value);
  return value === url.origin && ["http:", "https:"].includes(url.protocol);
});

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  CORS_ORIGINS: z
    .string()
    .transform((value) => value.split(",").map((item) => item.trim()))
    .pipe(z.array(origin).min(1)),
  JWT_SECRET: z.string().regex(/^[a-f0-9]{64}$/i),
  STORAGE_ENCRYPTION_KEY: z.string().regex(/^[a-f0-9]{64}$/i),
  INSTALLATION_TOKEN: z.string().min(32).max(256),
  LOCAL_STORAGE_ROOTS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  UPLOAD_INACTIVITY_HOURS: z.coerce.number().int().min(1).max(2160).default(72),
  UPLOAD_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(8).default(2),
  UPLOAD_DISPATCH_SECONDS: z.coerce.number().int().min(1).max(300).default(5),
  UPLOAD_LOCK_TIMEOUT_SECONDS: z.coerce.number().int().min(7200).max(14400).default(7200),
  UPLOAD_B2_FULL_VERIFICATION: z.stringbool().default(false),
  UPLOAD_QUEUE_SCHEMA: z.string().regex(/^[a-z][a-z0-9_]{0,62}$/)
    .refine((value) => !["public", "information_schema"].includes(value) && !value.startsWith("pg_"))
    .default("upload_jobs"),
  TMDB_ACCESS_TOKEN: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-zA-Z0-9_-]*$/)
    .default(""),
  CLOUDINARY_API_KEY: z.string().trim().max(100).regex(/^\d*$/).default(""),
  CLOUDINARY_API_SECRET: z.string().trim().max(256).default(""),
  CLOUDINARY_FOLDER_MODE: z.enum(["dynamic", "fixed"]).default("dynamic"),
});

export function readEnvironment() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map(({ path }) => path.join("./"));
    throw new Error(`Invalid environment: ${fields.join(", ")}`);
  }
  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.CORS_ORIGINS.some((url) => !url.startsWith("https://"))
  ) {
    throw new Error("CORS_ORIGINS must use HTTPS in production");
  }
  const cloudinary = [
    parsed.data.CLOUDINARY_CLOUD_NAME,
    parsed.data.CLOUDINARY_API_KEY,
    parsed.data.CLOUDINARY_API_SECRET,
  ];
  if (cloudinary.some(Boolean) && !cloudinary.every(Boolean)) {
    throw new Error(
      "Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET together",
    );
  }
  return parsed.data;
}

export const ENVIRONMENT = Symbol("ENVIRONMENT");
export type Environment = ReturnType<typeof readEnvironment>;
