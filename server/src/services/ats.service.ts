import { Skill } from '../models/resume.model.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AtsScoreInput {
  resumeText: string;
  wordCount: number;
  detectedSkills: Skill[];
  candidate: {
    phone: string | null;
    location: string | null;
    years_of_experience: number | null;
    education_level: string | null;
  };
}

export interface AtsBreakdown {
  contactInformation: number;   // 0–10
  resumeStructure: number;      // 0–15
  skillsCoverage: number;       // 0–15
  experienceContent: number;    // 0–15
  achievements: number;         // 0–10
  education: number;            // 0–10
  keywordCompatibility: number; // 0–10
  readability: number;          // 0–10
  lengthBalance: number;        // 0–5
}

export interface AtsScoreResult {
  overallScore: number;   // 0–100
  breakdown: AtsBreakdown;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function cap(value: number, max: number): number {
  return Math.min(value, max);
}

/**
 * Splits extracted resume text into non-empty lines.
 */
function lines(text: string): string[] {
  return text.split(/\r?\n/).filter((l) => l.trim().length > 0);
}

// ---------------------------------------------------------------------------
// Component 1 — Contact Information (0–10)
//
// Rewards actually placing contact info in the document.
// Profile fields provide partial credit only when not found in text.
// ---------------------------------------------------------------------------

function scoreContactInformation(
  text: string,
  candidate: AtsScoreInput['candidate']
): number {
  const lower = text.toLowerCase();
  let pts = 0;

  // Email in text: +3
  if (/\b[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}\b/.test(lower)) pts += 3;

  // Phone in text: +3
  if (/(\+?\d[\d\s\-(). ]{7,}\d)/.test(text)) pts += 3;
  // If phone not in text but set in profile: +1 partial credit
  else if (candidate.phone?.trim()) pts += 1;

  // Location in profile: +2
  if (candidate.location?.trim()) pts += 2;

  // LinkedIn or GitHub URL in text: +2
  if (/linkedin\.com|github\.com/i.test(text)) pts += 2;

  return cap(pts, 10);
}

// ---------------------------------------------------------------------------
// Component 2 — Resume Structure / Sections (0–15)
//
// Detects actual section-heading-like lines rather than any occurrence of
// a keyword anywhere in the text. A line qualifies as a section heading when:
//   - it is short (≤ 6 words after trimming)
//   - it does not end with sentence-terminating punctuation (. ! ?)
//   - its content matches the section keyword pattern
//
// This avoids false positives from normal sentences such as
//   "I have 5 years of experience in ..." or "My education background includes ..."
// ---------------------------------------------------------------------------

/**
 * Returns true if any line in `text` looks like a section heading
 * matching `pattern`. A heading line must be short (≤6 words) and
 * must not end with a sentence-terminating character.
 */
function hasSectionHeading(text: string, pattern: RegExp): boolean {
  return text.split(/\r?\n/).some((raw) => {
    const line = raw.trim();
    if (line.length === 0) return false;
    // Reject lines that end with a sentence terminator — not a heading
    if (/[.!?]$/.test(line)) return false;
    // Reject lines with more than 6 words — too long to be a heading
    if (line.split(/\s+/).filter(Boolean).length > 6) return false;
    return pattern.test(line);
  });
}

function scoreResumeStructure(text: string): number {
  // Standard sections (+3 each, up to 4 → max 12 from standard)
  const standard: RegExp[] = [
    /\b(work\s+experience|experience|employment)\b/i,
    /\b(education|academic|academics)\b/i,
    /\b(skills|technical\s+skills|core\s+skills)\b/i,
    /\b(summary|objective|profile|about\s+me|professional\s+summary)\b/i,
  ];

  // Bonus sections (+2 each; total capped at 15)
  const bonus: RegExp[] = [
    /\b(projects?|personal\s+projects?|side\s+projects?)\b/i,
    /\b(certifications?|certificates?|courses?|training)\b/i,
    /\b(achievements?|awards?|honors?|accomplishments?)\b/i,
    /\b(languages?|interests?|hobbies|volunteer|volunteering)\b/i,
  ];

  let pts = 0;
  for (const re of standard) {
    if (hasSectionHeading(text, re)) pts += 3;
  }
  for (const re of bonus) {
    if (hasSectionHeading(text, re)) pts += 2;
  }

  return cap(pts, 15);
}

// ---------------------------------------------------------------------------
// Component 3 — Skills Coverage (0–15)
//
// Measures the breadth of detected skills on a diminishing-returns scale.
// Renamed from "Skills Quality" to "Skills Coverage" because the scoring
// is based on the count of detected skills, not their qualitative depth.
// Diminishing returns prevent a long skills list from dominating the score.
// ---------------------------------------------------------------------------

function scoreSkillsCoverage(detectedSkills: Skill[]): number {
  const count = detectedSkills.length;
  if (count === 0)  return 0;
  if (count <= 3)   return 5;
  if (count <= 6)   return 8;
  if (count <= 9)   return 11;
  if (count <= 12)  return 13;
  return 15; // 13+
}

// ---------------------------------------------------------------------------
// Component 4 — Experience / Project Content (0–15)
//
// Requires structural evidence: section heading, bullets, action verbs.
// ---------------------------------------------------------------------------

const ACTION_VERBS = [
  'developed', 'built', 'designed', 'led', 'implemented', 'managed',
  'created', 'improved', 'delivered', 'maintained', 'collaborated',
  'architected', 'deployed', 'optimized', 'automated', 'engineered',
  'launched', 'integrated', 'migrated', 'refactored', 'reduced',
  'increased', 'resolved', 'spearheaded', 'coordinated', 'mentored',
  'established', 'streamlined', 'transformed',
];

function scoreExperienceContent(text: string): number {
  let pts = 0;

  // Experience section present: +5
  if (/\b(work\s+experience|experience|employment)\b/i.test(text)) pts += 5;

  // Bullet-like lines (≥3): +3
  const bulletLines = text.split(/\r?\n/).filter((l) =>
    /^\s*[-•*–]\s/.test(l)
  );
  if (bulletLines.length >= 3) pts += 3;

  // Action verb diversity (≥4 distinct): +4
  const lower = text.toLowerCase();
  const foundVerbs = ACTION_VERBS.filter((v) =>
    new RegExp(`\\b${v}\\b`).test(lower)
  );
  if (foundVerbs.length >= 4) pts += 4;

  // Projects section: +3
  if (/\b(projects?|personal\s+projects?|side\s+projects?)\b/i.test(text)) pts += 3;

  return cap(pts, 15);
}

// ---------------------------------------------------------------------------
// Component 5 — Achievements / Measurable Results (0–10)
//
// Rewards specific, quantified evidence. Skill lists never trigger these.
// ---------------------------------------------------------------------------

function scoreAchievements(text: string): number {
  let pts = 0;

  // Percentage: +3
  if (/\d+\s*%/.test(text)) pts += 3;

  // Multiplier (e.g. "3x", "10x"): +2
  if (/\d+x\b/i.test(text)) pts += 2;

  // Currency + number: +2
  if (/[$£€₹]\s?\d+/.test(text)) pts += 2;

  // Metric-like numeric phrase: +3
  if (
    /\d+\s*(users?|customers?|projects?|team\s*members?|hours?|days?|weeks?|months?|years?|transactions?|requests?|ms|seconds?|clients?|employees?)/i
      .test(text)
  ) pts += 3;

  return cap(pts, 10);
}

// ---------------------------------------------------------------------------
// Component 6 — Education (0–10)
//
// Combines profile data and text signals.
// ---------------------------------------------------------------------------

function scoreEducation(
  text: string,
  educationLevel: string | null
): number {
  let pts = 0;

  // Profile has education level: +4
  if (educationLevel) pts += 4;

  // Education section in text: +3
  if (/\b(education|academic|academics)\b/i.test(text)) pts += 3;

  // Degree-related words in text: +3
  if (
    /\b(bachelor|master|phd|doctorate|b\.tech|m\.tech|b\.e\.|m\.e\.|b\.sc|m\.sc|mba|diploma|degree|undergraduate|postgraduate)\b/i
      .test(text)
  ) pts += 3;

  return cap(pts, 10);
}

// ---------------------------------------------------------------------------
// Component 7 — ATS / Text Compatibility (0–10)
//
// Evaluates general ATS-friendly text signals independent of any specific job.
// Three sub-signals:
//   A. Skill keywords distributed in experience/project context (+4)
//      Skills appearing on lines that also contain action/experience words
//      indicate the candidate used skills in context rather than listing them
//      in a single isolated block.
//   B. Reasonable content density (+3)
//      A meaningful proportion of lines should carry substantive content
//      (≥5 words). Resumes that are mostly headers/labels score lower.
//   C. No excessive keyword repetition / stuffing (+3)
//      Any single meaningful word (>3 chars) that appears more than 10 times
//      is a signal of keyword stuffing or poor writing quality.
// ---------------------------------------------------------------------------

function scoreKeywordCompatibility(
  text: string,
  detectedSkills: Skill[]
): number {
  let pts = 0;

  const allLines = lines(text);
  if (allLines.length === 0) return 0;

  // A. Skills distributed in experience/project context: +4
  if (detectedSkills.length > 0) {
    const expPattern =
      /\b(developed|built|used|worked|implemented|designed|led|created|managed|deployed|integrated|architected|delivered)\b/i;
    const skillNames = detectedSkills.map((s) => s.name.toLowerCase());
    const contextualLines = allLines.filter((l) => {
      const lower = l.toLowerCase();
      return expPattern.test(lower) && skillNames.some((name) => lower.includes(name));
    });
    if (contextualLines.length >= 1) pts += 4;
  }

  // B. Content density: ratio of lines with ≥5 words > 0.35: +3
  const contentLines = allLines.filter(
    (l) => l.trim().split(/\s+/).filter(Boolean).length >= 5
  );
  if (contentLines.length / allLines.length > 0.35) pts += 3;

  // C. No excessive keyword repetition: most frequent meaningful word ≤10 times: +3
  //    Uses a threshold of 10 (raised from 8) to avoid penalising legitimate
  //    technical resumes that naturally repeat their primary technology name.
  const wordFreq: Record<string, number> = {};
  const words = text
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 3); // ignore short stop-words
  for (const w of words) wordFreq[w] = (wordFreq[w] ?? 0) + 1;
  const maxFreq = Object.values(wordFreq).length > 0
    ? Math.max(...Object.values(wordFreq))
    : 0;
  if (maxFreq <= 10) pts += 3;

