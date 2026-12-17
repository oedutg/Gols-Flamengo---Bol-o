import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

const headers = { "Cache-Control": "private, no-store" }
const agenda = "https://vmi3592060.contaboserver.net/webhook/flamengo?public=agenda"

export async function GET() {
  try {
    const r = await fetch(agenda, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4500)
    })
    if (!r.ok) throw Error()
    const body = await r.json()
    if (body?.source !== "flamengo-agenda-v1" || !Array.isArray(body.games)) throw Error()
    const [first,...proximos] = body.games
    return NextResponse.json(first ? {...first, proximos} : null, { headers })
  } catch {
    return NextResponse.json({ok:false},{status:503, headers})
  }
}
