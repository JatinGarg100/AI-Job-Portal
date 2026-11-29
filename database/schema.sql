-- =============================================================
-- AI Job Portal — Database Schema
-- Run this file once to create all tables.
-- All candidate_id FKs reference candidate_profiles.id (not users.id).
-- =============================================================

CREATE DATABASE IF NOT EXISTS ai_job_portal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ai_job_portal;

-- -------------------------------------------------------------
-- 1. users
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INT           NOT NULL AUTO_INCREMENT,
  email         VARCHAR(255)  NOT NULL,
  password_hash VARCHAR(255)  NULL,
  google_id     VARCHAR(255)  NULL,
  role          ENUM('candidate','recruiter') NOT NULL,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_google_id (google_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 2. candidate_profiles
-- One row per candidate user (enforced by UNIQUE on user_id).
-- Skills are populated from resume text — NOT entered manually.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS candidate_profiles (
  id                   INT          NOT NULL AUTO_INCREMENT,
  user_id              INT          NOT NULL,
  full_name            VARCHAR(255) NOT NULL DEFAULT '',
  phone                VARCHAR(20)  NULL,
  location             VARCHAR(255) NULL,
  years_of_experience  INT          NULL,
  education_level      ENUM('high_school','bachelors','masters','phd','other') NULL,
  updated_at           TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_candidate_profiles_user_id (user_id),
  CONSTRAINT fk_cp_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 3. skills
-- Normalised lowercase skill catalogue.
-- Seeded via seed.sql — used by detectSkillsFromResume().
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skills (
  id   INT          NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skills_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 4. candidate_skills
-- Many-to-many: candidate_profiles ↔ skills.
-- Populated deterministically from resume text.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS candidate_skills (
  candidate_id INT NOT NULL,
  skill_id     INT NOT NULL,
  PRIMARY KEY (candidate_id, skill_id),
  CONSTRAINT fk_cs_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cs_skill FOREIGN KEY (skill_id) REFERENCES skills (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 5. company_profiles
-- One row per recruiter user (enforced by UNIQUE on user_id).
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS company_profiles (
  id           INT          NOT NULL AUTO_INCREMENT,
  user_id      INT          NOT NULL,
  company_name VARCHAR(255) NOT NULL DEFAULT '',
  description  TEXT         NULL,
  website      VARCHAR(255) NULL,
  location     VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_company_profiles_user_id (user_id),
  CONSTRAINT fk_comp_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 6. jobs
-- company_id  = hiring company (for display)
-- recruiter_id = owning user    (for access control)
-- Required skills are in job_skills (normalised).
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS jobs (
  id                  INT          NOT NULL AUTO_INCREMENT,
  company_id          INT          NOT NULL,
  recruiter_id        INT          NOT NULL,
  title               VARCHAR(255) NOT NULL,
  description         TEXT         NULL,
  location            VARCHAR(255) NULL,
  job_type            ENUM('full-time','part-time','internship','remote') NOT NULL,
  salary_range        VARCHAR(100) NULL,
  experience_required INT          NULL,
  education_required  ENUM('high_school','bachelors','masters','phd','other','any') NOT NULL DEFAULT 'any',
  status              ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_jobs_status (status),
  KEY idx_jobs_recruiter (recruiter_id),
  CONSTRAINT fk_jobs_company   FOREIGN KEY (company_id)   REFERENCES company_profiles (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_jobs_recruiter FOREIGN KEY (recruiter_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 7. job_skills
-- Many-to-many: jobs ↔ skills.
-- Populated when recruiter creates/edits a job listing.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS job_skills (
  job_id   INT NOT NULL,
  skill_id INT NOT NULL,
  PRIMARY KEY (job_id, skill_id),
  CONSTRAINT fk_js_job   FOREIGN KEY (job_id)   REFERENCES jobs   (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_js_skill FOREIGN KEY (skill_id) REFERENCES skills (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 8. resumes
-- One active resume per candidate at a time (is_active = 1).
-- Active-version swap uses a transaction (see resume.controller).
-- score is the deterministic ATS-style heuristic (0-100).
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resumes (
  id               INT          NOT NULL AUTO_INCREMENT,
  candidate_id     INT          NOT NULL,
  file_path        VARCHAR(500) NOT NULL,
  file_name        VARCHAR(255) NOT NULL,
  resume_text      LONGTEXT     NULL,
  score            INT          NULL,
  score_breakdown  JSON         NULL,
  is_active        TINYINT(1)   NOT NULL DEFAULT 1,
  uploaded_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_resumes_candidate (candidate_id),
  KEY idx_resumes_active    (candidate_id, is_active),
  CONSTRAINT fk_resumes_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 9. resume_analysis
-- Grok qualitative output only — no score here.
-- Row is created only when Grok succeeds; resumes row always exists.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resume_analysis (
  id          INT       NOT NULL AUTO_INCREMENT,
  resume_id   INT       NOT NULL,
  strengths   JSON      NULL,
  weaknesses  JSON      NULL,
  suggestions JSON      NULL,
  summary     TEXT      NULL,
  analysed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ra_resume (resume_id),
  CONSTRAINT fk_ra_resume FOREIGN KEY (resume_id) REFERENCES resumes (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 10. applications
-- candidate_id → candidate_profiles.id (NOT users.id)
-- match_score is deterministic; computed at apply-time.
-- UNIQUE(candidate_id, job_id) prevents duplicate applications.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS applications (
  id           INT       NOT NULL AUTO_INCREMENT,
  candidate_id INT       NOT NULL,
  job_id       INT       NOT NULL,
  resume_id    INT       NOT NULL,
  status       ENUM('applied','under_review','shortlisted','interview','selected','rejected','withdrawn')
               NOT NULL DEFAULT 'applied',
  match_score  INT       NULL,
  cover_note   TEXT      NULL,
  applied_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_applications_candidate_job (candidate_id, job_id),
  KEY idx_applications_job (job_id),
  CONSTRAINT fk_app_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_app_job       FOREIGN KEY (job_id)       REFERENCES jobs (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_app_resume    FOREIGN KEY (resume_id)    REFERENCES resumes (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 11. saved_jobs
-- candidate_id → candidate_profiles.id (NOT users.id)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS saved_jobs (
  candidate_id INT       NOT NULL,
  job_id       INT       NOT NULL,
  saved_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (candidate_id, job_id),
  CONSTRAINT fk_sj_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_sj_job       FOREIGN KEY (job_id)       REFERENCES jobs (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 12. application_status_history
-- Records each status transition for full timeline auditing.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS application_status_history (
  id INT NOT NULL AUTO_INCREMENT,
  application_id INT NOT NULL,
  previous_status ENUM('applied','under_review','shortlisted','interview','selected','rejected','withdrawn') NULL,
  new_status ENUM('applied','under_review','shortlisted','interview','selected','rejected','withdrawn') NOT NULL,
  changed_by INT NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note TEXT NULL,
  PRIMARY KEY (id),
  KEY idx_ash_application (application_id),
  KEY idx_ash_changed_at (changed_at),
  CONSTRAINT fk_ash_application FOREIGN KEY (application_id) REFERENCES applications (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ash_changed_by FOREIGN KEY (changed_by) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 13. notifications
-- In-app notifications for candidates and recruiters.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(50) NOT NULL DEFAULT 'application_status_changed',
  related_application_id INT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user_read (user_id, is_read),
  KEY idx_notif_user_created (user_id, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_notif_application FOREIGN KEY (related_application_id) REFERENCES applications (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
