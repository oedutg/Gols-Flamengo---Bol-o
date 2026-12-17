"use client";
import { useState, useEffect, useMemo } from "react";
type RankingItem = {
  id: string;
  uid?: string;
  nome: string;
  name?: string;
  pontos: number | string;
  total?: number | string;
  acertos?: unknown[];
  photo_file_id?: string;
  photo_url?: string;
};

type RankingApiResponse = {
  ok?: boolean;
  ranking?: RankingItem[];
  error?: string;
};

function getPlayerId(player: RankingItem) {
  return String(player.id || player.uid || "");
}

function getName(player: RankingItem) {
  return player.nome || player.name || "Torcedor";
}

function getInitials(name: string) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return initials || "?";
}

function getTotalAcertos(player: RankingItem) {
  return (
    Number(player.total) ||
    (Array.isArray(player.acertos) ? player.acertos.length : 0)
  );
}

function Avatar({ player }: { player: RankingItem }) {
  const name = getName(player);
  const playerId = getPlayerId(player);
  const [failed, setFailed] = useState(false);
  const className = "avatar";

  if (playerId && !failed) {
    return (
      <img
        className={className}
        src={`/api/avatar?uid=${encodeURIComponent(playerId)}`}
        alt={`Foto de ${name}`}
        draggable={false}
        loading="lazy"
        onContextMenu={(event) => event.preventDefault()}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className="avatar fallback" aria-label={`Iniciais de ${name}`}>
      {getInitials(name)}
    </div>
  );
}

export default function RankingClient() {
  const [ranking, setRanking] = useState<RankingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"todos" | "top10">("todos");

  useEffect(() => {
    async function loadRanking() {
      try {
        const res = await fetch("/api/ranking", {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
        const data = (await res.json()) as RankingApiResponse;

        if (!res.ok || !Array.isArray(data.ranking)) {
          setError(data.error || "Não foi possível carregar o ranking.");
          setRanking([]);
          return;
        }

        setRanking(data.ranking);
      } catch {
        setError("Não foi possível carregar o ranking.");
        setRanking([]);
      } finally {
        setLoading(false);
      }
    }

    loadRanking();
  }, []);

  const sortedRanking = useMemo(() => {
    return [...ranking].sort((a, b) => {
      const pontosA = Number(a.pontos) || 0;
      const pontosB = Number(b.pontos) || 0;
      if (pontosB !== pontosA) return pontosB - pontosA;
      return getTotalAcertos(b) - getTotalAcertos(a);
    });
  }, [ranking]);

  const positions = useMemo(
    () => new Map(sortedRanking.map((player, i) => [player, i + 1] as const)),
    [sortedRanking],
  );
  const filteredRanking = useMemo(() => {
    const result =
      filterType === "top10" ? sortedRanking.slice(0, 10) : [...sortedRanking];
    const term = search.trim().toLowerCase();
    if (!term) return result;
    return result.filter((player) =>
      getName(player).toLowerCase().includes(term),
    );
  }, [sortedRanking, search, filterType]);

  return (
    <>
      <h2>Classificação geral</h2>
      {loading ? (
        <p role="status">Carregando ranking…</p>
      ) : error ? (
        <p role="alert">
          Ranking indisponível.{" "}
          <button onClick={() => location.reload()}>Tentar novamente</button>
        </p>
      ) : !ranking.length ? (
        <p>Ainda não há jogadores na classificação.</p>
      ) : (
        <>
          <div className="resumo">
            {[
              [ranking.length, "Jogadores"],
              [
                ranking.reduce((s, p) => s + Number(p.pontos || 0), 0),
                "Pontos",
              ],
              [ranking.reduce((s, p) => s + getTotalAcertos(p), 0), "Acertos"],
            ].map(([n, l]) => (
              <div key={l}>
                <strong>{n.toLocaleString("pt-BR")}</strong>
                {l}
              </div>
            ))}
          </div>
          <div className="filtros">
            <input
              type="search"
              aria-label="Buscar jogador"
              placeholder="Buscar jogador"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {(["todos", "top10"] as const).map((t) => (
              <button
                key={t}
                aria-pressed={filterType === t}
                onClick={() => setFilterType(t)}
              >
                {t === "todos" ? "Todos" : "Top 10"}
              </button>
            ))}
          </div>
          {!filteredRanking.length && <p>Nenhum jogador encontrado.</p>}
          {filteredRanking.map((player) => {
            const id = getPlayerId(player),
              pos = positions.get(player)!;
            const acertos = getTotalAcertos(player);
            return (
              <a
                className="linha"
                href={id ? "/user/" + encodeURIComponent(id) : undefined}
                key={id || pos}
              >
                <b>{pos}º</b>
                <Avatar player={player} />
                <div>
                  <strong>{getName(player)}</strong>
                  <small>
                    {acertos} {acertos === 1 ? "acerto" : "acertos"}
                  </small>
                </div>
                <strong>{Number(player.pontos) || 0} pts</strong>
              </a>
            );
          })}
        </>
      )}
    </>
  );
}
