-- =============================================================
-- Migration 002: Application Status History & Notifications
-- =============================================================

USE ai_job_portal;

-- 1. Create application_status_history table
CREATE TABLE IF NOT EXISTS application_status_history (
  id INT NOT NULL AUTO_INCREMENT,
  application_id INT NOT NULL,
  previous_status ENUM('applied','under_review','shortlisted','interview','selected','rejected') NULL,
  new_status ENUM('applied','under_review','shortlisted','interview','selected','rejected') NOT NULL,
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

-- 2. Create notifications table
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

-- 3. Backfill initial history records for existing applications if any exist without history
INSERT INTO application_status_history (application_id, previous_status, new_status, changed_by, changed_at, note)
SELECT
  a.id,
  NULL,
  'applied',
  cp.user_id,
  a.applied_at,
  'Application submitted by candidate'
FROM applications a
JOIN candidate_profiles cp ON a.candidate_id = cp.id
WHERE NOT EXISTS (
  SELECT 1 FROM application_status_history h WHERE h.application_id = a.id
);
