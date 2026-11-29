import { Request, Response } from 'express';
import fs from 'fs/promises';
import pool from '../config/database.js';
import {
  getCandidateProfileId,
  getCandidateProfileByUserId,
  upsertCandidateProfile,
} from '../models/profile.model.js';
import {
  getAllSkills,
  getActiveResume,
  deactivateResumes,
  insertResume,
  setCandidateSkills,
  upsertResumeAnalysis,
  getResumeAnalysis,
  getCandidateSkills,
} from '../models/resume.model.js';
import {
  parseResumePDF,
  detectSkillsFromResume,
} from '../services/resume.service.js';
import { calculateAtsScore } from '../services/ats.service.js';
import { analyzeResume } from '../services/gemini-resume.service.js';

// ---------------------------------------------------------------------------
// In-memory analysis status tracking
// ---------------------------------------------------------------------------

const inFlightAnalysis = new Set<number>();
const failedAnalysis = new Set<number>();

// ---------------------------------------------------------------------------
// uploadResume
// ---------------------------------------------------------------------------

export async function uploadResume(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'No file uploaded' });
    return;
  }

  // 1. Resolve candidate profile id
  let candidateProfileId = await getCandidateProfileId(req.user!.id);

  if (candidateProfileId === null) {
    await upsertCandidateProfile(req.user!.id, {
      full_name: '',
      phone: null,
      location: null,
      years_of_experience: null,
      education_level: null,
    });

    candidateProfileId = await getCandidateProfileId(req.user!.id);
  }

  if (candidateProfileId === null) {
    res.status(500).json({
      success: false,
      message: 'Could not resolve candidate profile',
    });
    return;
  }

  // 2. Fetch full profile for scoring
  const profile = await getCandidateProfileByUserId(req.user!.id);

  // 3. Parse PDF
  let resumeText: string;

  try {
    resumeText = await parseResumePDF(req.file.path);
  } catch {
    await fs.unlink(req.file.path).catch(() => {});

    res.status(422).json({
      success: false,
      message: 'Could not extract text from PDF',
    });
    return;
  }

  // 4. Load skills catalogue
  const allSkills = await getAllSkills();

  // 5. Detect skills
  const detectedSkills = detectSkillsFromResume(resumeText, allSkills);

  // 6. Compute ATS score (deterministic — returns overallScore + breakdown)
  const wordCount = resumeText.split(/\s+/).filter(Boolean).length;

  const { overallScore, breakdown } = calculateAtsScore({
    resumeText,
    wordCount,
    detectedSkills,
    candidate: {
      phone: profile?.phone ?? null,
      location: profile?.location ?? null,
      years_of_experience: profile?.years_of_experience ?? null,
      education_level: profile?.education_level ?? null,
    },
  });

  // 7. MySQL transaction — writes score and breakdown atomically
  let resumeId: number;

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    await deactivateResumes(candidateProfileId, conn);

    resumeId = await insertResume(
      candidateProfileId,
      {
        file_path: req.file.path,
        file_name: req.file.originalname,
        resume_text: resumeText,
        score: overallScore,
        score_breakdown: breakdown,
      },
      conn
    );

    await setCandidateSkills(
      candidateProfileId,
      detectedSkills.map((s) => s.id),
      conn
    );

    await conn.commit();
  } catch (err) {
    console.error('UPLOAD TRANSACTION ERROR:', err);

    await conn.rollback();
    conn.release();

    await fs.unlink(req.file.path).catch(() => {});

    res.status(500).json({
      success: false,
      message: 'Upload failed',
    });

    return;
  }

  conn.release();

  // 8. Determine analysis status
  const geminiKeySet = Boolean(process.env.GEMINI_API_KEY?.trim());
  const analysisStatus = geminiKeySet ? 'pending' : 'unavailable';

  // 9. Respond immediately (before Gemini)
  res.json({
    success: true,
    message: 'Resume uploaded successfully',
    data: {
      resume: {
        id: resumeId,
        file_name: req.file.originalname,
        score: overallScore,
        scoreBreakdown: breakdown,
        is_active: true,
        uploaded_at: new Date().toISOString(),
      },
      detectedSkills,
      analysisStatus,
    },
  });

  // 10. Fire Gemini after response, non-blocking
  if (geminiKeySet) {
    inFlightAnalysis.add(resumeId);
    failedAnalysis.delete(resumeId);

    analyzeResume(resumeText)
      .then(async (analysis) => {
        if (analysis) {
          await upsertResumeAnalysis(resumeId, analysis).catch((e) =>
            console.error('upsertResumeAnalysis failed:', e)
          );
        } else {
          failedAnalysis.add(resumeId);
        }
      })
      .catch((err) => {
        console.error('Background analyzeResume error:', err);
        failedAnalysis.add(resumeId);
      })
      .finally(() => {
        inFlightAnalysis.delete(resumeId);
      });
  }
}

