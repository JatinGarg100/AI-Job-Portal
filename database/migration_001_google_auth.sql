-- =============================================================
-- Migration: Add Google OAuth support to users table
-- Run this ONCE against an existing ai_job_portal database.
-- Safe to run on a fresh database created from schema.sql only
-- if you modify schema.sql first (see comment below).
-- =============================================================

USE ai_job_portal;

-- 1. Allow password_hash to be NULL for Google-only accounts
ALTER TABLE users
  MODIFY COLUMN password_hash VARCHAR(255) NULL;

-- 2. Add google_id column for OAuth identity linking
ALTER TABLE users
  ADD COLUMN google_id VARCHAR(255) NULL AFTER password_hash,
  ADD UNIQUE KEY uq_users_google_id (google_id);
