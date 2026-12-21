"use client"

import {useState} from "react"
import {presentHit, type Acerto} from "./hit-model"
import styles from "./hit-history.module.css"

function Crest({name,logo}: {name:string;logo?:string}) {
  const [failed,setFailed] = useState(false)
  return logo && !failed ? <img className={styles.crest} src={logo} alt="" loading="lazy" onError={()=>setFailed(true)} /> :
    <span className={styles.initials} aria-hidden="true">{name.split(/\s+/).map(w=>w[0]).join("").slice(0,3).toUpperCase()}</span>
}

export default function HitHistory({hits,state,onRetry}: {
  hits: Acerto[]; state:"loading"|"ready"|"error"; onRetry:()=>void
}) {
  return (
    <section className={styles.history} aria-label="Histórico de acertos">
      <header className={styles.heading}>
        <div>
          <h2>Histórico de acertos</h2>
          <p>Placares exatos confirmados no bolão</p>
        </div>
        {state === "ready" && <span className={styles.count}>{hits.length} {hits.length === 1 ? "acerto" : "acertos"}</span>}
      </header>
      {state === "loading" ? <p className={styles.state} role="status">Carregando acertos…</p> :
        state === "error" ? <div className={styles.state} role="alert">
          Histórico indisponível no momento.
          <div><button type="button" className={styles.retry} onClick={onRetry}>Tentar novamente</button></div>
        </div> :
        !hits.length ? <p className={styles.state}>Nenhum placar exato registrado ainda.</p> :
        <div className={styles.list}>
          {hits.map((hit,i)=>{
            const match=presentHit(hit)
            return <article key={hit.espnId ? hit.espnId+"-"+i : i} className={styles.match}>
              {match ? <>
                {(match.competition || match.date) && <div className={styles.meta}>
                  <div className={styles.competition}>
                    {match.leagueLogo && <img src={match.leagueLogo} alt="" onError={e=>{e.currentTarget.style.display="none"}} loading="lazy" />}
                    <span>{match.competition}</span>
                  </div>
                  {match.date && <span className={styles.date}>{match.date}</span>}
                </div>}
                <div className={styles.teams}>
                  <div className={styles.team}>
                    <Crest key={match.home.logo || match.home.name} {...match.home}/>
                    <span className={styles.teamName}>{match.home.name}</span>
                  </div>
                  <div className={styles.scoreWrap}>
                    <div className={styles.score} aria-label={match.score.join(" a ")}>{match.score[0]}<span>×</span>{match.score[1]}</div>
                    <div className={styles.scoreLabel}>{match.verified ? "Resultado final" : "Placar cravado"}</div>
                  </div>
                  <div className={styles.team}>
                    <Crest key={match.away.logo || match.away.name} {...match.away}/>
                    <span className={styles.teamName}>{match.away.name}</span>
                  </div>
                </div>
              </> : <div className={styles.fallback}>
                <strong>{hit.placar || "Placar correto"}</strong><span>{hit.confronto || "Partida registrada"}</span>
              </div>}
              <div className={styles.footer}><span aria-hidden="true">✓</span> Acerto confirmado</div>
            </article>
          })}
        </div>}
    </section>
  )
}
