-- =============================================================
-- AI Job Portal — Seed Data
-- Run this after schema.sql.
-- Development data only — DO NOT use in production.
--
-- All seeded users share the password: Password1!
-- Hash below is bcrypt(cost=10) of "Password1!"
-- =============================================================

USE ai_job_portal;

-- -------------------------------------------------------------
-- Skills catalogue (~35 skills, normalised lowercase)
-- Used by detectSkillsFromResume() for deterministic matching.
-- -------------------------------------------------------------
INSERT INTO skills (name) VALUES
  ('javascript'),
  ('typescript'),
  ('python'),
  ('java'),
  ('c++'),
  ('c#'),
  ('html'),
  ('css'),
  ('react'),
  ('node.js'),
  ('express'),
  ('mysql'),
  ('sql'),
  ('mongodb'),
  ('git'),
  ('github'),
  ('docker'),
  ('rest api'),
  ('graphql'),
  ('linux'),
  ('bash'),
  ('php'),
  ('ruby'),
  ('swift'),
  ('kotlin'),
  ('machine learning'),
  ('data structures'),
  ('algorithms'),
  ('problem solving'),
  ('communication'),
  ('leadership'),
  ('agile'),
  ('scrum'),
  ('figma'),
  ('postman')
ON DUPLICATE KEY UPDATE name = name;

-- -------------------------------------------------------------
-- Users (2 candidates + 1 recruiter)
-- Password for all accounts: Password1!
-- Hash: bcrypt cost 10
-- -------------------------------------------------------------
INSERT INTO users (email, password_hash, role) VALUES
  ('alice@example.dev',   '$2b$10$KIFPBbF4e7mHM3lH2R3dreZbpubMIzL7fJdpMG1m3M.4SXG7Cy9YO', 'candidate'),
  ('bob@example.dev',     '$2b$10$KIFPBbF4e7mHM3lH2R3dreZbpubMIzL7fJdpMG1m3M.4SXG7Cy9YO', 'candidate'),
  ('recruiter@techcorp.dev', '$2b$10$KIFPBbF4e7mHM3lH2R3dreZbpubMIzL7fJdpMG1m3M.4SXG7Cy9YO', 'recruiter');

-- -------------------------------------------------------------
-- Candidate profiles
-- -------------------------------------------------------------
INSERT INTO candidate_profiles (user_id, full_name, phone, location, years_of_experience, education_level)
SELECT id, 'Alice Sharma',   '9876543210', 'Bangalore',  2, 'bachelors'
FROM users WHERE email = 'alice@example.dev';

INSERT INTO candidate_profiles (user_id, full_name, phone, location, years_of_experience, education_level)
SELECT id, 'Bob Mehta', '9123456780', 'Mumbai', 0, 'bachelors'
FROM users WHERE email = 'bob@example.dev';

-- -------------------------------------------------------------
-- Company profile (recruiter)
-- -------------------------------------------------------------
INSERT INTO company_profiles (user_id, company_name, description, website, location)
SELECT id,
  'TechCorp Solutions',
  'A fictional software company used for development seeding.',
  'https://techcorp.example.dev',
  'Hyderabad'
FROM users WHERE email = 'recruiter@techcorp.dev';

-- -------------------------------------------------------------
-- Jobs (3 open listings)
-- -------------------------------------------------------------
INSERT INTO jobs (
  company_id, recruiter_id, title, description,
  location, job_type, salary_range, experience_required, education_required, status
)
SELECT
  cp.id,
  u.id,
  'Full-Stack Web Developer',
  'Build and maintain web applications using React, Node.js and MySQL. You will work on all layers of the stack and collaborate closely with the product team.',
  'Hyderabad',
  'full-time',
  '6,00,000 – 10,00,000 INR',
  1,
  'bachelors',
  'open'
FROM users u
JOIN company_profiles cp ON cp.user_id = u.id
WHERE u.email = 'recruiter@techcorp.dev';

INSERT INTO jobs (
  company_id, recruiter_id, title, description,
  location, job_type, salary_range, experience_required, education_required, status
)
SELECT
  cp.id,
  u.id,
  'Backend Engineer (Node.js)',
  'Design and implement RESTful APIs using Node.js and Express. Experience with MySQL and understanding of authentication flows required.',
  'remote',
  'remote',
  '7,00,000 – 12,00,000 INR',
  2,
  'bachelors',
  'open'
FROM users u
JOIN company_profiles cp ON cp.user_id = u.id
WHERE u.email = 'recruiter@techcorp.dev';

INSERT INTO jobs (
  company_id, recruiter_id, title, description,
  location, job_type, salary_range, experience_required, education_required, status
)
SELECT
  cp.id,
  u.id,
  'Frontend Developer Intern',
  'Six-month internship building responsive UI components using React and TypeScript. Good understanding of HTML and CSS required.',
  'Pune',
  'internship',
  '15,000 – 25,000 INR/month',
  0,
  'any',
  'open'
FROM users u
JOIN company_profiles cp ON cp.user_id = u.id
WHERE u.email = 'recruiter@techcorp.dev';

-- -------------------------------------------------------------
-- job_skills — link jobs to the skills catalogue
-- Job 1: Full-Stack Web Developer
-- -------------------------------------------------------------
INSERT INTO job_skills (job_id, skill_id)
SELECT j.id, s.id
FROM jobs j, skills s
WHERE j.title = 'Full-Stack Web Developer'
  AND s.name IN ('javascript','typescript','react','node.js','express','mysql','git','rest api');

-- Job 2: Backend Engineer (Node.js)
INSERT INTO job_skills (job_id, skill_id)
SELECT j.id, s.id
FROM jobs j, skills s
WHERE j.title = 'Backend Engineer (Node.js)'
  AND s.name IN ('node.js','express','javascript','typescript','mysql','rest api','git');

-- Job 3: Frontend Developer Intern
INSERT INTO job_skills (job_id, skill_id)
SELECT j.id, s.id
FROM jobs j, skills s
WHERE j.title = 'Frontend Developer Intern'
  AND s.name IN ('html','css','javascript','react','typescript','git');
