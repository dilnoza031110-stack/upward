import { boolean, date, integer, pgTable, serial, text, timestamp, unique } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull(),
  dueAt: timestamp('due_at', { withTimezone: true }),
  scheduledDate: date('scheduled_date'),
  estimatedMinutes: integer('estimated_minutes').notNull(),
  completed: boolean('completed').notNull().default(false),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const focusSessions = pgTable('focus_sessions', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  goalMinutes: integer('goal_minutes').notNull(),
  taskId: integer('task_id').references(() => tasks.id, { onDelete: 'set null' }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
  durationSeconds: integer('duration_seconds').notNull(),
  rewardCoins: integer('reward_coins').notNull().default(0),
  rewardGp: integer('reward_gp').notNull().default(0),
  sessionKey: text('session_key').notNull().unique(),
})

export const activeFocus = pgTable('active_focus', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => user.id, { onDelete: 'cascade' }),
  taskId: integer('task_id').references(() => tasks.id, { onDelete: 'set null' }),
  goalMinutes: integer('goal_minutes').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  pausedAt: timestamp('paused_at', { withTimezone: true }),
  pausedSeconds: integer('paused_seconds').notNull().default(0),
})

export const wallets = pgTable('wallets', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  coins: integer('coins').notNull().default(0),
  weeklyGp: integer('weekly_gp').notNull().default(0),
  weeklyGpPenalty: integer('weekly_gp_penalty').notNull().default(0),
  lifetimeGp: integer('lifetime_gp').notNull().default(0),
  weekStart: date('week_start').notNull(),
  showOnLeaderboard: boolean('show_on_leaderboard').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const profilePreferences = pgTable('profile_preferences', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  username: text('username'),
  theme: text('theme').notNull().default('light'),
  avatarKey: text('avatar_key').notNull().default('sprout'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const avatarUnlocks = pgTable('avatar_unlocks', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  avatarKey: text('avatar_key').notNull(),
}, (table) => [unique('avatar_unlocks_user_avatar').on(table.userId, table.avatarKey)])

export const liveSessions = pgTable('live_sessions', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  rewardGp: integer('reward_gp').notNull().default(0),
  rewardCoins: integer('reward_coins').notNull().default(0),
  cancelled: boolean('cancelled').notNull().default(false),
  createdBy: text('created_by').notNull().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const liveAttendance = pgTable('live_attendance', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').notNull().references(() => liveSessions.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('joined'),
  joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  leftAt: timestamp('left_at', { withTimezone: true }),
  rewardApplied: boolean('reward_applied').notNull().default(false),
  penaltyApplied: boolean('penalty_applied').notNull().default(false),
}, (table) => [unique('live_attendance_session_user').on(table.sessionId, table.userId)])
