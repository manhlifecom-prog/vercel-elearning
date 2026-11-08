const LEGACY_PROJECT = 'yohoomcfkapthyztcyne';
const SHARED_PROJECT = 'osqfydttjcjdjiwiqzjl';

// The shared project contains several tenants. Never default it to public or
// accept an arbitrary schema from environment configuration.
export function elearningDatabaseSchema(url: string): 'public' | 'crm_thay_vinh' {
  const host = new URL(url).hostname;
  if (host === `${LEGACY_PROJECT}.supabase.co`) return 'public';
  if (host === `${SHARED_PROJECT}.supabase.co`) return 'crm_thay_vinh';
  throw new Error('Unknown Elearning database project.');
}
