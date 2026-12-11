import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:single` gera um único index.html que abre direto do disco.
export default defineConfig(({ mode }) => {
  // Variáveis ausentes viram '' de forma estática: sem Supabase configurado, o bundle de demonstração
  // descarta o adaptador e o supabase-js inteiros (tree-shaking).
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Valores do .env.example copiados sem editar ou URL inválida não ligam o modo Supabase:
  // a loja abre em demonstração e o terminal avisa o motivo (em vez de ficar travada ou em branco).
  const url = (env.VITE_SUPABASE_URL ?? '').trim()
  const key = (env.VITE_SUPABASE_ANON_KEY ?? '').trim()
  let validUrl = false
  try { validUrl = /^https?:$/.test(new URL(url).protocol) } catch { /* inválida */ }
  const placeholder = /SEU-PROJETO|sua-chave/i.test(url + key)
  const remote = validUrl && key && !placeholder
  if ((url || key) && !remote) {
    console.warn('\n[loja-3d] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ausentes, inválidas ou ainda com o texto de exemplo: abrindo em modo demonstração.\n')
  }
  const values = { VITE_SUPABASE_URL: remote ? url : '', VITE_SUPABASE_ANON_KEY: remote ? key : '', VITE_MP_PUBLIC_KEY: (env.VITE_MP_PUBLIC_KEY ?? '').trim() }
  const fixed = Object.fromEntries(Object.entries(values).map(([name, value]) => [`import.meta.env.${name}`, JSON.stringify(value)]))
  return {
    base: mode === 'single' ? './' : '/',
    plugins: [react(), tailwindcss(), ...(mode === 'single' ? [viteSingleFile()] : [])],
    define: fixed,
    build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
  }
})
