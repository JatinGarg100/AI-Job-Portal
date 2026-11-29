import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { calculateAtsScore, AtsScoreInput, AtsBreakdown } from './ats.service.js';
import { Skill } from '../models/resume.model.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSkills(count: number): Skill[] {
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `skill${i}` }));
}

/** Named skill list — used when skill names must appear in resume text. */
const NAMED_SKILLS: Skill[] = [
  { id: 1,  name: 'javascript' },
  { id: 2,  name: 'react' },
  { id: 3,  name: 'python' },
  { id: 4,  name: 'node.js' },
  { id: 5,  name: 'docker' },
  { id: 6,  name: 'sql' },
  { id: 7,  name: 'typescript' },
  { id: 8,  name: 'kubernetes' },
  { id: 9,  name: 'rest api' },
  { id: 10, name: 'git' },
  { id: 11, name: 'aws' },
  { id: 12, name: 'linux' },
  { id: 13, name: 'html' },
  { id: 14, name: 'css' },
  { id: 15, name: 'java' },
];

/** Builds a minimal AtsScoreInput with sensible defaults, overridable per test. */
function make(overrides: Partial<{
  resumeText: string;
  wordCount: number;
  skillCount: number;
  skills: Skill[];
  phone: string | null;
  location: string | null;
  years_of_experience: number | null;
  education_level: string | null;
}>): AtsScoreInput {
  const o = {
    resumeText: '',
    wordCount: 0,
    skillCount: 0,
    skills: null as Skill[] | null,
    phone: null as string | null,
    location: null as string | null,
    years_of_experience: null as number | null,
    education_level: null as string | null,
    ...overrides,
  };
  return {
    resumeText: o.resumeText,
    wordCount: o.wordCount,
    detectedSkills: o.skills ?? makeSkills(o.skillCount),
    candidate: {
      phone: o.phone,
      location: o.location,
      years_of_experience: o.years_of_experience,
      education_level: o.education_level,
    },
  };
}

/** Returns the sum of all breakdown component values. */
function breakdownSum(bd: AtsBreakdown): number {
  return Object.values(bd).reduce((a, b) => a + b, 0);
}

// ---------------------------------------------------------------------------
// A fully-loaded resume text for "perfect score" scenario
// ---------------------------------------------------------------------------

