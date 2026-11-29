export const SUPABASE_URL = 'https://cotieesrewqeqnrkhvqv.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MCj5DsbGxSp4mj_8z2DNrA_dXp93Mxm';

export async function supabaseQuery(table, queryString = '') {
  const suffix = queryString ? `?${queryString}` : '';
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}${suffix}`, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Supabase error (${response.status}): ${errorText}`);
  }

  return response.json();
}
