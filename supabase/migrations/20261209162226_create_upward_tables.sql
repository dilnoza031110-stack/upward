/*
# Create Upward app tables (better-auth + productivity data)

1. New Tables (all in public schema)
- `user` — app accounts (managed by better-auth): id (text), name, email (unique), email_verified, image, created_at, updated_at
- `session` — better-auth sessions: token (unique), expires_at, user_id (references user, cascade delete)
- `account` — better-auth credentials (email/password): provider_id, account_id, password hash, user_id reference
- `verification` — better-auth verification tokens
- `tasks` — user tasks: title, category, priority, due_at, scheduled_date, estimated_minutes, completed, completed_at
- `focus_sessions` — completed focus timer sessions: goal_minutes, duration_seconds, reward_coins, reward_gp, session_key (unique)
- `active_focus` — one in-progress focus session per user (user_id unique): goal_minutes, started_at, paused_at, paused_seconds
- `wallets` — one per user: coins, weekly_gp, weekly_gp_penalty, lifetime_gp, week_start, show_on_leaderboard
- `profile_preferences` — one per user: username, theme (light/dark), avatar_key
- `avatar_unlocks` — avatars a user owns; unique on (user_id, avatar_key)
- `live_sessions` — community activities: title, description, starts_at, duration_minutes, rewards, cancelled, created_by
- `live_attendance` — attendance per (session, user): status (joined/completed/left-early), joined_at, last_seen_at, left_at

2. Security
- These tables are accessed exclusively by the Next.js server via a direct Postgres connection using the service credentials; all sessions and authorization are handled server-side by better-auth.
- Row Level Security is enabled as defense-in-depth; no anon/authenticated policies are added because the app does not use the Supabase Data API, and the server role is the privileged owner role.

3. Notes
- All statements are idempotent (IF NOT EXISTS / IF NOT EXISTS indexes).
- No destructive operations; safe to re-run.
*/

CREATE TABLE IF NOT EXISTS "user" (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "email_verified" boolean NOT NULL DEFAULT false,
  "image" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "session" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "token" text NOT NULL UNIQUE,
  "expires_at" timestamptz NOT NULL,
  "ip_address" text,
  "user_agent" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "account" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "account_id" text NOT NULL,
  "provider_id" text NOT NULL,
  "access_token" text,
  "refresh_token" text,
  "id_token" text,
  "access_token_expires_at" timestamptz,
  "refresh_token_expires_at" timestamptz,
  "scope" text,
  "password" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "verification" (
  "id" text PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "tasks" (
  "id" serial PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "category" text NOT NULL,
  "priority" text NOT NULL,
  "due_at" timestamptz,
  "scheduled_date" date,
  "estimated_minutes" integer NOT NULL,
  "completed" boolean NOT NULL DEFAULT false,
  "completed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "focus_sessions" (
  "id" serial PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "goal_minutes" integer NOT NULL,
  "task_id" integer REFERENCES "tasks"("id") ON DELETE SET NULL,
  "started_at" timestamptz NOT NULL,
  "ended_at" timestamptz NOT NULL,
  "duration_seconds" integer NOT NULL,
  "reward_coins" integer NOT NULL DEFAULT 0,
  "reward_gp" integer NOT NULL DEFAULT 0,
  "session_key" text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "active_focus" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL UNIQUE REFERENCES "user"("id") ON DELETE CASCADE,
  "task_id" integer REFERENCES "tasks"("id") ON DELETE SET NULL,
  "goal_minutes" integer NOT NULL,
  "started_at" timestamptz NOT NULL,
  "paused_at" timestamptz,
  "paused_seconds" integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "wallets" (
  "user_id" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "coins" integer NOT NULL DEFAULT 0,
  "weekly_gp" integer NOT NULL DEFAULT 0,
  "weekly_gp_penalty" integer NOT NULL DEFAULT 0,
  "lifetime_gp" integer NOT NULL DEFAULT 0,
  "week_start" date NOT NULL,
  "show_on_leaderboard" boolean NOT NULL DEFAULT true,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "profile_preferences" (
  "user_id" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "username" text,
  "theme" text NOT NULL DEFAULT 'light',
  "avatar_key" text NOT NULL DEFAULT 'sprout',
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "avatar_unlocks" (
  "id" serial PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "avatar_key" text NOT NULL,
  CONSTRAINT "avatar_unlocks_user_avatar" UNIQUE ("user_id", "avatar_key")
);

CREATE TABLE IF NOT EXISTS "live_sessions" (
  "id" serial PRIMARY KEY,
  "title" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "starts_at" timestamptz NOT NULL,
  "duration_minutes" integer NOT NULL,
  "reward_gp" integer NOT NULL DEFAULT 0,
  "reward_coins" integer NOT NULL DEFAULT 0,
  "cancelled" boolean NOT NULL DEFAULT false,
  "created_by" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "live_attendance" (
  "id" serial PRIMARY KEY,
  "session_id" integer NOT NULL REFERENCES "live_sessions"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "status" text NOT NULL DEFAULT 'joined',
  "joined_at" timestamptz NOT NULL DEFAULT now(),
  "last_seen_at" timestamptz NOT NULL DEFAULT now(),
  "left_at" timestamptz,
  "reward_applied" boolean NOT NULL DEFAULT false,
  "penalty_applied" boolean NOT NULL DEFAULT false,
  CONSTRAINT "live_attendance_session_user" UNIQUE ("session_id", "user_id")
);

ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "focus_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "active_focus" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "wallets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "profile_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "avatar_unlocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_attendance" ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS "tasks_user_completed_idx" ON "tasks" ("user_id", "completed", "scheduled_date");
CREATE INDEX IF NOT EXISTS "focus_sessions_user_started_idx" ON "focus_sessions" ("user_id", "started_at");
CREATE INDEX IF NOT EXISTS "live_sessions_starts_at_idx" ON "live_sessions" ("starts_at");
CREATE INDEX IF NOT EXISTS "live_attendance_user_idx" ON "live_attendance" ("user_id", "status");
