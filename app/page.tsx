"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import "./nacao.css";
import RankingClient from "./ranking-client";

type JogoFuturo = {
  timeCasa: string;
  logoCasaUrl: string;
  timeFora: string;
  logoForaUrl: string;
  data: string;
  campeonato: string;
  rodada: string;
  transmissao: string;
};

const canal = "https://t.me/flamengo77";
const zona = "America/Sao_Paulo";
function instante(data: string) {
  if (!data) return NaN;
  return Date.parse(
    /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(data)
      ? data.replace(" ", "T") + "-03:00"
      : data,
  );
}
function Escudo({ nome, url }: { nome: string; url: string }) {
  const [erro, setErro] = useState("");
  return url && erro !== url ? (
    <img alt="" src={url} onError={() => setErro(url)} />
  ) : (
    <b className="sigla">{nome.slice(0, 3).toUpperCase()}</b>
  );
}
function Partida({
  j,
  destaque = false,
}: {
  j: JogoFuturo;
  destaque?: boolean;
}) {
  const data = new Date(instante(j.data));
  const dia = data
    .toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: zona,
    })
    .replaceAll(".", "");
  const hora = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zona,
  });
  return (
    <article className={destaque ? "partida principal" : "partida"}>
      <div className="liga">
        {[j.campeonato, j.rodada].filter(Boolean).join(" · ")}
      </div>
      <div className="duelo">
        <div>
          {[
            [j.timeCasa, j.logoCasaUrl],
            [j.timeFora, j.logoForaUrl],
          ].map(([nome, url], i) => (
            <div className="clube" key={i}>
              <Escudo nome={nome} url={url} />
              {nome}
            </div>
          ))}
        </div>
        <time dateTime={data.toISOString()}>
          {dia}
          <strong>{hora}</strong>
        </time>
      </div>
      {j.transmissao && (
        <div className="tv">
          <Icone tipo="tv" />
          {j.transmissao}
        </div>
      )}
    </article>
  );
}
const paths = {
  tv: "M3 5h18v12H3z M8 21h8",
  jogos: "M3 5h18v16H3z M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2",
  ranking: "M3 21V10h6v11m0 0V4h6v17m0 0v-7h6v7H3",
  bot: "M21 3 3 11l7 3 8-8-6 9 6 5z",
  tema: "M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z",
  ajuda:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1",
};
function Icone({ tipo }: { tipo: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[tipo]} />
    </svg>
  );
}
function Agenda() {
  const [lista, setLista] = useState<JogoFuturo[] | null>(null);
  const [erro, setErro] = useState(false);
  const [tentativa, repetir] = useState(0);
  const [agora, tick] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let ativo = true;
    setErro(false);
    fetch("/api/proximo-jogo", { signal: controller.signal, cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!ativo) return;
        const jogos: JogoFuturo[] = [
          d,
          ...(Array.isArray(d?.proximos) ? d.proximos : []),
        ];
        tick(Date.now());
        setLista(
          jogos
            .filter(
              (j) =>
                j?.timeCasa && j.timeFora && Number.isFinite(instante(j.data)),
            )
            .sort((a, b) => instante(a.data) - instante(b.data)),
        );
      })
      .catch(() => {
        if (ativo) setErro(true);
      })
      .finally(() => clearTimeout(timeout));
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => {
      ativo = false;
      clearInterval(id);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [tentativa]);
  const [atual, ...resto] = (lista || []).filter(
    (j) => instante(j.data) > agora,
  );
  const seg = atual ? Math.ceil((instante(atual.data) - agora) / 1000) : 0;
  return (
    <>
      <section className="bloco">
        <h2>Próximo jogo</h2>
        {erro ? (
          <p role="alert">
            Agenda indisponível.{" "}
            <button onClick={() => repetir(tentativa + 1)}>
              Tentar novamente
            </button>
          </p>
        ) : !lista ? (
          <p role="status">Buscando jogos…</p>
        ) : atual ? (
          <>
            <Partida j={atual} destaque />
            <div className="prazo">
              Faltam {seg >= 86400 && Math.floor(seg / 86400) + "d "}
              {[
                Math.floor(seg / 3600) % 24,
                Math.floor(seg / 60) % 60,
                seg % 60,
              ]
                .map((n) => String(n).padStart(2, "0"))
                .join(":")}{" "}
              para a partida
            </div>
          </>
        ) : (
          <p>Nenhuma partida agendada. Confira as novidades no canal.</p>
        )}
        <a className="acao" href={canal}>
          <Icone tipo="bot" />
          Abrir canal no Telegram
        </a>
      </section>
      {resto.length > 0 && (
        <section className="bloco">
          <h2>Agenda</h2>
          {resto.map((j, i) => (
            <Partida j={j} key={i} />
          ))}
        </section>
      )}
      <small>Horários de Brasília</small>
    </>
  );
}
export default function Home() {
  const [dark, tema] = useState(false);
  const [aba, selecionar] = useState("jogos");
  useEffect(() => {
    try {
      tema(localStorage.getItem("theme") === "dark");
    } catch {}
    const acompanhar = () => {
      const visiveis = ["jogos", "como-participar", "ranking"].filter((id) => {
        const box = document.getElementById(id)?.getBoundingClientRect();
        return box && box.top <= 110 && box.bottom > 0;
      });
      if (visiveis.length)
        selecionar(
          visiveis.includes(location.hash.slice(1))
            ? location.hash.slice(1)
            : visiveis[0],
        );
    };
    acompanhar();
    window.addEventListener("scroll", acompanhar, { passive: true });
    window.addEventListener("resize", acompanhar);
    return () => {
      window.removeEventListener("scroll", acompanhar);
      window.removeEventListener("resize", acompanhar);
    };
  }, []);
  return (
    <div className={"nacao" + (dark ? " noite" : "")}>
      <header>
        <div className="barra">
          <h1>Flamengo Gols</h1>
          <span>Bolão da Nação</span>
          <button
            aria-label="Tema escuro"
            aria-pressed={dark}
            onClick={() => {
              tema(!dark);
              try {
                localStorage.setItem("theme", dark ? "light" : "dark");
              } catch {}
            }}
          >
            <Icone tipo="tema" />
          </button>
        </div>
      </header>
      <main>
        <div>
          <div id="jogos">
            <Agenda />
          </div>
          <section id="como-participar" className="bloco">
            <h2>Como participar</h2>
            <ol>
              <li>
                Abra a postagem do jogo no <a href={canal}>@Flamengo77</a>.
              </li>
              <li>
                Comente o placar na ordem dos times. Por exemplo, <b>2 x 1</b>.
              </li>
              <li>Confira se o bot reagiu com 👍 ao seu comentário.</li>
            </ol>
          </section>
        </div>
        <section id="ranking" className="bloco">
          <RankingClient />
        </section>
      </main>
      <footer>
        <a href="/admin">Administração</a>
      </footer>
      <nav aria-label="Navegação principal">
        {(
          [
            ["jogos", "Jogos", "jogos"],
            ["ajuda", "Como participar", "como-participar"],
            ["ranking", "Ranking", "ranking"],
            ["bot", "Bot", "https://t.me/flamengogolsbot"],
          ] as const
        ).map(([tipo, label, id]) => (
          <a
            key={id}
            href={tipo === "bot" ? id : "#" + id}
            aria-current={aba === id ? "location" : undefined}
            onClick={() => {
              if (tipo !== "bot") selecionar(id);
            }}
          >
            <Icone tipo={tipo} />
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
