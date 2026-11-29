import { Request, Response } from 'express';
import {
  getCandidateProfileByUserId,
  upsertCandidateProfile,
} from '../models/profile.model.js';

const VALID_EDUCATION_LEVELS = new Set([
  'high_school',
  'bachelors',
  'masters',
  'phd',
  'other',
]);

export async function getProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  let profile = await getCandidateProfileByUserId(userId);

  if (profile === null) {
    await upsertCandidateProfile(userId, {
      full_name: '',
      phone: null,
      location: null,
      years_of_experience: null,
      education_level: null,
    });
    profile = await getCandidateProfileByUserId(userId);
  }

  res.json({ success: true, data: profile });
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { full_name, phone, location, years_of_experience, education_level } = req.body;

  // Validate education_level
  if (education_level !== undefined && education_level !== null) {
    if (!VALID_EDUCATION_LEVELS.has(education_level)) {
      res.status(400).json({ success: false, message: 'Invalid education_level' });
      return;
    }
  }

  // Validate years_of_experience
  if (years_of_experience !== undefined && years_of_experience !== null) {
    if (!Number.isInteger(years_of_experience) || years_of_experience < 0) {
      res.status(400).json({
        success: false,
        message: 'years_of_experience must be a non-negative integer',
      });
      return;
    }
  }

  const updatedProfile = await upsertCandidateProfile(userId, {
    full_name: full_name ?? null,
    phone: phone ?? null,
    location: location ?? null,
    years_of_experience: years_of_experience ?? null,
    education_level: education_level ?? null,
  });

  res.json({ success: true, message: 'Profile updated', data: updatedProfile });
}
