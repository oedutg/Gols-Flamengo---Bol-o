"use client"

import { useEffect, useMemo, useState } from "react"
import styles from "./ranking.module.css"

type RankingItem = {
  id: string
  uid?: string
  nome: string
  name?: string
  pontos: number | string
  total?: number | string
  acertos?: unknown[]
  photo_file_id?: string
}

type RankingApiResponse = {
  ok?: boolean
  ranking?: RankingItem[]
  error?: string
}

function getPlayerId(player: RankingItem) {
  return String(player.id || player.uid || "")
}

function getName(player: RankingItem) {
  return player.nome || player.name || "Torcedor"
}

function getInitials(name: string) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()

  return initials || "?"
}

function getMedal(index: number) {
  if (index === 0) return "🥇"
  if (index === 1) return "🥈"
  if (index === 2) return "🥉"
  return `#${index + 1}`
}

function getTotalAcertos(player: RankingItem) {
  return Number(player.total) || (Array.isArray(player.acertos) ? player.acertos.length : 0)
}

function Avatar({ player, podium = false }: { player: RankingItem; podium?: boolean }) {
  const name = getName(player)
  const [failed, setFailed] = useState(false)
  const className = `${styles.avatar} ${podium ? styles.podiumAvatar : styles.listAvatar}`

  if (player.photo_file_id && !failed) {
    return (
      <img
        className={className}
        src={`/api/avatar?file_id=${encodeURIComponent(player.photo_file_id)}`}
        alt={`Foto de ${name}`}
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <div className={`${styles.avatarFallback} ${podium ? styles.podiumAvatar : styles.listAvatar}`} aria-label={`Iniciais de ${name}`}>
      {getInitials(name)}
    </div>
  )
}

export default function RankingClient() {
  const [ranking, setRanking] = useState<RankingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [filterType, setFilterType] = useState<"todos" | "top10">("todos")

  useEffect(() => {
    async function loadRanking() {
      try {
        const res = await fetch("/api/ranking", { cache: "no-store" })
        const data = (await res.json()) as RankingApiResponse

        if (!res.ok || !Array.isArray(data.ranking)) {
          setError(data.error || "Não foi possível carregar o ranking.")
          setRanking([])
          return
        }

        setRanking(data.ranking)
      } catch {
        setError("Não foi possível carregar o ranking.")
        setRanking([])
      } finally {
        setLoading(false)
      }
    }

    loadRanking()
  }, [])

  const sortedRanking = useMemo(() => {
    return [...ranking].sort((a, b) => {
      const pontosA = Number(a.pontos) || 0
      const pontosB = Number(b.pontos) || 0
      if (pontosB !== pontosA) return pontosB - pontosA
      return getTotalAcertos(b) - getTotalAcertos(a)
    })
  }, [ranking])

  const filteredRanking = useMemo(() => {
    let result = filterType === "top10" ? sortedRanking.slice(0, 10) : [...sortedRanking]
    const term = search.trim().toLowerCase()
    if (!term) return result
    return result.filter((player) => getName(player).toLowerCase().includes(term))
  }, [sortedRanking, search, filterType])

  const topThree = sortedRanking.slice(0, 3)
  const totalJogadores = sortedRanking.length
  const pontosSomados = sortedRanking.reduce((sum, item) => sum + (Number(item.pontos) || 0), 0)
  const acertosRegistrados = sortedRanking.reduce((sum, item) => sum + getTotalAcertos(item), 0)
  const lider = sortedRanking[0] ? getName(sortedRanking[0]) : "—"

  return (
    <div className={styles.root}>
      <button className={styles.menuButton} onClick={() => setIsSidebarOpen(true)} aria-label="Abrir menu">
        ☰
      </button>

      {isSidebarOpen && (
        <div className={styles.overlay} onClick={() => setIsSidebarOpen(false)}>
          <aside className={styles.sidebar} onClick={(event) => event.stopPropagation()}>
            <div className={styles.sidebarHeader}>
              <strong>Navegação</strong>
              <button className={styles.closeButton} onClick={() => setIsSidebarOpen(false)} aria-label="Fechar menu">✕</button>
            </div>
            <nav className={styles.nav}>
              <a href="/">🏠 Tela Inicial</a>
              <a href="https://t.me/flamengogolsbot" target="_blank" rel="noreferrer">🤖 Bot do Telegram</a>
              <a href="https://t.me/flamengo77" target="_blank" rel="noreferrer">📢 Canal Oficial</a>
              <a href="/admin">🛠️ Painel Admin</a>
            </nav>
          </aside>
        </div>
      )}

      <section className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={styles.statIcon}>👥</span>
          <strong className={styles.statNumber}>{totalJogadores}</strong>
          <span className={styles.statLabel}>Jogadores</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon}>🏆</span>
          <strong className={styles.statNumber}>{pontosSomados}</strong>
          <span className={styles.statLabel}>Pontos</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon}>🎯</span>
          <strong className={styles.statNumber}>{acertosRegistrados}</strong>
          <span className={styles.statLabel}>Acertos</span>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div className={styles.titleArea}>
            <h2 className={styles.sectionTitle}>Classificação</h2>
            <p className={styles.leader}>Líder atual: <strong>{lider}</strong></p>
          </div>
          <span className={styles.liveBadge}>● Ao vivo</span>
        </div>

        {topThree.length > 0 && (
          <div className={styles.podium}>
            {topThree.map((player, index) => {
              const playerId = getPlayerId(player)
              return (
                <a key={playerId} href={`/user/${playerId}`} className={styles.podiumCard}>
                  <span className={styles.medal}>{getMedal(index)}</span>
                  <Avatar player={player} podium />
                  <strong className={styles.podiumName}>{getName(player)}</strong>
                  <span className={styles.podiumPoints}>{Number(player.pontos) || 0} pts</span>
                </a>
              )
            })}
          </div>
        )}

        <div className={styles.filters}>
          <button
            className={`${styles.filterButton} ${filterType === "todos" ? styles.filterButtonActive : ""}`}
            onClick={() => setFilterType("todos")}
          >
            📋 Todos
          </button>
          <button
            className={`${styles.filterButton} ${filterType === "top10" ? styles.filterButtonActive : ""}`}
            onClick={() => setFilterType("top10")}
          >
            🔥 Top 10
          </button>
        </div>

        <div className={styles.searchBox}>
          <span className={styles.searchIcon}>🔎</span>
          <input
            className={styles.searchInput}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar jogador..."
            aria-label="Buscar jogador"
          />
        </div>

        <div className={styles.list}>
          {loading ? (
            <div className={styles.empty}><strong>Carregando ranking...</strong></div>
          ) : error ? (
            <div className={styles.empty}><strong>Erro ao carregar ranking</strong><p>{error}</p></div>
          ) : filteredRanking.length === 0 ? (
            <div className={styles.empty}><strong>Nenhum jogador encontrado</strong><p>Tente buscar por outro nome.</p></div>
          ) : (
            filteredRanking.map((player) => {
              const playerId = getPlayerId(player)
              const realIndex = sortedRanking.findIndex((item) => getPlayerId(item) === playerId)
              return (
                <a key={playerId} href={`/user/${playerId}`} className={styles.playerRow}>
                  <span className={styles.position}>{getMedal(realIndex)}</span>
                  <Avatar player={player} />
                  <div className={styles.playerInfo}>
                    <strong className={styles.playerName}>{getName(player)}</strong>
                    <span className={styles.playerHint}>Toque para ver acertos</span>
                  </div>
                  <div className={styles.scoreBox}>
                    <strong className={styles.scoreNumber}>{Number(player.pontos) || 0}</strong>
                    <span className={styles.scoreText}>pts</span>
                  </div>
                </a>
              )
            })
          )}
        </div>
      </section>
    </div>
  )
}
