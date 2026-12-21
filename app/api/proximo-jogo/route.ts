import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

const teamId = "819"
const endpoint = "https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/819/schedule"
const headers = { "Cache-Control": "public, max-age=0, s-maxage=45, stale-while-revalidate=60" }

type Score = string | number | { value?: number; displayValue?: string }
type Team = { id?: string; displayName?: string; shortDisplayName?: string; logo?: string; logos?: { href?: string; rel?: string[] }[] }
type Competitor = { id?: string; team?: Team; homeAway?: string; score?: Score }
type Event = {
  id?: string; date?: string; timeValid?: boolean;
  league?: { id?: string; alternateId?: string; slug?: string; name?: string; shortName?: string; logos?: { href?: string; rel?: string[] }[] };
  competitions?: {
    date?: string; timeValid?: boolean; competitors?: Competitor[];
    status?: { displayClock?: string; type?: { name?: string; state?: string; detail?: string; description?: string; completed?: boolean } };
    broadcasts?: { names?: string[]; media?: { shortName?: string } }[];
    notes?: { type?: string; headline?: string }[];
  }[];
}

function secureLogo(value?: string) {
  return typeof value === "string" && value.startsWith("https://a.espncdn.com/") ? value : undefined
}

function crest(t?: Team) {
  return secureLogo(t?.logos?.find(l => l.rel?.includes("default"))?.href || t?.logos?.[0]?.href || t?.logo)
}

function leagueLogo(league?: Event["league"]) {
  if (!league) return undefined
  const official = secureLogo(league.logos?.find(l => l.rel?.includes("default"))?.href || league.logos?.[0]?.href)
  if (official) return official
  // ESPN's schedule supplies the alternate league ID used by its image CDN.
  if (league.slug === "bra.supercopa_do_brazil" || league.alternateId === "2412") {
    // Wikimedia Commons: CBF's Supercopa Rei competition mark (no ESPN logo).
    return "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Supercopa_Rei_logo_%282023%29.svg/250px-Supercopa_Rei_logo_%282023%29.svg.png"
  }
  const id = league.alternateId || league.id
  return id && /^\d+$/.test(id) ? "https://a.espncdn.com/i/leaguelogos/soccer/500/" + id + ".png" : undefined
}

function score(v?: Score) {
  const value = typeof v === "object" && v !== null ? (v.displayValue ?? v.value) : v
  return value !== undefined && value !== null && /^\d+$/.test(String(value)) ? String(value) : undefined
}

function normalize(e: Event) {
  const c = e.competitions?.[0]
  const home = c?.competitors?.find(t => t.homeAway === "home")
  const away = c?.competitors?.find(t => t.homeAway === "away")
  if (!c || !home?.team || !away?.team || !e.id || !/^\d+$/.test(e.id)) return null
  if (![home, away].some(t => String(t.team?.id ?? t.id) === teamId)) return null
  const data = c.date || e.date
  if (!data || !Number.isFinite(Date.parse(data))) return null
  const status = c.status?.type
  const state = status?.state === "in" ? "in" : status?.state === "post" ? "post" : "pre"
  const special = /POSTPONED|CANCELED|CANCELLED|SUSPENDED|ABANDONED|DELAYED/.test(status?.name || "")
  const showScore = state === "in" || (state === "post" && status?.completed === true && !special)
  const timeCasa = home.team.displayName || home.team.shortDisplayName
  const timeFora = away.team.displayName || away.team.shortDisplayName
  if (!timeCasa || !timeFora || !e.league?.name) return null
  return {
    espnId: e.id, data, timeCasa, timeFora,
    logoCasaUrl: crest(home.team), logoForaUrl: crest(away.team),
    campeonato: e.league.name,
    logoCampeonatoUrl: leagueLogo(e.league),
    horarioDefinido: e.timeValid !== false && c.timeValid !== false,
    estado: special ? "special" : state,
    status: special ? (status?.detail || status?.description || "A confirmar") :
      state === "in" ? (c.status?.displayClock || "Ao vivo") :
      state === "post" ? (status?.detail || "Finalizado") : undefined,
    placarCasa: showScore ? score(home.score) : undefined,
    placarFora: showScore ? score(away.score) : undefined,
    rodada: c.notes?.find(n => n.type === "event")?.headline,
    transmissao: Array.from(new Set((c.broadcasts || []).flatMap(b => b.names?.length ? b.names : b.media?.shortName ? [b.media.shortName] : []))).join(" · ") || undefined,
  }
}

async function season(year: number): Promise<Event[]> {
  const url = new URL(endpoint)
  url.search = new URLSearchParams({ season: String(year), lang: "pt", region: "br" }).toString()
  const r = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000) })
  if (!r.ok) throw Error("ESPN HTTP " + r.status)
  const d = await r.json()
  if (String(d?.team?.id) !== teamId || !Array.isArray(d?.events)) throw Error("Invalid ESPN schedule")
  return d.events
}

export async function GET(request: Request) {
  try {
    const [year, month] = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(new Date()).split("-").map(Number)
    const requested = new URL(request.url).searchParams.get("ano")
    if (requested !== null && (!/^\d{4}$/.test(requested) || Number(requested) < year - 3 || Number(requested) > year + 3)) {
      return NextResponse.json({ok:false, error:"Ano fora do intervalo disponível"}, {status:400, headers:{"Cache-Control":"no-store"}})
    }
    const years = [...new Set([...(month <= 3 ? [year - 1, year, year + 1] : [year, year + 1]), ...(requested ? [Number(requested)] : [])])]
    const events = (await Promise.all(years.map(season))).flat()
    const games = [...new Map(events.map(normalize).filter((g): g is NonNullable<ReturnType<typeof normalize>> => g !== null).map(g => [g.espnId, g])).values()]
      .sort((a,b) => Date.parse(a.data) - Date.parse(b.data))
    const [first, ...proximos] = games
    return NextResponse.json(first ? {...first, proximos, source: "espn"} : null, { headers })
  } catch (error) {
    console.warn("ESPN agenda indisponível", error instanceof Error ? error.message : "unknown")
    return NextResponse.json({ok:false}, {status:503, headers: {"Cache-Control":"no-store"}})
  }
}
