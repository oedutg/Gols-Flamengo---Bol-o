import { createHmac, timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { createClient } from "@vercel/kv"

// 🚀 Força a rota a ser 100% dinâmica e desativa o cache do Next.js/Vercel no build
export const dynamic = 'force-dynamic'
export const revalidate = 0

// Conecta no banco usando qualquer variação de nome que a Vercel tenha gerado
const kv = createClient({
  url: process.env.KV_REST_API_URL || process.env.KV_URL || process.env.UPSTASH_REDIS_REST_URL || "",
  token: process.env.KV_REST_API_TOKEN || process.env.KV_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ""
})

// Configuração de headers para impedir que o navegador salve o estado antigo localmente
const cacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
  'Pragma': 'no-cache',
  'Expires': '0',
}

const key = "flamengo:agenda:bot:v1"

export async function GET() {
  try {
    const state = await kv.get<{ data: unknown }>(key)
    const schedule = state ? state.data : await kv.get("dados_config_bolao")
    return NextResponse.json(schedule ?? null, { headers: cacheHeaders })
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: cacheHeaders })
  }
}

// Only the Telegram backend signs snapshots. No browser password or session.
function verify(text: string, request: Request) {
  const secret = process.env.AGENDA_SYNC_SECRET || process.env.TELEGRAM_TOKEN
  const signature = request.headers.get("x-fla-signature") || ""
  if (!secret || !/^[a-f0-9]{64}$/.test(signature)) return false
  const expected = createHmac("sha256", secret).update("flamengo:agenda:v1\n" + text).digest()
  return timingSafeEqual(expected, Buffer.from(signature, "hex"))
}

function valid(g: Record<string,unknown>) {
  if (!g || typeof g !== "object") return false
  const fields = ["timeCasa","timeFora","data","campeonato","rodada","transmissao","logoCasaUrl","logoForaUrl","logoCampeonatoUrl"]
  return Object.keys(g).every(k => fields.includes(k) && typeof g[k] === "string" && String(g[k]).length <= 500)
    && Boolean(g.timeCasa && g.timeFora && g.campeonato)
    && typeof g.data === "string" && Number.isFinite(Date.parse(g.data))
    && fields.filter(k=>k.startsWith("logo")).every(k=>!g[k] || String(g[k]).startsWith("https://"))
}

export async function POST(request: Request) {
  if (!request.headers.has("x-fla-signature")) return new Response(null,{status:403})
  if (Number(request.headers.get("content-length") || 0) > 192000) return new Response(null,{status:413})
  const text = await request.text()
  if (text.length > 192000 || !verify(text,request)) return new Response(null,{status:403})
  let body
  try { body = JSON.parse(text) } catch { return new Response(null,{status:400}) }
  if (!Number.isSafeInteger(body?.sent) || Math.abs(Date.now()-body.sent)>120000 ||
      !Array.isArray(body.games) || body.games.length>60 || !body.games.every(valid))
    return new Response(null,{status:400})
  const [first,...proximos] = body.games
  const value = JSON.stringify({ sent: body.sent, data:first ? {...first,proximos} : null })
  try {
    const saved = await kv.eval(
      `local old = redis.call('GET', KEYS[1])
       if old and cjson.decode(old).sent >= tonumber(ARGV[1]) then return 0 end
       redis.call('SET', KEYS[1], ARGV[2])
       return 1`, [key], [String(body.sent),value])
    return NextResponse.json({ok:saved===1},{status:saved===1?200:409})
  } catch {
    return NextResponse.json({ok:false},{status:503})
  }
}
