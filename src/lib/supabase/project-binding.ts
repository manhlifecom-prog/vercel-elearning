const LEGACY_PROJECT = 'yohoomcfkapthyztcyne';
const SHARED_PROJECT = 'osqfydttjcjdjiwiqzjl';

type ElearningSchema = 'public' | 'crm_thay_vinh';

// Project mặc định giữ nguyên hành vi bản live.
const DEFAULT_PROJECTS: Record<string, ElearningSchema> = {
  [LEGACY_PROJECT]: 'public',
  [SHARED_PROJECT]: 'crm_thay_vinh',
};

// Thêm project khi chuyển giao (Supabase riêng của thầy) qua env
// SUPABASE_ALLOWED_PROJECT_REFS="ref" hoặc "ref:public,ref2:crm_thay_vinh" (mặc định schema public).
// Chỉ nhận ref hợp lệ và hai schema đã biết; không cho env ghi đè project mặc định.
export function allowedElearningProjects(raw = process.env.SUPABASE_ALLOWED_PROJECT_REFS): Record<string, ElearningSchema> {
  const projects: Record<string, ElearningSchema> = { ...DEFAULT_PROJECTS };
  for (const entry of (raw || '').split(',')) {
    const [ref, schema = 'public'] = entry.trim().split(':').map((part) => part.trim());
    if (!ref || !/^[a-z0-9]{20}$/.test(ref) || ref in DEFAULT_PROJECTS) continue;
    if (schema !== 'public' && schema !== 'crm_thay_vinh') continue;
    projects[ref] = schema;
  }
  return projects;
}

// The shared project contains several tenants. Never default it to public or
// accept an arbitrary schema from environment configuration.
export function elearningDatabaseSchema(url: string, allowedRefs = process.env.SUPABASE_ALLOWED_PROJECT_REFS): ElearningSchema {
  const host = new URL(url).hostname;
  const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(host);
  const schema = match ? allowedElearningProjects(allowedRefs)[match[1]] : undefined;
  if (schema) return schema;
  throw new Error('Unknown Elearning database project.');
}
