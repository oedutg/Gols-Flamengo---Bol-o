import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

const headers = { "Cache-Control": "private, no-store" }
let last: { url: string, until: number } | undefined

// The configured Telegram webhook is the source of truth for the bot's host.
// Only the fixed, public read path is used. Never forward credentials or redirects.
async function scheduleUrl() {
  if (last && last.until > Date.now()) return last.url
  let origin = process.env.FLAMENGO_BOT_ORIGIN
  if (!origin) {
    const token = process.env.TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN
    if (!token) throw Error()
    const r = await fetch("https://api.telegram.org/bot" + token + "/getWebhookInfo", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3500)
    })
    if (!r.ok) throw Error()
    const info = await r.json()
    if (!info.ok || !info.result?.url) throw Error()
    const hook = new URL(info.result.url)
    if (hook.pathname !== "/webhook/flamengo") throw Error()
    origin = hook.origin
  }
  const host = new URL(origin)
  if (host.protocol !== "https:" || host.port || host.username || host.password ||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(host.hostname)) throw Error()
  const url = host.origin + "/webhook/flamengo?public=agenda"
  last = {url, until: Date.now() + 300000}
  return url
}

export async function GET() {
  try {
    const r = await fetch(await scheduleUrl(), {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4500)
    })
    if (!r.ok) throw Error()
    const body = await r.json()
    if (body?.source !== "flamengo-agenda-v1" || !Array.isArray(body.games)) throw Error()
    const [first,...proximos] = body.games
    return NextResponse.json(first ? {...first, proximos} : null, { headers })
  } catch {
    last = undefined
    return NextResponse.json({ok:false},{status:503, headers})
  }
}
