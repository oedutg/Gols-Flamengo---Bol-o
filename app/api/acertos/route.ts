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
    const acertos = d.acertos.flatMap((value: unknown) => {
      if (!value || typeof value !== "object") return []
      const item = value as Record<string,unknown>
      if (typeof item.confronto !== "string" || typeof item.placar !== "string") return []
      const text = (key: string) => typeof item[key] === "string" ? (item[key] as string).trim().slice(0,200) || undefined : undefined
      const logo = (key: string) => {
        const url = text(key)
        return url?.startsWith("https://a.espncdn.com/") ? url : undefined
      }
      const goals = (key: string) => {
        const value = item[key]
        return (typeof value === "string" || typeof value === "number") && /^\d{1,2}$/.test(String(value)) ? String(value) : undefined
      }
      const espnId = text("espnId")
      const linked = espnId && /^\d{1,20}$/.test(espnId)
      const date = text("data")
      return [{
        confronto:item.confronto, placar:item.placar,
        ...(linked ? {
          espnId, data:date && Number.isFinite(Date.parse(date)) ? date : undefined,
          campeonato:text("campeonato"), logoCampeonatoUrl:logo("logoCampeonatoUrl"),
          timeCasa:text("timeCasa"), timeFora:text("timeFora"),
          logoCasaUrl:logo("logoCasaUrl"), logoForaUrl:logo("logoForaUrl"),
          estado:item.estado === "post" ? "post" : undefined,
          placarCasa:goals("placarCasa"), placarFora:goals("placarFora"),
        } : {}),
      }]
    })
    return NextResponse.json({ok:true, acertos}, {headers})
  } catch {
    return NextResponse.json({ok:false}, {status:503, headers})
  }
}
