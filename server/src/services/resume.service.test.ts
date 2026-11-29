import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { detectSkillsFromResume } from './resume.service.js';
import { Skill } from '../models/resume.model.js';

// ---------------------------------------------------------------------------
// Inline skills catalogue — no database connection required
// ---------------------------------------------------------------------------

const testSkills: Skill[] = [
  { id: 1,  name: 'javascript' },
  { id: 2,  name: 'java' },
  { id: 3,  name: 'python' },
  { id: 4,  name: 'react' },
  { id: 5,  name: 'c++' },
  { id: 6,  name: 'c#' },
  { id: 7,  name: 'node.js' },
  { id: 8,  name: 'rest api' },
  { id: 9,  name: 'machine learning' },
  { id: 10, name: 'problem solving' },
  { id: 11, name: 'typescript' },
  { id: 12, name: 'sql' },
];

// ---------------------------------------------------------------------------
// Helper — extract matched skill names for concise assertions
// ---------------------------------------------------------------------------

function names(skills: Skill[]): string[] {
  return skills.map((s) => s.name);
}

// ===========================================================================
// detectSkillsFromResume — 13 test cases
// ===========================================================================

describe('detectSkillsFromResume', () => {
  // 1. Basic single-word
  test('matches a basic single-word skill', () => {
    const result = detectSkillsFromResume('python developer', testSkills);
    assert.ok(names(result).includes('python'), 'should match python');
  });

  // 2. Avoids java-in-javascript
  test('does NOT match java when only javascript is present', () => {
    const result = detectSkillsFromResume('javascript developer', testSkills);
    const matched = names(result);
    assert.ok(matched.includes('javascript'), 'should match javascript');
    assert.ok(!matched.includes('java'), 'should NOT match java');
  });

  // 3. Detects java standalone alongside javascript
  test('matches java AND javascript when both appear', () => {
    const result = detectSkillsFromResume('java and javascript', testSkills);
    const matched = names(result);
    assert.ok(matched.includes('java'), 'should match java');
    assert.ok(matched.includes('javascript'), 'should match javascript');
  });

  // 4. Special char: c++
  test('matches c++ (special characters)', () => {
    const result = detectSkillsFromResume('experienced in c++ development', testSkills);
    assert.ok(names(result).includes('c++'), 'should match c++');
  });

  // 5. Special char: c#
  test('matches c# (special characters)', () => {
    const result = detectSkillsFromResume('worked with c#', testSkills);
    assert.ok(names(result).includes('c#'), 'should match c#');
  });

  // 6. Special char: node.js
  test('matches node.js (special characters)', () => {
    const result = detectSkillsFromResume('used node.js in production', testSkills);
    assert.ok(names(result).includes('node.js'), 'should match node.js');
  });

  // 7. Multi-word: rest api
  test('matches rest api (multi-word skill)', () => {
    const result = detectSkillsFromResume('built rest api services', testSkills);
    assert.ok(names(result).includes('rest api'), 'should match rest api');
  });

  // 8. Multi-word: machine learning
  test('matches machine learning (multi-word skill)', () => {
    const result = detectSkillsFromResume('applied machine learning', testSkills);
    assert.ok(names(result).includes('machine learning'), 'should match machine learning');
  });

  // 9. Multi-word: problem solving
  test('matches problem solving (multi-word skill)', () => {
    const result = detectSkillsFromResume('strong problem solving skills', testSkills);
    assert.ok(names(result).includes('problem solving'), 'should match problem solving');
  });

  // 10. Case-insensitive
  test('matches skills case-insensitively', () => {
    const result = detectSkillsFromResume('Python JavaScript', testSkills);
    const matched = names(result);
    assert.ok(matched.includes('python'), 'should match python (uppercase input)');
    assert.ok(matched.includes('javascript'), 'should match javascript (uppercase input)');
  });

  // 11. Empty text
  test('returns [] for empty text', () => {
    const result = detectSkillsFromResume('', testSkills);
    assert.deepStrictEqual(result, []);
  });

  // 12. No skills in text
  test('returns [] when no skills are present in text', () => {
    const result = detectSkillsFromResume('I am a fast learner', testSkills);
    assert.deepStrictEqual(result, []);
  });

  // 13. Deduplication
  test('returns python exactly once even when it appears multiple times', () => {
    const result = detectSkillsFromResume('python python python', testSkills);
    const matched = names(result);
    assert.strictEqual(matched.filter((n) => n === 'python').length, 1);
  });
});
