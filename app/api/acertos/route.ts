import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"
const headers = {"Cache-Control":"no-store, private", "X-Robots-Tag":"noindex, nofollow, noarchive"}
const endpoint = "https://vmi3592060.contaboserver.net/webhook/flamengo"

export async function GET(request: Request) {
  const uid = new URL(request.url).searchParams.get("uid") || ""
  if (!/^[1-9][0-9]{0,15}$/.test(uid)) return NextResponse.json({ok:false}, {status:400, headers})
  try {
    const url = new URL(endpoint)
    url.search = new URLSearchParams({public:"acertos",uid}).toString()
    const r = await fetch(url, {cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)})
    if (!r.ok) return NextResponse.json({ok:false}, {status:r.status === 404 ? 404 : 502, headers})
    const d = await r.json()
    if (!d.ok || d.source !== "flamengo-acertos-v1" || !Array.isArray(d.acertos)) throw Error()
    const acertos = d.acertos.filter((a: unknown): a is {confronto:string;placar:string} => {
      if (!a || typeof a !== "object") return false
      const item = a as Record<string,unknown>
      return typeof item.confronto === "string" && typeof item.placar === "string"
    }).map((a: {confronto:string;placar:string}) => ({confronto:a.confronto,placar:a.placar}))
    return NextResponse.json({ok:true, acertos}, {headers})
  } catch {
    return NextResponse.json({ok:false}, {status:503, headers})
  }
}
