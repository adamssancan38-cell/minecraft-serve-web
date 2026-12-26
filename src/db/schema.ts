import { pgTable, uuid, text, timestamp, jsonb, date, integer } from "drizzle-orm/pg-core";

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
  birth: date("birth"),
  color: text("color"),
  links: jsonb("links"),
  photo: text("photo"),
  friends: uuid("friends").array().notNull().default([]),
});

export const invites = pgTable("invites", {
  email: text("email").primaryKey(),
  name: text("name").notNull(),
  photo: text("photo"),
  token: text("token").notNull(),
  day: date("day"),
  birth: date("birth"),
  resends: integer("resends").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
