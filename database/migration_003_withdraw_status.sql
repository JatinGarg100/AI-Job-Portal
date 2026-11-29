-- =============================================================
-- Migration 003: Add 'withdrawn' status to applications & history
-- =============================================================

USE ai_job_portal;

-- 1. Modify applications.status ENUM
ALTER TABLE applications
  MODIFY COLUMN status ENUM('applied','under_review','shortlisted','interview','selected','rejected','withdrawn')
  NOT NULL DEFAULT 'applied';

-- 2. Modify application_status_history.previous_status and new_status ENUMs
ALTER TABLE application_status_history
  MODIFY COLUMN previous_status ENUM('applied','under_review','shortlisted','interview','selected','rejected','withdrawn') NULL,
  MODIFY COLUMN new_status ENUM('applied','under_review','shortlisted','interview','selected','rejected','withdrawn') NOT NULL;