  return cap(pts, 10);
}

// ---------------------------------------------------------------------------
// Component 8 — Readability Signals (0–10)
//
// Text-extraction signals only.
// This component does NOT evaluate fonts, margins, colors, visual alignment,
// exact page layout, or PDF appearance — only what is detectable from the
// extracted plain text.
//
// Four sub-signals:
//   A. Average words per line in reasonable range (4–25): +3
//      Captures whether lines carry meaningful content without being paragraphs.
//   B. Structural variety (mix of short and long lines): +3
//      Real resumes have section headers (short lines) mixed with
//      bullet-point content (longer lines). A wall of uniform-length text
//      or a list of single-word lines both fail this check.
//   C. Not excessively ALL-CAPS (<30% of non-trivial lines are all-uppercase): +2
//      Excessive all-caps is a common sign of poor text extraction or
//      unparseable formatting.
//   D. Date/timeline signals present: +2
//      Month names or 4-digit years indicate the resume records employment
//      history with dates, a basic ATS expectation.
// ---------------------------------------------------------------------------

function scoreReadability(text: string): number {
  let pts = 0;

  const allLines = lines(text);
  if (allLines.length === 0) return 0;

  const wordCounts = allLines.map(
    (l) => l.trim().split(/\s+/).filter(Boolean).length
  );

  // A. Average words per line in range 4–25: +3
  const avgWordsPerLine =
    wordCounts.reduce((s, c) => s + c, 0) / wordCounts.length;
  if (avgWordsPerLine >= 4 && avgWordsPerLine <= 25) pts += 3;

  // B. Structural variety — both short lines (≤3 words, likely headings/labels)
  //    and longer lines (≥6 words, likely content) must be present: +3
  const hasShortLines  = wordCounts.some((c) => c <= 3);
  const hasLongerLines = wordCounts.some((c) => c >= 6);
  if (hasShortLines && hasLongerLines) pts += 3;

  // C. Not excessively ALL-CAPS: fewer than 30% of non-trivial lines: +2
  const nonTrivialLines = allLines.filter((l) => l.trim().length > 4);
  if (nonTrivialLines.length > 0) {
    const capsLines = nonTrivialLines.filter(
      (l) => l.trim() === l.trim().toUpperCase()
    );
    if (capsLines.length / nonTrivialLines.length < 0.30) pts += 2;
  } else {
    pts += 2; // no non-trivial lines → don't penalise
  }

  // D. Date/timeline signals present: +2
  if (
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b|(19|20)\d{2}/i
      .test(text)
  ) pts += 2;

  return cap(pts, 10);
}

