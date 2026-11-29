import fs from 'fs/promises';
import { PDFParse } from 'pdf-parse';
import { Skill } from '../models/resume.model.js';

// ---------------------------------------------------------------------------
// parseResumePDF
// ---------------------------------------------------------------------------

/**
 * Reads a PDF file from disk and returns its plain text content.
 * Throws a descriptive Error on failure (controller catches it → 422).
 */
export async function parseResumePDF(filePath: string): Promise<string> {
  let buffer: Buffer;
  try {
    buffer = await fs.readFile(filePath);
  } catch (err) {
    throw new Error(`Failed to read resume file at "${filePath}": ${(err as Error).message}`);
  }

  try {
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text;
  } catch (err) {
    throw new Error(`Failed to parse PDF at "${filePath}": ${(err as Error).message}`);
  }
}

// ---------------------------------------------------------------------------
// escapeRegex  (internal helper — not exported)
// ---------------------------------------------------------------------------

/**
 * Escapes all regex-special characters in a string so it can be embedded
 * safely inside a RegExp constructor.
 */
function escapeRegex(str: string): string {
  return str.replace(/[[\](){}*+?.\\^$|]/g, '\\$&');
}

// ---------------------------------------------------------------------------
// detectSkillsFromResume
// ---------------------------------------------------------------------------

/**
 * Returns the subset of `availableSkills` whose names appear in `resumeText`.
 *
 * Matching strategy (no false positives):
 *  - Single-word, plain (e.g. "java"):   exact token match — "javascript" ≠ "java".
 *  - Special-char or multi-word
 *    (e.g. "c++", "node.js", "rest api"): boundary-lookaround regex.
 *
 * Pure function — no I/O, no database calls.
 */
export function detectSkillsFromResume(
  resumeText: string,
  availableSkills: Skill[]
): Skill[] {
  const lower = resumeText.toLowerCase();

  // Build a token set that preserves +, #, . so that "c++", "c#", "node.js"
  // survive as single tokens.
  const tokens = new Set(lower.split(/[^a-z0-9#+.]+/).filter(Boolean));

  const seen = new Set<number>();
  const matched: Skill[] = [];

  for (const skill of availableSkills) {
    if (seen.has(skill.id)) continue;

    const norm = skill.name; // already lowercase in DB
    const isSpecial = /[+#.]/.test(norm);
    const isMultiWord = norm.includes(' ');

    let match: boolean;

    if (!isSpecial && !isMultiWord) {
      // CASE A — single-word, plain token: exact set membership
      match = tokens.has(norm);
    } else {
      // CASE B — special chars OR multi-word: boundary-lookaround regex
      const escaped = escapeRegex(norm);
      const pattern = new RegExp('(?<![a-z0-9])' + escaped + '(?![a-z0-9])');
      match = pattern.test(lower);
    }

    if (match) {
      seen.add(skill.id);
      matched.push(skill);
    }
  }

  return matched;
}
