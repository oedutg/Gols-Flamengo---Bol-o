"use client";
import { useState } from "react";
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

function getTotalAcertos(player: RankingItem) {
  return (
    Number(player.total) ||
    (Array.isArray(player.acertos) ? player.acertos.length : 0)
  );
}

import { Avatar, Retry, SearchBox, useFeed } from "./interface";
import { ChevronDown, ChevronUp, RefreshCw, Trophy } from "lucide-react";
function parse(d: RankingApiResponse) {
  if (!Array.isArray(d?.ranking) || d.ok === false) throw Error();
  return [...d.ranking].sort(
    (a, b) =>
      (Number(b.pontos) || 0) - (Number(a.pontos) || 0) ||
      getTotalAcertos(b) - getTotalAcertos(a),
  );
}
function photo(r: RankingItem) {
  return getPlayerId(r)
    ? "/api/avatar?uid=" + encodeURIComponent(getPlayerId(r))
    : undefined;
}
function profile(r: RankingItem) {
  return getPlayerId(r)
    ? "/user/" + encodeURIComponent(getPlayerId(r))
    : undefined;
}
export default function RankingClient() {
  const { data, error, busy, refresh } = useFeed("/api/ranking", parse);
  const [podium, setPodium] = useState(true),
    [top, setTop] = useState(false),
    [query, setQuery] = useState(""),
    [limit, setLimit] = useState(30);
  const rows = data || [],
    search = query.trim().toLowerCase();
  const matches = rows
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r, i }) =>
        (!top || i < 10) &&
        (search.startsWith("#")
          ? search === "#" + (i + 1)
          : getName(r).toLowerCase().includes(search)),
    );
  return (
    <div className="standings-page">
      <section className="stand-head">
        <div className="stand-tools">
          <button
            disabled={!rows.length}
            aria-expanded={podium}
            onClick={() => setPodium(!podium)}
          >
            <Trophy size={17} /> Pódio{" "}
            {podium ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          <span>
            {data
              ? rows.length +
                " " +
                (rows.length === 1 ? "participante" : "participantes")
              : "Classificação geral"}
          </span>
          <button
            aria-label="Atualizar ranking"
            disabled={busy}
            onClick={refresh}
          >
            <RefreshCw size={17} />
          </button>
        </div>
        {busy && data && <p role="status">Atualizando classificação…</p>}
        {error && data && (
          <p role="alert">
            Falha ao atualizar. Mantivemos a última classificação disponível.
          </p>
        )}
        {podium && rows.length > 0 && (
          <div className="stand-podium">
            {rows.slice(0, 3).map((r, i) => (
              <a
                href={profile(r)}
                key={getPlayerId(r) || i}
                className="stand-player"
              >
                <div>
                  <Avatar src={photo(r)} name={getName(r)} />
                  <b>{i + 1}º</b>
                </div>
                <strong>{getName(r)}</strong>
                <span>{Number(r.pontos) || 0} pts</span>
              </a>
            ))}
          </div>
        )}
      </section>
      {rows.length ? (
        <>
          <div className="rank-segments">
            <button aria-pressed={!top} onClick={() => setTop(false)}>
              Todos
            </button>
            <button aria-pressed={top} onClick={() => setTop(true)}>
              Top 10
            </button>
          </div>
          <SearchBox
            label="Nome ou posição (#25)"
            value={query}
            change={(s) => {
              setQuery(s);
              setLimit(30);
            }}
          />
          <div className="stand-options">
            <span aria-live="polite">
              {matches.length
                ? Math.min(matches.length, limit) + " de " + matches.length
                : "Sem resultados"}
            </span>
          </div>
          {!!matches.length && (
            <div className="stand-list">
              <div className="stand-row">
                <span>Pos.</span>
                <span>Torcedor</span>
                <span>Pontos</span>
              </div>
              {matches.slice(0, limit).map(({ r, i }) => (
                <a
                  key={getPlayerId(r) || i}
                  href={profile(r)}
                  className="stand-row"
                >
                  <b>{i + 1}</b>
                  <div>
                    <Avatar src={photo(r)} name={getName(r)} />
                    <span>
                      {getName(r)}
                      <small>
                        {getTotalAcertos(r)}{" "}
                        {getTotalAcertos(r) === 1 ? "acerto" : "acertos"}
                      </small>
                    </span>
                  </div>
                  <b>{Number(r.pontos) || 0}</b>
                </a>
              ))}
            </div>
          )}
          {matches.length > limit && (
            <button className="action" onClick={() => setLimit((n) => n + 30)}>
              Mostrar mais <ChevronDown size={16} />
            </button>
          )}
        </>
      ) : (
        <div className="zero" role="status">
          <Trophy size={32} />
          <strong>
            {busy
              ? "Buscando classificação…"
              : error
                ? "Não foi possível consultar o ranking"
                : "Ainda não há participantes"}
          </strong>
          {error && <Retry refresh={refresh} busy={busy} />}
        </div>
      )}
    </div>
  );
}