// ---------------------------------------------------------------------------
// Component 9 — Length / Content Balance (0–5)
//
// Penalises both extremes — too short or too long.
// ---------------------------------------------------------------------------

function scoreLengthBalance(wordCount: number): number {
  if (wordCount < 150)  return 0;
  if (wordCount < 250)  return 1;
  if (wordCount < 400)  return 3;
  if (wordCount <= 800) return 5; // ideal range
  return 3;                        // too long — slight penalty
}

// ---------------------------------------------------------------------------
// calculateAtsScore — public API
// ---------------------------------------------------------------------------

/**
 * Returns a deterministic ATS Readiness Score (0–100) with a full breakdown.
 *
 * Pure function — no I/O, no database calls, no async.
 * Resistant to score inflation: skills component capped at 15;
 * each component requires meaningful quality signals, not mere presence.
 */
export function calculateAtsScore(input: AtsScoreInput): AtsScoreResult {
  const { resumeText, wordCount, detectedSkills, candidate } = input;

  const breakdown: AtsBreakdown = {
    contactInformation:   scoreContactInformation(resumeText, candidate),
    resumeStructure:      scoreResumeStructure(resumeText),
    skillsCoverage:       scoreSkillsCoverage(detectedSkills),
    experienceContent:    scoreExperienceContent(resumeText),
    achievements:         scoreAchievements(resumeText),
    education:            scoreEducation(resumeText, candidate.education_level),
    keywordCompatibility: scoreKeywordCompatibility(resumeText, detectedSkills),
    readability:          scoreReadability(resumeText),
    lengthBalance:        scoreLengthBalance(wordCount),
  };

  const overallScore =
    breakdown.contactInformation +
    breakdown.resumeStructure +
    breakdown.skillsCoverage +
    breakdown.experienceContent +
    breakdown.achievements +
    breakdown.education +
    breakdown.keywordCompatibility +
    breakdown.readability +
    breakdown.lengthBalance;

  return { overallScore, breakdown };
}