// ---------------------------------------------------------------------------
// getActiveResumeHandler
// ---------------------------------------------------------------------------

export async function getActiveResumeHandler(
  req: Request,
  res: Response
): Promise<void> {
  const candidateProfileId = await getCandidateProfileId(req.user!.id);

  if (candidateProfileId === null) {
    res.json({ success: true, data: null });
    return;
  }

  const resume = await getActiveResume(candidateProfileId);

  if (resume === null) {
    res.json({ success: true, data: null });
    return;
  }

  const skills = await getCandidateSkills(candidateProfileId);

  res.json({
    success: true,
    data: {
      resume: {
        id: resume.id,
        file_name: resume.file_name,
        score: resume.score,
        scoreBreakdown: resume.score_breakdown ?? null,
        is_active: resume.is_active,
        uploaded_at: resume.uploaded_at,
      },
      detectedSkills: skills,
    },
  });
}

// ---------------------------------------------------------------------------
// getAnalysis
// ---------------------------------------------------------------------------

export async function getAnalysis(
  req: Request,
  res: Response
): Promise<void> {
  const candidateProfileId = await getCandidateProfileId(req.user!.id);

  if (candidateProfileId === null) {
    res.json({ success: true, data: { status: 'no_resume' } });
    return;
  }

  const resume = await getActiveResume(candidateProfileId);

  if (resume === null) {
    res.json({ success: true, data: { status: 'no_resume' } });
    return;
  }

  // scoreBreakdown is always available from the resumes row (deterministic)
  const scoreBreakdown = resume.score_breakdown ?? null;

  if (!process.env.GEMINI_API_KEY?.trim()) {
    res.json({
      success: true,
      data: {
        status: 'unavailable',
        scoreBreakdown,
      },
    });
    return;
  }

  const analysis = await getResumeAnalysis(resume.id);

  if (analysis === null) {
    const isRunning = inFlightAnalysis.has(resume.id);
    const hasFailed = failedAnalysis.has(resume.id);

    res.json({
      success: true,
      data: {
        status: isRunning ? 'pending' : (hasFailed ? 'error' : 'pending'),
        scoreBreakdown,
      },
    });
    return;
  }

  failedAnalysis.delete(resume.id);
  inFlightAnalysis.delete(resume.id);

  res.json({
    success: true,
    data: {
      status: 'complete',
      strengths: analysis.strengths,
      weaknesses: analysis.weaknesses,
      suggestions: analysis.suggestions,
      summary: analysis.summary,
      analysed_at: analysis.analysed_at,
      scoreBreakdown,
    },
  });
}

// ---------------------------------------------------------------------------
// retryAnalysis
// ---------------------------------------------------------------------------

export async function retryAnalysis(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const candidateProfileId = await getCandidateProfileId(req.user!.id);

    if (candidateProfileId === null) {
      res.status(400).json({
        success: false,
        message: 'No active resume found. Upload a resume first.',
      });
      return;
    }

    const resume = await getActiveResume(candidateProfileId);

    if (resume === null) {
      res.status(400).json({
        success: false,
        message: 'No active resume found. Upload a resume first.',
      });
      return;
    }

    const scoreBreakdown = resume.score_breakdown ?? null;

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        success: true,
        data: {
          status: 'unavailable',
          scoreBreakdown,
        },
      });
      return;
    }

    inFlightAnalysis.add(resume.id);
    failedAnalysis.delete(resume.id);

    const analysis = await analyzeResume(resume.resume_text ?? '');
    inFlightAnalysis.delete(resume.id);

    if (analysis === null) {
      failedAnalysis.add(resume.id);
      res.json({
        success: true,
        data: {
          status: 'error',
          scoreBreakdown,
        },
      });
      return;
    }

    failedAnalysis.delete(resume.id);
    await upsertResumeAnalysis(resume.id, analysis);

    res.json({
      success: true,
      data: {
        status: 'complete',
        strengths: analysis.strengths,
        weaknesses: analysis.weaknesses,
        suggestions: analysis.suggestions,
        summary: analysis.summary,
        analysed_at: new Date().toISOString(),
        scoreBreakdown,
      },
    });
  } catch (err) {
    console.error('retryAnalysis error:', err);
    res.status(500).json({ success: false, message: 'Resume analysis failed' });
  }
}
