import { z } from 'zod';

const httpsUrlSchema = z
  .string()
  .url()
  .refine((val) => val.startsWith('https://'), {
    message: 'Official URL must use https://'
  });

export const StateSchema = z.object({
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  nameHi: z.string().min(2),
  nameEn: z.string().min(2),
  type: z.enum(['state', 'ut']),
  regionHi: z.string().min(2),
  capitalHi: z.string().min(2),
  officialPortalUrl: httpsUrlSchema,
  portalNameHi: z.string().min(3)
});

export const CategorySchema = z.object({
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  nameHi: z.string().min(2),
  shortNameHi: z.string().min(2),
  descriptionHi: z.string().min(10),
  image: z.string().startsWith('/images/'),
  accent: z.enum(['emerald', 'saffron', 'indigo'])
});

export const BenefitRowSchema = z.object({
  labelHi: z.string().min(2),
  valueHi: z.string().min(2)
});

export const FaqSchema = z.object({
  q: z.string().min(5),
  a: z.string().min(5)
});

export const BeneficiaryEnum = z.enum([
  'kisan',
  'mahila',
  'chhatra',
  'yuva',
  'varishth',
  'garib-parivar',
  'vyapari',
  'shramik'
]);

export const SchemeSchema = z.object({
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/),
  titleHi: z.string().min(5),
  shortTitleHi: z.string().min(3),
  summaryHi: z.string().min(15),
  category: z.string().min(2),
  stateSlug: z.string().min(2),
  beneficiaries: z.array(BeneficiaryEnum).min(1),
  status: z.enum(['active', 'upcoming', 'deadline-soon']),
  benefitHighlightHi: z.string().min(3),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lastVerifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  officialUrl: httpsUrlSchema,
  sourceNameHi: z.string().min(3),
  image: z.string().startsWith('/images/'),
  overviewHi: z.string().min(20),
  benefitsTable: z.array(BenefitRowSchema).min(1),
  eligibilityHi: z.array(z.string().min(3)).min(1),
  notEligibleHi: z.array(z.string().min(3)).min(1),
  documentsHi: z.array(z.string().min(2)).min(3),
  applyStepsHi: z.array(z.string().min(5)).min(3),
  faqs: z.array(FaqSchema).min(2),
  featured: z.boolean().default(false)
});

export const UpdateSchema = z.object({
  id: z.string().min(3),
  titleHi: z.string().min(5),
  summaryHi: z.string().min(10),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourceDomain: z.string().min(4),
  sourceUrl: httpsUrlSchema,
  category: z.string().min(2),
  stateSlug: z.string().min(2),
  schemeSlug: z.string().optional()
});
