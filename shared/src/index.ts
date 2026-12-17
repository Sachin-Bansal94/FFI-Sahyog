import { z } from 'zod';

export const ROLES = ['ADMIN', 'COORDINATOR', 'VOLUNTEER'] as const;
export const MODULES = ['BLOODLINE', 'WINTER'] as const;
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export const DONOR_CATEGORIES = ['STUDENT', 'FACULTY', 'STAFF', 'ALUMNI', 'LOCAL', 'EXTERNAL'] as const;
export const AVAILABILITY = ['AVAILABLE', 'AWAY', 'TEMPORARILY_UNAVAILABLE', 'UNKNOWN'] as const;
export const URGENCY = ['CRITICAL', 'HIGH', 'NORMAL'] as const;
export const CASE_STATUS = ['AWAITING_RESPONSE', 'ACTIVE', 'FULFILLED', 'CLOSED', 'CANCELLED'] as const;
export const OUTCOMES = ['AGREED', 'DECLINED', 'NO_ANSWER', 'TEMPORARILY_UNAVAILABLE', 'FOLLOW_UP', 'REFERRED', 'SCREENING_RESTRICTION'] as const;
export const PERIODS = ['MORNING', 'EVENING', 'NIGHT'] as const;
export const ITEM_CATEGORIES = ['BLANKET', 'SWEATER', 'JACKET', 'NOTEBOOK', 'STATIONERY_KIT'] as const;
export const SIZES = ['NA', 'KIDS', 'S', 'M', 'L', 'XL'] as const;

export type Role = (typeof ROLES)[number];
export type Module = (typeof MODULES)[number];
export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type CaseStatus = (typeof CASE_STATUS)[number];
export type Outcome = (typeof OUTCOMES)[number];

const phone = z.string().min(8).max(20);
const text = (max = 200) => z.string().trim().min(1).max(max);
const optText = (max = 500) => z.string().trim().max(max).optional();

export const createUserInput = z.object({ email: z.string().email(), name: text(100), role: z.enum(ROLES), modules: z.array(z.enum(MODULES)).default([]) });
export const updateUserInput = z.object({ role: z.enum(ROLES).optional(), modules: z.array(z.enum(MODULES)).optional(), name: text(100).optional() });
export const dutyInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), period: z.enum(PERIODS), userId: z.string().min(1), backup: z.boolean().default(false) });
export const availabilityDeclInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), available: z.boolean() });

export const donorInput = z.object({
  name: text(100), phone, bloodGroup: z.enum(BLOOD_GROUPS), category: z.enum(DONOR_CATEGORIES), locality: optText(100), city: optText(60),
  availability: z.enum(AVAILABILITY).default('UNKNOWN'), departureDate: z.string().optional(), expectedReturnDate: z.string().optional(),
  consent: z.boolean().default(false), source: optText(60),
});
export const donorUpdateInput = donorInput.partial().extend({ optOut: z.boolean().optional() });

export const caseInput = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS), acceptableGroups: z.array(z.enum(BLOOD_GROUPS)).max(7).optional(), component: z.enum(['WHOLE_BLOOD', 'PLATELETS', 'PLASMA']).default('WHOLE_BLOOD'),
  units: z.number().int().min(1).max(10), hospital: text(120), hospitalArea: text(80), urgency: z.enum(URGENCY),
  requiredBy: z.string().datetime(), attendantName: optText(100), attendantPhone: phone, hospitalRequirements: optText(300), notes: optText(500),
  patientName: optText(100),
});
export const outcomeInput = z.object({ claimId: z.string().min(1), outcome: z.enum(OUTCOMES), notes: optText(300) });
export const externalDonorInput = z.object({
  name: text(100), phone, bloodGroup: z.enum(BLOOD_GROUPS), source: z.enum(['PERSONAL', 'FRIEND', 'WHATSAPP_GROUP', 'REFERRAL', 'LOCAL_NETWORK']),
  willing: z.boolean(), available: z.boolean().default(true), futureConsent: z.boolean().default(false), notes: optText(300),
});
export const bloodBankContactInput = z.object({ bankId: z.string().min(1), response: text(300), availability: z.enum(['AVAILABLE', 'NOT_AVAILABLE', 'PENDING', 'UNKNOWN']), followUp: optText(300) });
export const bloodBankInput = z.object({ name: text(120), area: text(80), phone, notes: optText(300) });
export const campInput = z.object({ name: text(120), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), venue: text(120), bloodBank: optText(120), verifiedUnits: z.number().int().min(0).default(0) });

export const communityInput = z.object({ name: text(100), locality: text(100), families: z.number().int().min(0), children: z.number().int().min(0), lastSurveyDate: z.string().optional(), observations: optText(500) });
export const requirementInput = z.object({
  communityId: z.string().min(1), urgency: z.enum(URGENCY), requiredBy: z.string(), notes: optText(500),
  items: z.array(z.object({ category: z.enum(ITEM_CATEGORIES), size: z.enum(SIZES).default('NA'), quantity: z.number().int().min(1).max(100000) })).min(1).max(20),
});
export const inventoryInput = z.object({ category: z.enum(ITEM_CATEGORIES), size: z.enum(SIZES).default('NA'), condition: z.enum(['NEW', 'GOOD']).default('GOOD'), quantity: z.number().int().min(1).max(100000), reason: text(100) });
export const reserveInput = z.object({ requirementId: z.string().min(1), communityId: z.string().min(1), category: z.enum(ITEM_CATEGORIES), size: z.enum(SIZES).default('NA'), condition: z.enum(['NEW', 'GOOD']).default('GOOD'), quantity: z.number().int().min(1), assigneeId: z.string().optional() });

export const CSV_COLUMNS = ['name', 'phone', 'blood_group', 'donation_date', 'category', 'locality', 'consent'] as const;