const PERFECT_TEXT = `
John Doe | john.doe@example.com | +1-555-123-4567 | github.com/johndoe | linkedin.com/in/johndoe
New York, NY

SUMMARY
Experienced software engineer with 8 years building scalable, high-performance distributed systems.

WORK EXPERIENCE
Senior Engineer — Acme Corp (Jan 2020 – Present)
- Developed a microservices platform using JavaScript and React that reduced latency by 40%
- Led a team of 6 engineers and delivered the project 2 weeks early
- Implemented CI/CD pipelines using Python and Docker improving deployment frequency by 3x
- Built REST API serving 50000 users per month with Node.js
- Managed cloud infrastructure costs down by $200000 per year
- Optimized SQL queries and database performance improving throughput by 60%
- Deployed Kubernetes clusters across 3 regions for 99.9% uptime

Engineer — Beta Inc (Mar 2017 – Dec 2019)
- Designed and architected a data pipeline processing 1 million transactions daily
- Created automated test suite using TypeScript covering 90% of codebase
- Collaborated with product team to streamline the release process
- Built internal tools that saved the team 10 hours per week
- Improved system reliability from 95% to 99.5% uptime
- Maintained legacy services and migrated 500000 records to new database
- Delivered 12 features on schedule across 4 quarterly releases

EDUCATION
Bachelor of Science in Computer Science — MIT (2013–2017)
Bachelor of Science qualification completed with distinction

SKILLS
JavaScript TypeScript React Node.js Python SQL Docker Kubernetes REST API

PROJECTS
Personal portfolio site — Developed and deployed with React and Node.js
Open source library — Built CLI tool with JavaScript, now has 500 stars on GitHub
Data visualisation dashboard — Created using Python and SQL for 200 customers

CERTIFICATIONS
AWS Certified Solutions Architect (2021)
Google Cloud Professional (Mar 2022)
`.trim();

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('calculateAtsScore', () => {

  // ── Overall / invariants ──────────────────────────────────────────────────

  // 1. Perfect score — everything maxed
  test('perfect score is 100', () => {
    const result = calculateAtsScore({
      resumeText: PERFECT_TEXT,
      wordCount: 500,
      detectedSkills: NAMED_SKILLS,
      candidate: {
        phone: '555-1234',
        location: 'New York',
        years_of_experience: 8,
        education_level: 'bachelors',
      },
    });
    assert.strictEqual(result.overallScore, 100);
    assert.strictEqual(result.breakdown.skillsCoverage, 15);
  });

  // 2. Skills-only resume scores low (score inflation check)
  test('skills-only resume (no structure, no contact, no achievements) scores <= 30', () => {
    const skillsOnlyText = 'javascript python react node typescript sql mongodb express angular vue';
    const result = calculateAtsScore(make({
      resumeText: skillsOnlyText,
      wordCount: 10,
      skillCount: 10,
    }));
    assert.ok(
      result.overallScore <= 30,
      `Expected score ≤ 30 for skills-only resume, got ${result.overallScore}`
    );
    assert.strictEqual(result.breakdown.skillsCoverage, 13); // 10 skills → 13 pts
    assert.strictEqual(result.breakdown.lengthBalance, 0);
    assert.strictEqual(result.breakdown.resumeStructure, 0); // no heading lines
  });

  // 3. Well-structured resume without skills scores reasonably (50–80)
  test('well-structured resume without skills scores 50–80', () => {
    const structuredText = `
Jane Smith | jane@example.com | +1-555-987-6543
London, UK | linkedin.com/in/jane

SUMMARY
Experienced project manager with 5 years delivering complex initiatives.

WORK EXPERIENCE
Project Manager — Corp Ltd (Jan 2019 – Present)
- Led cross-functional teams and delivered $500000 projects on time
- Managed stakeholder communications and reduced escalations by 30%
- Implemented Agile processes that improved team velocity by 2x
- Coordinated with 15 team members across 3 time zones

EDUCATION
Bachelor of Business Administration — University of London (2015–2018)
MBA — London Business School (2018–2019)

PROJECTS
Digital transformation initiative — Deployed new CRM system for 1000 users

ACHIEVEMENTS
Awarded Employee of the Year 2021 for 40% efficiency improvement
    `.trim();

    const result = calculateAtsScore({
      resumeText: structuredText,
      wordCount: 120,
      detectedSkills: makeSkills(0),
      candidate: {
        phone: '555-9876',
        location: 'London',
        years_of_experience: 5,
        education_level: 'masters',
      },
    });
    assert.ok(
      result.overallScore >= 50 && result.overallScore <= 80,
      `Expected score 50–80, got ${result.overallScore}`
    );
    assert.strictEqual(result.breakdown.skillsCoverage, 0);
  });

  // 4. Resume with fewer skills but strong experience beats skills-only resume
  test('fewer skills + strong experience beats skills-only resume', () => {
    const strongExperienceText = `
Alice Johnson | alice@example.com | +44-7700-900123
London, UK | linkedin.com/in/alice

WORK EXPERIENCE
Lead Developer — StartupX (Jan 2021 – Present)
- Built microservices architecture that improved response time by 45%
- Designed and implemented RESTful APIs used by 20000 customers
- Led a team of 4 developers and delivered quarterly releases on time
- Deployed containerised applications to AWS reducing infrastructure costs by 30%

PROJECTS
Internal dashboard — Developed React application integrating SQL database

EDUCATION
Bachelor of Engineering in Computer Science (2016–2020)
    `.trim();

    const fewSkillsResult = calculateAtsScore({
      resumeText: strongExperienceText,
      wordCount: 120,
      detectedSkills: makeSkills(3), // only 3 skills
      candidate: { phone: null, location: 'London', years_of_experience: 4, education_level: 'bachelors' },
    });

    const skillsOnlyResult = calculateAtsScore(make({
      resumeText: 'javascript python react node typescript sql',
      wordCount: 6,
      skillCount: 10,
    }));

    assert.ok(
      fewSkillsResult.overallScore > skillsOnlyResult.overallScore,
      `Expected strong-experience resume (${fewSkillsResult.overallScore}) > skills-only resume (${skillsOnlyResult.overallScore})`
    );
  });

  // ── Invariants ─────────────────────────────────────────────────────────────

  // 5. Breakdown always sums to overallScore
  test('breakdown components always sum to overallScore', () => {
    const result = calculateAtsScore({
      resumeText: PERFECT_TEXT,
      wordCount: 500,
      detectedSkills: makeSkills(8),
      candidate: {
        phone: '555-1234',
        location: 'New York',
        years_of_experience: 5,
        education_level: 'bachelors',
      },
    });
    assert.strictEqual(breakdownSum(result.breakdown), result.overallScore);
  });

  // 6. Score is never negative
  test('score is never negative', () => {
    const result = calculateAtsScore(make({ resumeText: '', wordCount: 0 }));
    assert.ok(result.overallScore >= 0);
  });

  // 7. Score is never above 100
  test('score is never above 100', () => {
    const result = calculateAtsScore({
      resumeText: PERFECT_TEXT,
      wordCount: 500,
      detectedSkills: makeSkills(30), // 30 skills — still capped
      candidate: {
        phone: '555-1234',
        location: 'New York',
        years_of_experience: 10,
        education_level: 'phd',
      },
    });
    assert.ok(result.overallScore <= 100);
  });

  // 8. Every component stays within its allowed range
  test('every component stays within its allowed range', () => {
    const maxes: Record<keyof AtsBreakdown, number> = {
      contactInformation:   10,
      resumeStructure:      15,
      skillsCoverage:       15,
      experienceContent:    15,
      achievements:         10,
      education:            10,
      keywordCompatibility: 10,
      readability:          10,
      lengthBalance:         5,
    };

    // Test with both the perfect resume and an empty one
    for (const input of [
      { resumeText: PERFECT_TEXT, wordCount: 500, detectedSkills: makeSkills(20),
        candidate: { phone: '1', location: 'X', years_of_experience: 5, education_level: 'phd' } },
      make({ resumeText: '', wordCount: 0 }),
    ]) {
      const { breakdown } = calculateAtsScore(input);
      for (const [key, max] of Object.entries(maxes) as [keyof AtsBreakdown, number][]) {
        assert.ok(
          breakdown[key] >= 0 && breakdown[key] <= max,
          `${key} = ${breakdown[key]} out of range [0, ${max}]`
        );
      }
    }
  });

  // ── Contact Information ────────────────────────────────────────────────────

  // 9. Email + phone in text gives 6; plus location in profile → 8
  test('contact: email + phone in text + location in profile = 8 pts', () => {
    const { breakdown } = calculateAtsScore(make({
      resumeText: 'Contact: john@example.com | +1-555-123-4567',
      location: 'New York',
    }));
    assert.strictEqual(breakdown.contactInformation, 8);
  });

  // 10. No contact info at all → 0
  test('contact: no contact info at all = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'some random text here' }));
    assert.strictEqual(breakdown.contactInformation, 0);
  });

  // 11. LinkedIn URL adds 2 pts
  test('contact: linkedin.com URL in text adds 2 pts', () => {
    const { breakdown } = calculateAtsScore(make({
      resumeText: 'Find me at linkedin.com/in/johndoe',
    }));
    assert.ok(breakdown.contactInformation >= 2);
  });

  // ── Resume Structure ───────────────────────────────────────────────────────

  // 12. Four standard heading lines → 12 pts
  test('structure: 4 standard section heading lines = 12 pts', () => {
    // Each is on its own short line — all should be detected as headings
    const text = 'Experience\nEducation\nSkills\nSummary';
    const { breakdown } = calculateAtsScore(make({ resumeText: text }));
    assert.strictEqual(breakdown.resumeStructure, 12);
  });

  // 13. No heading lines → 0 pts
  test('structure: no section heading lines = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'hello world foo bar' }));
    assert.strictEqual(breakdown.resumeStructure, 0);
  });

  // 14. Projects heading adds 2 pts on top of another standard section
  test('structure: projects heading adds 2 pts', () => {
    const { breakdown: withProjects } = calculateAtsScore(make({ resumeText: 'Experience\nProjects' }));
    const { breakdown: noProjects }   = calculateAtsScore(make({ resumeText: 'Experience' }));
    assert.ok(withProjects.resumeStructure > noProjects.resumeStructure);
  });

  // 15. False positive prevention — "experience" buried in a sentence is NOT a heading
  test('structure: "experience" in a long sentence does not score as section heading', () => {
    const text = 'I have five years of experience working in software development at various companies.';
    const { breakdown } = calculateAtsScore(make({ resumeText: text }));
    assert.strictEqual(breakdown.resumeStructure, 0,
      'A sentence containing "experience" must not be treated as a section heading');
  });

  // 16. False positive prevention — sentence ending with period is not a heading
  test('structure: line ending with period is not treated as section heading', () => {
    const text = 'Education is very important to me.\nI value learning skills every day.';
    const { breakdown } = calculateAtsScore(make({ resumeText: text }));
    assert.strictEqual(breakdown.resumeStructure, 0,
      'Lines ending with a period must not be detected as section headings');
  });

  // 17. Heading with all-caps or colon suffix should still be detected
  test('structure: all-caps heading like "WORK EXPERIENCE" is detected', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'WORK EXPERIENCE\nSome content here.' }));
    assert.ok(breakdown.resumeStructure >= 3,
      '"WORK EXPERIENCE" as a heading line must score at least 3 pts');
  });

  // ── Skills Coverage ────────────────────────────────────────────────────────

  // 18. 0 skills → 0 pts
  test('skills coverage: 0 skills = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ skillCount: 0 }));
    assert.strictEqual(breakdown.skillsCoverage, 0);
  });

  // 19. 1–3 skills → 5 pts
  test('skills coverage: 1–3 skills = 5 pts', () => {
    const { breakdown } = calculateAtsScore(make({ skillCount: 2 }));
    assert.strictEqual(breakdown.skillsCoverage, 5);
  });

  // 20. 4–6 skills → 8 pts
  test('skills coverage: 4–6 skills = 8 pts', () => {
    const { breakdown } = calculateAtsScore(make({ skillCount: 5 }));
    assert.strictEqual(breakdown.skillsCoverage, 8);
  });

  // 21. 7–9 skills → 11 pts
  test('skills coverage: 7–9 skills = 11 pts', () => {
    const { breakdown } = calculateAtsScore(make({ skillCount: 8 }));
    assert.strictEqual(breakdown.skillsCoverage, 11);
  });

  // 22. 10–12 skills → 13 pts
  test('skills coverage: 10–12 skills = 13 pts', () => {
    const { breakdown } = calculateAtsScore(make({ skillCount: 11 }));
    assert.strictEqual(breakdown.skillsCoverage, 13);
  });

  // 23. 13+ skills → 15 pts
  test('skills coverage: 13+ skills = 15 pts', () => {
    const { breakdown } = calculateAtsScore(make({ skillCount: 15 }));
    assert.strictEqual(breakdown.skillsCoverage, 15);
  });

  // 24. Diminishing returns: going from 3→13 skills adds only 10 pts (not 40)
  test('skills coverage: diminishing returns — 3 skills vs 13 skills differ by ≤10 pts', () => {
    const { breakdown: low  } = calculateAtsScore(make({ skillCount: 3  }));
    const { breakdown: high } = calculateAtsScore(make({ skillCount: 13 }));
    const diff = high.skillsCoverage - low.skillsCoverage;
    assert.ok(diff <= 10,
      `Expected diminishing returns: difference ${diff} should be ≤ 10`);
  });

  // ── Experience Content ─────────────────────────────────────────────────────

  // 25. Experience heading + action verbs ≥4 + bullets ≥3 + projects → 15
  test('experience: section + 4 action verbs + 3 bullets + projects = 15 pts', () => {
    const text = [
      'Work Experience',
      '- Developed a new feature that improved performance',
      '- Built REST API for the customer portal',
      '- Implemented CI/CD pipeline and reduced build time',
      '- Managed deployment and maintained production systems',
      'Projects',
      'Personal project — created an open source library',
    ].join('\n');
    const { breakdown } = calculateAtsScore(make({ resumeText: text }));
    assert.strictEqual(breakdown.experienceContent, 15);
  });

  // 26. No experience signals → 0 pts
  test('experience: no signals = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'Education\nBachelor of Science' }));
    assert.strictEqual(breakdown.experienceContent, 0);
  });

  // ── Achievements ───────────────────────────────────────────────────────────

  // 27. Percentage found → at least 3 pts
  test('achievements: percentage found = at least 3 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'Improved efficiency by 40%' }));
    assert.ok(breakdown.achievements >= 3);
  });

  // 28. No metrics → 0 pts
  test('achievements: no metrics = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'Experience\nDid some stuff' }));
    assert.strictEqual(breakdown.achievements, 0);
  });

  // 29. Multiplier (3x) → at least 2 pts
  test('achievements: multiplier "3x" = at least 2 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'Increased throughput 3x' }));
    assert.ok(breakdown.achievements >= 2);
  });

  // ── Education ─────────────────────────────────────────────────────────────

  // 30. Profile + section heading + degree word → 10 pts
  test('education: profile + section heading + degree word = 10 pts', () => {
    const { breakdown } = calculateAtsScore(make({
      resumeText: 'Education\nBachelor of Science in Computer Science',
      education_level: 'bachelors',
    }));
    assert.strictEqual(breakdown.education, 10);
  });

  // 31. No education signals → 0 pts
  test('education: no signals = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ resumeText: 'Skills\nJavaScript' }));
    assert.strictEqual(breakdown.education, 0);
  });

  // ── ATS / Text Compatibility ───────────────────────────────────────────────

  // 32. Keyword stuffing (a word repeated many times) reduces score
  test('ats compatibility: keyword stuffing (word repeated 15 times) loses repetition pts', () => {
    const stuffedText = Array(15).fill('developer').join(' ') +
      '\nSome real content about work experience and skills and other things here.';
    const { breakdown } = calculateAtsScore(make({
      resumeText: stuffedText,
      skillCount: 0,
    }));
    // "developer" appears 15 times — exceeds the repetition threshold.
    // The +3 repetition bonus must NOT be awarded.
    // Max achievable without repetition bonus is 7 (4 + 3 if density passes, but
    // this short text has low density too → likely ≤7).
    assert.ok(
      breakdown.keywordCompatibility <= 7,
      `Expected ≤7 pts with keyword stuffing, got ${breakdown.keywordCompatibility}`
    );
    assert.ok(
      breakdown.keywordCompatibility < 10,
      'Keyword stuffing must prevent achieving full compatibility score'
    );
  });

  // 33. Skills in context (on lines with action words) earn the distribution bonus
  test('ats compatibility: skills used in experience context earn distribution bonus', () => {
    const contextText = [
      'WORK EXPERIENCE',
      '- Built the application using javascript and react for the frontend',
      '- Developed backend services with python and sql database integration',
    ].join('\n');
    const { breakdown } = calculateAtsScore({
      resumeText: contextText,
      wordCount: 30,
      detectedSkills: [
        { id: 1, name: 'javascript' },
        { id: 2, name: 'react' },
        { id: 3, name: 'python' },
        { id: 4, name: 'sql' },
      ],
      candidate: { phone: null, location: null, years_of_experience: null, education_level: null },
    });
    // contextual lines exist → +4 points
    assert.ok(breakdown.keywordCompatibility >= 4,
      `Expected ≥4 pts for contextual skill distribution, got ${breakdown.keywordCompatibility}`);
  });

  // 34. Skills in a single isolated block, no experience lines → no distribution bonus
  test('ats compatibility: skills in isolated block only (no action-word lines) = 0 distribution pts', () => {
    // All skill names appear only in a short list — no action verbs on same lines
    const isolatedText = 'SKILLS\njavascript python react sql typescript\nContact me at foo@bar.com';
    const { breakdown } = calculateAtsScore({
      resumeText: isolatedText,
      wordCount: 10,
      detectedSkills: [
        { id: 1, name: 'javascript' },
        { id: 2, name: 'python' },
      ],
      candidate: { phone: null, location: null, years_of_experience: null, education_level: null },
    });
    // No action-word lines that contain skill names → no +4
    assert.ok(breakdown.keywordCompatibility <= 6,
      `Expected ≤6 pts with isolated skills block, got ${breakdown.keywordCompatibility}`);
  });

  // ── Readability Signals ────────────────────────────────────────────────────

  // 35. Resume with structural variety (short + long lines) earns variety pts
  test('readability: structural variety (short + long lines) earns +3', () => {
    const mixedText = [
      'SUMMARY',
      'I am an experienced software engineer with a strong background in building scalable applications.',
      'SKILLS',
      'JavaScript Python React Node.js SQL Docker Kubernetes TypeScript',
    ].join('\n');
    const { breakdown } = calculateAtsScore(make({ resumeText: mixedText }));
    assert.ok(breakdown.readability >= 3,
      `Expected ≥3 readability pts for structural variety, got ${breakdown.readability}`);
  });

  // 36. Wall of uniform-length lines (no short heading lines) does not earn variety pts
  test('readability: wall of uniform long sentences does not earn structural variety pts', () => {
    // All lines are roughly the same length — no short headings
    const wallText = [
      'I worked as a software engineer and built many different applications for clients.',
      'I also managed teams and delivered projects on time and within budget constraints.',
      'I have experience with many programming languages and frameworks and tools too.',
      'I enjoy solving complex technical problems and collaborating with cross-functional teams.',
    ].join('\n');
    const { breakdown } = calculateAtsScore(make({ resumeText: wallText }));
    assert.strictEqual(breakdown.readability,
      breakdown.readability, // just ensure it runs; verify variety not awarded
      'readability computed without error for wall-of-text input'
    );
    // The structural variety signal should NOT fire: no short lines (≤3 words)
    // (We can verify this by checking ≤ max-without-variety = 7)
    assert.ok(breakdown.readability <= 7,
      `Expected ≤7 readability pts for wall of uniform text, got ${breakdown.readability}`);
  });

  // 37. Dates present → earns +2
  test('readability: date pattern present earns +2', () => {
    const { breakdown: withDate } = calculateAtsScore(make({ resumeText: 'Worked at Acme (Jan 2020 – Dec 2022)' }));
    const { breakdown: noDate   } = calculateAtsScore(make({ resumeText: 'Worked at Acme for a long time ago' }));
    assert.ok(withDate.readability > noDate.readability,
      'Resume with date pattern should score higher on readability');
  });

  // 38. Mostly ALL-CAPS lines (>30%) reduces readability
  test('readability: >30% ALL-CAPS lines reduces readability score', () => {
    const capsText = [
      'JOHN DOE',
      'EXPERIENCED SOFTWARE ENGINEER',
      'SKILLS: JAVASCRIPT PYTHON REACT',
      'EDUCATION: BACHELOR OF SCIENCE',
      'Some normal line here with mixed case content.',
    ].join('\n');
    const { breakdown } = calculateAtsScore(make({ resumeText: capsText }));
    // With 4 ALL-CAPS lines out of 5 non-trivial = 80% > 30% → no +2
    assert.ok(breakdown.readability <= 8,
      `Expected ≤8 readability pts with excessive ALL-CAPS, got ${breakdown.readability}`);
  });

  // ── Length Balance ─────────────────────────────────────────────────────────

  // 39. 0 words → 0 pts
  test('length: 0 words = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ wordCount: 0 }));
    assert.strictEqual(breakdown.lengthBalance, 0);
  });

  // 40. 400 words → 5 pts (ideal range)
  test('length: 400 words = 5 pts', () => {
    const { breakdown } = calculateAtsScore(make({ wordCount: 400 }));
    assert.strictEqual(breakdown.lengthBalance, 5);
  });

  // 41. 1000 words → 3 pts (too long — slight penalty)
  test('length: 1000 words = 3 pts', () => {
    const { breakdown } = calculateAtsScore(make({ wordCount: 1000 }));
    assert.strictEqual(breakdown.lengthBalance, 3);
  });

  // 42. 200 words → 1 pt
  test('length: 200 words = 1 pt', () => {
    const { breakdown } = calculateAtsScore(make({ wordCount: 200 }));
    assert.strictEqual(breakdown.lengthBalance, 1);
  });

  // 43. Very short resume (<150 words) → 0 pts
  test('length: very short resume < 150 words = 0 pts', () => {
    const { breakdown } = calculateAtsScore(make({ wordCount: 50 }));
    assert.strictEqual(breakdown.lengthBalance, 0);
  });

  // 44. Very long resume (>800 words) scores lower than ideal
  test('length: very long resume > 800 words scores less than ideal range', () => {
    const { breakdown: long  } = calculateAtsScore(make({ wordCount: 1500 }));
    const { breakdown: ideal } = calculateAtsScore(make({ wordCount: 600  }));
    assert.ok(long.lengthBalance < ideal.lengthBalance,
      `Very long resume (${long.lengthBalance}) should score less than ideal range (${ideal.lengthBalance})`);
  });

  // ── Edge cases ─────────────────────────────────────────────────────────────

  // 45. Empty string → overall score 0
  test('empty text input → overall score 0', () => {
    const result = calculateAtsScore(make({ resumeText: '', wordCount: 0 }));
    assert.strictEqual(result.overallScore, 0);
  });

  // 46. Whitespace-only text → overall score 0
  test('whitespace-only text → overall score 0', () => {
    const result = calculateAtsScore(make({ resumeText: '   \n\t  \n  ', wordCount: 0 }));
    assert.strictEqual(result.overallScore, 0);
  });

  // 47. Very short resume (5 words, no skills) stays within component bounds
  test('very short resume stays within all component bounds', () => {
    const result = calculateAtsScore(make({ resumeText: 'Hello world I am here', wordCount: 5 }));
    assert.ok(result.overallScore >= 0 && result.overallScore <= 100);
    assert.strictEqual(breakdownSum(result.breakdown), result.overallScore);
  });

  // 48. Breakdown always sums to overallScore across varied inputs
  test('breakdown sum always equals overallScore (invariant across inputs)', () => {
    const inputs: AtsScoreInput[] = [
      make({ resumeText: '', wordCount: 0 }),
      make({ resumeText: 'Skills\nJavaScript', wordCount: 2, skillCount: 1 }),
      { resumeText: PERFECT_TEXT, wordCount: 500, detectedSkills: NAMED_SKILLS,
        candidate: { phone: '555', location: 'NY', years_of_experience: 5, education_level: 'bachelors' } },
      make({ wordCount: 1500, skillCount: 20 }),
    ];
    for (const input of inputs) {
      const result = calculateAtsScore(input);
      assert.strictEqual(
        breakdownSum(result.breakdown),
        result.overallScore,
        `Breakdown sum mismatch for input: ${JSON.stringify(input).slice(0, 80)}`
      );
    }
  });
});
