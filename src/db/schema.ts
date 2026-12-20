import {
  bigint,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  uid: text('uid').unique(), // Firebase Auth UID when authenticated via Google
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  provider: text('provider').notNull().default('email-otp'), // 'email-otp' | 'google'
  emailVerified: boolean('email_verified').notNull().default(true),
  role: text('role').notNull().default('user'), // 'admin' | 'user'
  isAdmin: boolean('is_admin').notNull().default(false),
  apiKey: text('api_key').notNull(),
  channelJoined: boolean('channel_joined').notNull().default(false),
  totalRequests: integer('total_requests').notNull().default(0),
  passwordHash: text('password_hash'),
  lastSeenAt: bigint('last_seen_at', { mode: 'number' }).notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: text('id').primaryKey(),
  threadEmail: text('thread_email').notNull(),
  senderRole: text('sender_role').notNull(), // 'admin' | 'user'
  senderEmail: text('sender_email').notNull(),
  senderName: text('sender_name').notNull(),
  text: text('text').notNull(),
  readByAdmin: boolean('read_by_admin').notNull().default(false),
  readByUser: boolean('read_by_user').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  recipient: text('recipient').notNull(), // lowercase email or 'admin'
  title: text('title').notNull(),
  body: text('body').notNull(),
  type: text('type').notNull().default('system'),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
