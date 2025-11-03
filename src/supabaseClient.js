// src/supabaseClient.js

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://mlxxkzseymotmxbqmucz.supabase.co'   // ✅ from memory
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1seHhrenNleW1vdG14YnFtdWN6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTIzMzczNTAsImV4cCI6MjA2NzkxMzM1MH0.SegD-LiI1Y9LuX3wKDL1SrJQnR9mz_kpMNsVeBcE2-Q'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true, // ✅ so user stays logged in
    detectSessionInUrl: true // ✅ required for Auth redirects
  }
})
