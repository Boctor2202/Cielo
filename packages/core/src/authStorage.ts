/**
 * Where the website and the app keep the signed-in session. Supabase names it after the first label of the
 * project's address ("sb-<ref>-auth-token"); it is fixed here so that serving auth from auth.geardown.app (the
 * project's custom domain) keeps everyone signed in.
 */
export const AUTH_STORAGE_KEY = "sb-skfqdpqvjwkkyknhfcgn-auth-token";
