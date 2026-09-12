import { NextRequest } from "next/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

type RankingItem = {
  id?: string
  uid?: string
  nome?: string
  name?: string
  photo_file_id?: string
  photo_url?: string
}

type RankingResponse = {
  ok?: boolean
  ranking?: RankingItem[]
  data?: RankingItem[] | { ranking?: RankingItem[] }
}

const DEFAULT_RANKING_API = "https://lucky-bar-5077.futvert.workers.dev/api/ranking_api"

function getUserId(item: RankingItem) {
  return String(item.id || item.uid || "")
}

function getUserName(item?: RankingItem | null) {
  return item?.nome || item?.name || "Torcedor"
}

function getInitials(name: string) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("")

  return initials || "F"
}

function fallbackSvg(name: string) {
  const initials = getInitials(name)
  return `<svg width="240" height="240" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stop-color="#e50914"/><stop offset="100%" stop-color="#111111"/></linearGradient></defs>
  <rect width="240" height="240" rx="120" fill="url(#g)"/>
  <circle cx="120" cy="120" r="106" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="4"/>
  <text x="120" y="136" text-anchor="middle" font-size="70" font-weight="900" font-family="Arial, Helvetica, sans-serif" fill="#ffffff">${initials}</text>
</svg>`
}

function svgResponse(name: string) {
  return new Response(fallbackSvg(name), {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": "inline",
      "Cache-Control": "public, max-age=1800, s-maxage=1800",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

async function getRanking(): Promise<RankingItem[]> {
  const apiUrl = process.env.RANKING_API_URL || DEFAULT_RANKING_API

  try {
    const response = await fetch(apiUrl, { cache: "no-store" })
    if (!response.ok) return []

    const data: RankingResponse | RankingItem[] = await response.json()
    if (Array.isArray(data)) return data
    if (Array.isArray(data.ranking)) return data.ranking
    if (Array.isArray(data.data)) return data.data
    if (data.data && !Array.isArray(data.data) && Array.isArray(data.data.ranking)) return data.data.ranking
    return []
  } catch {
    return []
  }
}

async function serveImageStream(imageUrl: string) {
  try {
    const res = await fetch(imageUrl, {
      cache: "no-store",
      headers: { "User-Agent": "Mozilla/5.0" },
    })

    if (!res.ok) return null

    const contentType = res.headers.get("content-type") || "image/jpeg"
    if (!contentType.startsWith("image/")) return null

    return new Response(res.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "public, max-age=1800, s-maxage=1800",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch {
    return null
  }
}

async function telegramFileById(fileId: string, token: string) {
  if (!fileId || fileId.startsWith("http")) return null

  try {
    const fileResponse = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { cache: "no-store" }
    )
    if (!fileResponse.ok) return null

    const fileData = await fileResponse.json()
    if (!fileData?.ok || !fileData.result?.file_path) return null

    return serveImageStream(`https://api.telegram.org/file/bot${token}/${fileData.result.file_path}`)
  } catch {
    return null
  }
}

async function telegramProfileByUid(uid: string, token: string) {
  try {
    const photosResponse = await fetch(
      `https://api.telegram.org/bot${token}/getUserProfilePhotos?user_id=${encodeURIComponent(uid)}&limit=1`,
      { cache: "no-store" }
    )
    if (!photosResponse.ok) return null

    const photosData = await photosResponse.json()
    const sizes = photosData?.result?.photos?.[0] || []
    if (!photosData?.ok || sizes.length === 0) return null

    const largest = sizes[sizes.length - 1]
    if (!largest?.file_id) return null
    return telegramFileById(largest.file_id, token)
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  const token = process.env.TELEGRAM_TOKEN || process.env.TELEGRAM_BOT_TOKEN || ""
  const uid = request.nextUrl.searchParams.get("uid") || ""
  const directFileId = request.nextUrl.searchParams.get("file_id") || ""

  if (directFileId.startsWith("http")) {
    const directResponse = await serveImageStream(directFileId)
    if (directResponse) return directResponse
  }

  let fileId = directFileId
  let photoUrl = ""
  let name = "Torcedor"

  if (uid) {
    const ranking = await getRanking()
    const player = ranking.find((item) => getUserId(item) === uid)

    if (player) {
      name = getUserName(player)
      photoUrl = player.photo_url || ""
      const candidate = player.photo_file_id || ""
      if (candidate && !candidate.startsWith("http")) fileId = candidate
    }
  }

  if (photoUrl && photoUrl.startsWith("http") && !photoUrl.includes("dicebear")) {
    const response = await serveImageStream(photoUrl)
    if (response) return response
  }

  if (fileId && token) {
    const response = await telegramFileById(fileId, token)
    if (response) return response
  }

  if (uid && token) {
    const response = await telegramProfileByUid(uid, token)
    if (response) return response
  }

  return svgResponse(name)
}
