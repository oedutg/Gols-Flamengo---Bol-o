"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  CalendarDays,
  Trophy,
  Bookmark,
  BookOpen,
  Menu,
  Sun,
  Moon,
  Send,
  Bot,
  MessageCircle,
  ThumbsUp,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  RefreshCw,
  Search,
  Star,
  CalendarClock,
  Clock,
  Radio,
  Info,
  Megaphone,
} from "lucide-react";
import {
  Avatar,
  MenuCard,
  MenuRow,
  SearchBox,
  Retry,
  useFeed,
} from "./interface";
import RankingClient from "./ranking-client";
import "./nacao.css";

const nav = [
  { id: "games", title: "Jogos", Icon: CalendarDays },
  { id: "ranking", title: "Ranking", Icon: Trophy },
  { id: "saved", title: "Salvos", Icon: Bookmark },
  { id: "como-participar", title: "Guia", Icon: BookOpen },
  { id: "more", title: "Mais", Icon: Menu },
] as const;
type Page = (typeof nav)[number]["id"];
const canal = "https://t.me/flamengo77",
  bot = "https://t.me/flamengogolsbot";
const zone = "America/Sao_Paulo";
const day = (ms: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(ms);
const hour = (ms: number) =>
  new Date(ms).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
  });
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
function readList(key: string): string[] {
  try {
    const v = JSON.parse(read(key) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
type Game = {
  timeCasa: string;
  timeFora: string;
  logoCasaUrl?: string;
  logoForaUrl?: string;
  logoCampeonatoUrl?: string;
  campeonato: string;
  rodada?: string;
  transmissao?: string;
  data: string;
  ms: number;
  id: string;
  espnId?: string;
  estado?: "pre" | "in" | "post" | "special";
  status?: string;
  placarCasa?: string;
  placarFora?: string;
  horarioDefinido?: boolean;
};
function fixtures(d: (Game & { proximos?: Game[] }) | null) {
  const result = new Map<string, Game>();
  for (const g of [d, ...(Array.isArray(d?.proximos) ? d.proximos : [])]) {
    if (!g?.timeCasa || !g.timeFora || !g.data) continue;
    const ms = Date.parse(
      /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(g.data)
        ? g.data.replace(" ", "T") + "-03:00"
        : g.data,
    );
    if (!Number.isFinite(ms)) continue;
    const id = g.espnId ? "espn:" + g.espnId : [ms, g.timeCasa, g.timeFora].join("|");
    result.set(id, {
      ...g,
      id,
      ms,
      campeonato: g.campeonato || "Outros jogos",
    });
  }
  return Array.from(result.values()).sort((a, b) => a.ms - b.ms);
}
function TelegramLinks({ guide }: { guide?: () => void }) {
  return (
    <MenuCard title="Telegram">
      <MenuRow
        title="Canal do Flamengo"
        description="@Flamengo77 · Postagens do bolão"
        icon={<Megaphone size={21} />}
        onClick={() => location.assign(canal)}
      />
      <MenuRow
        title="Flamengo Gols Bot"
        description="@flamengogolsbot"
        icon={<Bot size={21} />}
        onClick={() => location.assign(bot)}
      />
      {guide && (
        <MenuRow
          title="Como participar"
          icon={<Info size={21} />}
          onClick={guide}
        />
      )}
    </MenuCard>
  );
}
function Timer({ ms }: { ms: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const n = Math.ceil((ms - now) / 1000);
  return (
    <span>
      {n <= 0
        ? "Horário de início ultrapassado"
        : "Faltam " +
          (n >= 86400 ? Math.floor(n / 86400) + "d " : "") +
          [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
            .map((x) => String(x).padStart(2, "0"))
            .join(":")}
    </span>
  );
}
type Saved = {
  ids: string[];
  clubs: string[];
  save: (id: string) => void;
  star: (name: string) => void;
};
function Fixture({ g, saved }: { g: Game; saved: Saved }) {
  const [expanded, expand] = useState(false),
    favorite = saved.ids.includes(g.id);
  const toggle = () => expand(!expanded);
  const label = g.timeCasa + " × " + g.timeFora;
  const live = g.estado === "in";
  const final = g.estado === "post";
  const special = g.estado === "special";
  const timeLabel = live ? (g.status || "Ao vivo") : final ? "FIM" : special ? (g.status || "A confirmar") : g.horarioDefinido === false ? "A definir" : hour(g.ms);
  return (
    <article className="fixture" data-state={live ? "live" : final ? "final" : special ? "special" : "scheduled"}>
      <div className="fixture-topline">
        <div className="fixture-main">
          <button
            className="row-target"
            aria-label={label}
            aria-expanded={expanded}
            onClick={toggle}
          />
          <div className="fixture-time">
            <strong className={live ? "live" : undefined} aria-label={final ? "Finalizado" : live ? "Ao vivo: " + timeLabel : timeLabel}>{timeLabel}</strong>
            <small>
              {new Date(g.ms).toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                timeZone: zone,
              })}
            </small>
          </div>
          <div className="fixture-teams">
            {[g.timeCasa, g.timeFora].map((name, i) => {
              const chosen = saved.clubs.includes(name);
              const score = i ? g.placarFora : g.placarCasa;
              return (
                <div className="fixture-team-row" key={i}>
                  <Avatar src={i ? g.logoForaUrl : g.logoCasaUrl} team />
                  <span className="fixture-team-copy">
                    <span className="fixture-team-name">{name}</span>
                  </span>
                  <button
                    className="team-star"
                    aria-label={"Favoritar " + name}
                    aria-pressed={chosen}
                    onClick={() => saved.star(name)}
                  >
                    <Star size={16} fill={chosen ? "currentColor" : "none"} />
                  </button>
                  {score !== undefined && <b aria-label={name + ": " + score + " gols"}>{score}</b>}
                </div>
              );
            })}
          </div>
        </div>
        <button
          className="fixture-favorite"
          aria-label={favorite ? "Desmarcar partida" : "Marcar partida"}
          aria-pressed={favorite}
          onClick={() => saved.save(g.id)}
        >
          <Bookmark size={19} fill={favorite ? "currentColor" : "none"} />
        </button>
        <button
          className="fixture-toggle"
          aria-expanded={expanded}
          aria-label={"Detalhes de " + label}
          onClick={toggle}
        >
          <ChevronDown size={18} />
        </button>
      </div>
      {expanded && (
        <div className="fixture-extra">
          <div>
            <Clock size={16} />
            {live ? "Ao vivo · " + (g.status || "") : final || special ? g.status || "Finalizado" : g.horarioDefinido === false ? "Horário a definir" : <Timer ms={g.ms} />} · Brasília
          </div>
          {g.rodada && (
            <div>
              <Trophy size={16} />
              {g.rodada}
            </div>
          )}
          {g.transmissao && (
            <div>
              <Radio size={16} />
              {g.transmissao}
            </div>
          )}
          <a href={canal}>
            <Send size={16} />
            Abrir canal do bolão
            <ChevronRight size={16} />
          </a>
        </div>
      )}
    </article>
  );
}
function League({ items, saved }: { items: Game[]; saved: Saved }) {
  const [open, toggle] = useState(true);
  return (
    <section className="league">
      <button
        className="league-title"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {items[0].logoCampeonatoUrl ? (
          <Avatar src={items[0].logoCampeonatoUrl} team />
        ) : (
          <Trophy size={19} />
        )}
        <span className="league-copy">
          <span className="league-name">{items[0].campeonato}</span>
          <small>{items.length}</small>
        </span>
        <ChevronDown className="league-chevron" size={18} />
      </button>
      {open && (
        <div className="league-reveal">
          {items.map((g) => (
            <Fixture key={g.id} g={g} saved={saved} />
          ))}
        </div>
      )}
    </section>
  );
}
function Matches({
  savedTab,
  guide,
  active,
}: {
  savedTab: boolean;
  guide: () => void;
  active: boolean;
}) {
  const { data, busy, error, refresh } = useFeed("/api/proximo-jogo", fixtures, active);
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; }, [refresh]);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refreshRef.current();
    }, 60000);
    return () => clearInterval(id);
  }, [active]);
  const [now, tick] = useState(0),
    [selected, setSelected] = useState(""),
    [query, setQuery] = useState(""),
    [searchOpen, setSearchOpen] = useState(false);
  const [filter, setFilter] = useState(0),
    [ids, setIds] = useState<string[]>([]),
    [clubs, setClubs] = useState<string[]>([]);
  useEffect(() => {
    tick(Date.now());
    setIds(readList("fla.games"));
    setClubs(readList("fla.clubs"));
    const id = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);
  function alter(
    key: string,
    values: string[],
    value: string,
    set: (v: string[]) => void,
  ) {
    const next = values.includes(value)
      ? values.filter((v) => v !== value)
      : [...values, value].slice(-300);
    set(next);
    write(key, JSON.stringify(next));
  }
  const saved: Saved = {
    ids,
    clubs,
    save: (id) => alter("fla.games", ids, id, setIds),
    star: (name) => alter("fla.clubs", clubs, name, setClubs),
  };
  if (!now) return null;
  const games = data || [],
    today = day(now);
  const first = games.find((g) => g.ms >= now && g.estado === "pre");
  const last = games.filter((g) => g.ms <= now).at(-1);
  const hasToday = games.some((g) => day(g.ms) === today);
  const currentDay = selected || (hasToday ? today : first ? day(first.ms) : last ? day(last.ms) : today);
  const center = Date.parse(currentDay + "T12:00:00Z");
  const dateRail = [-2, -1, 0, 1, 2].map((n) => day(center + n * 86400000));
  const formattedDay = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(center);
  function setDay(d: string) {
    setSelected(d);
    setFilter(0);
  }
  const needle = query.trim().toLowerCase();
  const daily = games.filter(
    (g) =>
      day(g.ms) === currentDay &&
      [g.timeCasa, g.timeFora, g.campeonato]
        .join(" ")
        .toLowerCase()
        .includes(needle),
  );
  const favorite = (g: Game) =>
    ids.includes(g.id) ||
    clubs.includes(g.timeCasa) ||
    clubs.includes(g.timeFora);
  const lists = [
    daily,
    daily.filter((g) => g.estado === "pre" || (!g.estado && g.ms > now)),
    daily.filter((g) => g.estado === "in" || g.estado === "post" || (!g.estado && g.ms <= now)),
    daily.filter(favorite),
  ];
  const shown = savedTab ? games.filter(favorite) : lists[filter];
  const groups = new Map<string, Game[]>();
  for (const g of shown)
    groups.set(g.campeonato, [...(groups.get(g.campeonato) || []), g]);
  const next = games.find((g) => day(g.ms) > currentDay);
  const previous = games.filter((g) => day(g.ms) < currentDay).at(-1);
  return (
    <div className="matches">
      {!savedTab && (
        <>
          <section className="agenda" aria-label="Agenda de partidas">
            <div className="agenda-heading">
              <strong>{formattedDay}</strong>
              {currentDay !== today && (
                <button className="today-link" onClick={() => setDay(today)}>
                  Hoje
                </button>
              )}
              <button
                aria-label="Buscar partidas"
                aria-expanded={searchOpen}
                onClick={() => {
                  setSearchOpen(!searchOpen);
                  setQuery("");
                }}
              >
                {searchOpen ? <X size={19} /> : <Search size={19} />}
              </button>
              <button
                aria-label="Atualizar partidas"
                disabled={busy}
                onClick={refresh}
              >
                <RefreshCw size={17} />
              </button>
            </div>
            <div className="day-strip">
              <button
                aria-label="Dia anterior"
                onClick={() => setDay(dateRail[1])}
              >
                <ChevronLeft size={18} />
              </button>
              {dateRail.map((d) => {
                const date = new Date(d + "T12:00:00Z");
                return (
                  <button
                    key={d}
                    aria-label={date.toLocaleDateString("pt-BR", {
                      dateStyle: "full",
                      timeZone: "UTC",
                    })}
                    aria-pressed={d === currentDay}
                    onClick={() => {
                      setDay(d);
                    }}
                  >
                    <small>
                      {d === today
                        ? "Hoje"
                        : date
                            .toLocaleDateString("pt-BR", {
                              weekday: "short",
                              timeZone: "UTC",
                            })
                            .replace(".", "")}
                    </small>
                    <b>{date.getUTCDate()}</b>
                  </button>
                );
              })}
              <button
                aria-label="Próximo dia"
                onClick={() => setDay(dateRail[3])}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </section>
          {searchOpen && (
            <SearchBox
              value={query}
              change={setQuery}
              label="Buscar clube ou campeonato"
            />
          )}
          <div
            className="status-tabs"
            role="group"
            aria-label="Filtros de jogos"
          >
            {["Todos", "Próximos", "Iniciados", "Favoritos"].map((name, i) => (
              <button
                key={name}
                aria-pressed={filter === i}
                onClick={() => setFilter(i)}
              >
                <b>{busy && !data ? "–" : lists[i].length}</b>
                <span>{name}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="agenda-tools">
        <span>
          {shown.length} {shown.length === 1 ? "partida" : "partidas"}
        </span>
        {savedTab ? (
          <button onClick={refresh} disabled={busy}>
            <RefreshCw size={16} /> Atualizar
          </button>
        ) : (
          <>
            {next && shown.length > 0 ? (
              <button className="jump" onClick={() => setDay(day(next.ms))}>
                Próxima data
                <ChevronRight size={16} />
              </button>
            ) : (
              <>
                <Clock size={15} /> Horário de Brasília
              </>
            )}
          </>
        )}
      </div>
      {error && data && (
        <p className="notice" role="alert">
          Falha na atualização. Mantivemos a última agenda.
        </p>
      )}
      {Array.from(groups, ([league, items]) => (
        <League key={league} items={items} saved={saved} />
      ))}
      {!shown.length && (
        <div className="zero" role="status">
          {savedTab ? <Bookmark size={30} /> : <CalendarClock size={32} />}
          <strong>
            {busy
              ? "Buscando partidas…"
              : error && !data
                ? "Não foi possível consultar a agenda"
                : savedTab
                  ? "Nenhuma partida salva"
                  : needle || filter
                    ? "Nenhuma partida com esse filtro"
                    : !games.length
                      ? "Sem partidas para exibir"
                      : "Sem jogos nesta data"}
          </strong>
          {!busy &&
            (error && !data ? (
              <Retry busy={busy} refresh={refresh} />
            ) : savedTab ? (
              <p>
                Toque no marcador de uma partida ou na estrela de um clube para
                acompanhar os jogos aqui.
              </p>
            ) : needle || filter ? (
              <button
                onClick={() => {
                  setFilter(0);
                  setQuery("");
                }}
              >
                Limpar filtros
              </button>
            ) : next ? (
              <button onClick={() => setDay(day(next.ms))}>
                Próximo jogo ·{" "}
                {new Date(next.ms).toLocaleDateString("pt-BR", {
                  timeZone: zone,
                })}
              </button>
            ) : previous ? (
              <button onClick={() => setDay(day(previous.ms))}>
                Jogo anterior · {new Date(previous.ms).toLocaleDateString("pt-BR", {timeZone: zone})}
              </button>
            ) : (
              <p>A ESPN ainda não publicou partidas para esta data.</p>
            ))}
        </div>
      )}
      {savedTab && clubs.length > 0 && (
        <MenuCard title="Clubes favoritos">
          {clubs.map((c) => (
            <MenuRow
              key={c}
              title={c}
              description="Remover dos favoritos"
              icon={<Star size={20} fill="currentColor" />}
              onClick={() => saved.star(c)}
            />
          ))}
        </MenuCard>
      )}
      {!savedTab && <p className="notice">Agenda e resultados: ESPN · Palpites exclusivamente pelo bot no Telegram.</p>}
      {!savedTab && <TelegramLinks guide={guide} />}
    </div>
  );
}
export default function Home() {
  const [page, setPage] = useState<Page>("games"),
    [dark, setDark] = useState(false),
    [visited, setVisited] = useState(false);
  useEffect(() => {
    setDark(read("theme") === "dark");
    const route = () => {
      const target =
        nav.find((n) => n.id === location.hash.slice(1))?.id || "games";
      setPage(target);
      if (target === "ranking") setVisited(true);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    route();
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  function go(id: Page) {
    if (page === id) window.scrollTo({ top: 0, behavior: "instant" });
    else location.hash = id;
  }
  function toggleTheme() {
    write("theme", dark ? "light" : "dark");
    setDark(!dark);
  }
  const index = nav.findIndex((n) => n.id === page);
  return (
    <div className="arq-app" data-theme={dark ? "dark" : "light"}>
      <div className="app-shell" data-page={page}>
        <header className="top">
          <div>
            <div className="brand">
              <span className="brand-mark">
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="18"
                  aria-hidden="true"
                >
                  <path
                    fill="#e32840"
                    d="M5 2h19l-1 5H4zM3 10h19l-1 5H2zM1 18h19l-1 5H0z"
                  />
                </svg>
              </span>{" "}
              FLAMENGO GOLS <span className="beta">BOLÃO</span>
            </div>
            <h1>
              {page === "more"
                ? "Explorar"
                : page === "como-participar"
                  ? "Como participar"
                  : nav[index].title}
            </h1>
          </div>
          <div className="top-actions">
            <button aria-label="Alternar tema" onClick={toggleTheme}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              aria-label="Abrir canal no Telegram"
              onClick={() => location.assign(canal)}
            >
              <Send size={21} />
            </button>
            <button aria-label="Abrir bot" onClick={() => location.assign(bot)}>
              <span className="avatar">
                <Bot size={20} />
              </span>
            </button>
          </div>
        </header>
        <main>
          <div hidden={page !== "games" && page !== "saved"}>
            <Matches
              savedTab={page === "saved"}
              active={page === "games" || page === "saved"}
              guide={() => go("como-participar")}
            />
          </div>
          {visited && (
            <div hidden={page !== "ranking"}>
              <RankingClient />
            </div>
          )}
          {page === "como-participar" && (
            <div className="stack">
              <MenuCard title="Palpite pelo Telegram">
                <MenuRow
                  title="Abra o canal"
                  description="Encontre a publicação do bolão para a partida."
                  icon={<Megaphone size={21} />}
                  onClick={() => location.assign(canal)}
                />
                <MenuRow
                  title="Comente o placar"
                  description="Siga a ordem dos times na publicação. Por exemplo, 2 x 1."
                  icon={<MessageCircle size={21} />}
                  onClick={() => location.assign(canal)}
                />
                <MenuRow
                  title="Confira a confirmação"
                  description="O bot reage com 👍 ao seu comentário quando registra o palpite."
                  icon={<ThumbsUp size={21} />}
                  onClick={() => location.assign(canal)}
                />
              </MenuCard>
              <MenuCard title="Resultados">
                <MenuRow
                  title="Ver classificação"
                  description="Pontos e acertos dos torcedores"
                  icon={<Trophy size={21} />}
                  onClick={() => go("ranking")}
                />
              </MenuCard>
            </div>
          )}
          {page === "more" && (
            <div className="stack">
              <TelegramLinks guide={() => go("como-participar")} />
              <MenuCard title="Preferências">
                <MenuRow
                  title="Tema escuro"
                  checked={dark}
                  icon={<Moon size={21} />}
                  onClick={toggleTheme}
                />
                <MenuRow
                  title="Favoritos"
                  description="Jogos e clubes salvos neste aparelho"
                  icon={<Star size={21} />}
                  onClick={() => go("saved")}
                />
              </MenuCard>
            </div>
          )}
        </main>
        <nav
          className="dock"
          aria-label="Navegação principal"
          style={{ "--nav-index": index } as CSSProperties}
        >
          {nav.map(({ id, title, Icon }) => (
            <button
              key={id}
              aria-current={page === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <span>
                <Icon size={23} strokeWidth={page === id ? 2.5 : 1.8} />
              </span>
              <small>{title}</small>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
