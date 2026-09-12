import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

interface RankingItem {
  id: string
  uid?: string
  nome?: string
  name?: string
  pontos: number | string
  total?: number | string
  acertos?: unknown[]
  photo_url?: string
  photo_file_id?: string
  posicao?: number
  [key: string]: unknown
}

const DEFAULT_RANKING_API_URL = "https://lucky-bar-5077.futvert.workers.dev/api/ranking_api"

export async function GET() {
  const apiUrl = process.env.RANKING_API_URL || DEFAULT_RANKING_API_URL

  try {
    const response = await fetch(apiUrl, { cache: "no-store" })
    const text = await response.text()

    let data: { ok?: boolean; ranking?: RankingItem[]; [key: string]: unknown }

    try {
      data = JSON.parse(text)
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: "A API não retornou JSON válido",
          status: response.status,
          preview: text.slice(0, 300),
          ranking: [],
        },
        { status: 502 }
      )
    }

    if (Array.isArray(data.ranking)) {
      data.ranking.sort((a, b) => {
        const pontosA = Number(a.pontos) || 0
        const pontosB = Number(b.pontos) || 0
        if (pontosB !== pontosA) return pontosB - pontosA

        const acertosA = Number(a.total) || (Array.isArray(a.acertos) ? a.acertos.length : 0)
        const acertosB = Number(b.total) || (Array.isArray(b.acertos) ? b.acertos.length : 0)
        return acertosB - acertosA
      })

      data.ranking = data.ranking.map((item, index) => ({
        ...item,
        posicao: index + 1,
      }))
    }

    return NextResponse.json(data, {
      status: response.ok ? 200 : response.status,
      headers: {
        "Cache-Control": "no-store, private",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    })
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Falha ao buscar ranking",
        ranking: [],
      },
      { status: 500 }
    )
  }
}
