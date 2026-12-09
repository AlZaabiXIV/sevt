package com.sinistero.sevt.voicecompanion

/**
 * Public client configuration. The Supabase anon key is a public client key and
 * relies on row-level security; no service-role key or privileged secret is here.
 */
object Config {
    const val SUPABASE_URL = "https://hambdrilihbarknynxic.supabase.co"
    const val SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhbWJkcmlsaWhiYXJrbnlueGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzYwODcsImV4cCI6MjExMTU1MjA4N30.Gyiz82ZgRoS1GpSf_NPbDKVeoD2BdVVijv9bVx2lroE"
    const val APP_VERSION = "1.3.10"
    const val APP_BUILD = "14"
}
