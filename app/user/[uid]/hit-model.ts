// Existing records contain unstructured text; only use exact, unambiguous parses.
export type Acerto = {
  confronto: string
  placar: string
  espnId?: string
  data?: string
  campeonato?: string
  logoCampeonatoUrl?: string
  timeCasa?: string
  timeFora?: string
  logoCasaUrl?: string
  logoForaUrl?: string
  placarCasa?: string
  placarFora?: string
  estado?: string
}

const clubs: Record<string, {name:string; logo?:string}> = {
  "flamengo": {"name":"Flamengo","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/819.png"},
  "gremio": {"name":"Grêmio","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/6273.png"},
  "bahia": {"name":"Bahia","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/9967.png"},
  "independiente del valle": {"name":"Independiente del Valle","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/17086.png"},
  "botafogo": {"name":"Botafogo","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/6086.png"},
  "fluminense": {"name":"Fluminense","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/3445.png"},
  "cusco fc": {"name":"Cusco FC","logo":"https://a.espncdn.com/i/teamlogos/soccer/500/11995.png"},
  "benfica": {name:"Benfica", logo:"https://a.espncdn.com/combiner/i?img=%2Fi%2Fteamlogos%2Fsoccer%2F500%2F20830.png"},
}
clubs["del valle"] = clubs["independiente del valle"]
clubs["cusco"] = clubs["cusco fc"]

function cleanTeam(value: string) {
  return value.replace(/\s+\d{1,2}(?:h\d{2}|:\d{2}|h)\s*$/i, "").trim()
}

export function club(value: string, logo?: string) {
  const key = value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()
  const known = clubs[key]
  return {name: known?.name || value, logo: logo || known?.logo}
}

function parseScore(value: string) {
  const match = value.trim().match(/^(\d{1,2})\s*[xX×:\-–]\s*(\d{1,2})$/)
  return match ? [String(Number(match[1])), String(Number(match[2]))] : undefined
}

export function presentHit(hit: Acerto) {
  const original = hit.confronto.trim()
  let line = original
  let inline: string[] | undefined
  const suffix = line.match(/\s*(?:→|=>)\s*(\d{1,2}\s*[xX×:\-–]\s*\d{1,2})\s*$/)
  if (suffix) {
    inline = parseScore(suffix[1])
    line = line.slice(0, suffix.index).trim()
  }
  const embedded = line.match(/^(.+?)\s+(\d{1,2}\s*[xX×:\-–]\s*\d{1,2})\s+(.+)$/)
  const separated = line.match(/^(.+?)\s+[xX×]\s+(.+)$/)
  if (embedded) {
    const embeddedScore = parseScore(embedded[2])
    if (inline && embeddedScore && inline.join() !== embeddedScore.join()) return null
    inline = embeddedScore
  }
  const explicit = parseScore(hit.placar)
  if (explicit && inline && explicit.join() !== inline.join()) return null
  const score = explicit || inline
  // Only show ESPN metadata when the bot provides an explicit event association.
  const linked = !!hit.espnId && /^\d+$/.test(hit.espnId)
  const official = linked && hit.estado === "post" && hit.placarCasa !== undefined && hit.placarFora !== undefined
    ? parseScore(hit.placarCasa + "x" + hit.placarFora) : undefined
  if (score && official && score.join() !== official.join()) return null
  const pair = embedded ? [embedded[1],embedded[3]] : separated ? [separated[1],separated[2]] : undefined
  const names = linked && hit.timeCasa && hit.timeFora ? [hit.timeCasa,hit.timeFora] : pair
  if (!names || !names.every(n => cleanTeam(n)) || !(score || official)) return null
  return {
    home: club(cleanTeam(names[0]), linked ? hit.logoCasaUrl : undefined),
    away: club(cleanTeam(names[1]), linked ? hit.logoForaUrl : undefined),
    score: (score || official)!,
    verified: !!official,
    competition: linked ? hit.campeonato : undefined,
    leagueLogo: linked ? hit.logoCampeonatoUrl : undefined,
    date: linked && hit.data && Number.isFinite(Date.parse(hit.data))
      ? new Intl.DateTimeFormat("pt-BR", {day:"2-digit",month:"short",year:"numeric",timeZone:"America/Sao_Paulo"}).format(new Date(hit.data)) : undefined,
  }
}
