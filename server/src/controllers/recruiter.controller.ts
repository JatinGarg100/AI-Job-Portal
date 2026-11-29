import { Request, Response } from 'express';
import {
  getCompanyByUserId,
  upsertCompanyProfile,
} from '../models/company.model.js';

// ---------------------------------------------------------------------------
// getCompanyProfile  —  GET /api/recruiter/company
// ---------------------------------------------------------------------------

export async function getCompanyProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const company = await getCompanyByUserId(userId);

  if (company === null) {
    res.json({ success: true, data: null, message: 'No company profile found' });
    return;
  }

  res.json({ success: true, data: company });
}

// ---------------------------------------------------------------------------
// updateCompanyProfile  —  PUT /api/recruiter/company
// ---------------------------------------------------------------------------

export async function updateCompanyProfile(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { company_name, description, website, location } = req.body;

  // company_name is required
  if (!company_name || typeof company_name !== 'string' || !company_name.trim()) {
    res.status(422).json({ success: false, message: 'company_name is required' });
    return;
  }

  const company = await upsertCompanyProfile(userId, {
    company_name: company_name.trim(),
    description:  description  ?? null,
    website:      website      ?? null,
    location:     location     ?? null,
  });

  res.json({ success: true, message: 'Company profile saved', data: company });
}
