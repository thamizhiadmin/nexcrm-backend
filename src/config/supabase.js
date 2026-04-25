// src/config/supabase.js
// ─────────────────────────────────────────────────────────────
//  Supabase client setup
//  Uses the SERVICE ROLE key on the server (full DB access)
//  Uses the ANON key on the frontend (row-level security)
// ─────────────────────────────────────────────────────────────
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL        = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌  Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in .env');
  process.exit(1);
}

// Server-side client with full access (service role key)
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession:   false,
  },
});

// Test connection on startup
async function testConnection() {
  const { error } = await supabase.from('users').select('id').limit(1);
  if (error) {
    console.error('❌  Supabase connection failed:', error.message);
  } else {
    console.log('✅  Supabase connected successfully');
  }
}

module.exports = { supabase, testConnection };
