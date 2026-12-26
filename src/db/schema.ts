import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const comments = pgTable("comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  // Imagen o GIF opcional guardado como data URL (data:image/...;base64,...)
  image: text("image"),
  userId: uuid("user_id"),
  toId: uuid("to_id"),
  anonId: text("anon_id"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  mediaExpiresAt: timestamp("media_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
});
