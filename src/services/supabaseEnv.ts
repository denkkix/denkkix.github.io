/** Variáveis públicas do build. A chave anon é pública e protegida por RLS. */
export const supabaseEnabled = !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL ?? ''
export const supabaseAnonKey: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''
export const mercadoPagoPublicKey: string = import.meta.env.VITE_MP_PUBLIC_KEY ?? ''
