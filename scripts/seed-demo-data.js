#!/usr/bin/env node
// Seeds (or refreshes) clearly labelled DEMO flood reports around Chattogram.
//
//   node scripts/seed-demo-data.js            create or refresh the demo reports
//   node scripts/seed-demo-data.js --remove   delete ONLY the demo reports (is_demo = true)
//
// Repeatable: demo rows have fixed IDs and are upserted, so running it again never duplicates
// them; it just moves their timestamps so they look current. Needs SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY in server/.env. Never run it against production data you care about.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDemoReports } from './lib/demoReports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Resolve dotenv and supabase-js from the server package, so this script works whether npm
// installed them in server/node_modules or hoisted them to the repository root.
const requireFromServer = createRequire(path.resolve(__dirname, '../server/package.json'));

export async function seedDemoReports(client, { now = new Date(), remove = false } = {}) {
  if (remove) {
    const { data, error } = await client.from('reports').delete().eq('is_demo', true).select('id');
    if (error) throw error;
    return { action: 'removed', count: data?.length ?? 0 };
  }
  const rows = buildDemoReports(now);
  const { data, error } = await client.from('reports').upsert(rows, { onConflict: 'id' }).select('id');
  if (error) throw error;
  return { action: 'upserted', count: data?.length ?? rows.length };
}

async function main() {
  const dotenv = requireFromServer('dotenv');
  const { createClient } = requireFromServer('@supabase/supabase-js');
  dotenv.config({ path: path.resolve(__dirname, '../server/.env'), quiet: true });
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !key || /^your-.*-here$/.test(url) || /^your-.*-here$/.test(key)) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Fill in server/.env first.');
    process.exit(1);
  }
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error('Refusing to seed demo data while NODE_ENV=production (add --force if you really mean it).');
    process.exit(1);
  }

  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  console.log(`Target project: ${new URL(url).host}`);
  const result = await seedDemoReports(client, { remove: process.argv.includes('--remove') });
  console.log(`Done: ${result.count} demo report(s) ${result.action}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('Seeding failed:', err?.message ?? err);
    process.exit(1);
  });
}
