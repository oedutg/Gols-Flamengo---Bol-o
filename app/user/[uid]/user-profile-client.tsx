"use client"

import {useEffect, useState} from "react"
import {ArrowLeft, Trophy, Target, Medal, Moon, Sun, Share2, RefreshCw, UserRound, Check, Link2} from "lucide-react"
import {Avatar} from "../../interface"
import HitHistory from "./hit-history"
import type {Acerto} from "./hit-model"
import "../../nacao.css"
import styles from "./profile.module.css"

type RankingItem = {
  id: string; uid?: string; nome: string; name?: string;
  pontos: number; total: number;
}

function getName(player: RankingItem) {
  return player.nome || player.name || "Torcedor"
}

export default function UserProfileClient({uid}: {uid:string}) {
  const [dark,setDark] = useState(false)
  const [player,setPlayer] = useState<RankingItem|null>(null)
  const [rankingPosition,setRankingPosition] = useState<number|null>(null)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState(false)
  const [rankingRevision,setRankingRevision] = useState(0)
  const [acertos,setAcertos] = useState<Acerto[]>([])
  const [historyState,setHistoryState] = useState<"loading"|"ready"|"error">("loading")
  const [historyRevision,setHistoryRevision] = useState(0)
  const [shareState,setShareState] = useState<"idle"|"copied"|"error">("idle")

  useEffect(()=>{
    try {setDark(localStorage.getItem("theme")==="dark")}catch{}
  },[])

  useEffect(()=>{
    const controller=new AbortController()
    setLoading(true);setError(false);setPlayer(null);setRankingPosition(null)
    fetch("/api/ranking",{cache:"no-store",signal:controller.signal})
      .then(async res=>{if(!res.ok)throw Error();return res.json()})
      .then(data=>{
        if(controller.signal.aborted)return
        if(!Array.isArray(data?.ranking)||data.ok===false)throw Error()
        const rows=(data.ranking as RankingItem[]).slice().sort((a,b)=>
          (Number(b.pontos)||0)-(Number(a.pontos)||0)||
          (Number(b.total)||0)-(Number(a.total)||0))
        const index=rows.findIndex(item=>String(item.id||item.uid)===uid)
        if(index>=0){setPlayer(rows[index]);setRankingPosition(index+1)}
      })
      .catch(()=>{if(!controller.signal.aborted)setError(true)})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[uid,rankingRevision])

  useEffect(()=>{
    const controller=new AbortController()
    setHistoryState("loading");setAcertos([])
    fetch("/api/acertos?uid="+encodeURIComponent(uid),{cache:"no-store",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error();return r.json()})
      .then(d=>{
        if(!Array.isArray(d?.acertos)||!d.ok)throw Error()
        if(!controller.signal.aborted){setAcertos(d.acertos);setHistoryState("ready")}
      })
      .catch(()=>{if(!controller.signal.aborted)setHistoryState("error")})
    return ()=>controller.abort()
  },[uid,historyRevision])

  function toggleTheme(){
    const next=!dark
    setDark(next)
    try{localStorage.setItem("theme",next?"dark":"light")}catch{}
  }

  function refresh(){
    setRankingRevision(n=>n+1);setHistoryRevision(n=>n+1)
  }

  async function share(){
    setShareState("idle")
    try{
      const url=window.location.origin+"/user/"+encodeURIComponent(uid)
      if(navigator.share){
        await navigator.share({title:player?getName(player)+" · Flamengo Gols":"Perfil do bolão",url})
      }else{
        await navigator.clipboard.writeText(url)
        setShareState("copied")
      }
    }catch(e){
      if(!(e instanceof Error&&e.name==="AbortError"))setShareState("error")
    }
  }

  const position=rankingPosition
  const name=player?getName(player):""
  return (
    <div className={"arq-app "+styles.profile} data-theme={dark?"dark":"light"}>
      <div className={"app-shell "+styles.shell}>
        <header className={"top "+styles.header}>
          <a href="/#ranking" className={styles.back} aria-label="Voltar ao ranking" title="Voltar ao ranking"><ArrowLeft size={23}/></a>
          <div className={styles.headerCopy}>
            <div className="brand">
              <span className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="21" height="18"><path fill="#e32840" d="M5 2h19l-1 5H4zM3 10h19l-1 5H2zM1 18h19l-1 5H0z"/></svg>
              </span>
              FLAMENGO GOLS <span className="beta">BOLÃO</span>
            </div>
            <h1>Perfil</h1>
          </div>
          <div className={styles.actions}>
            <button type="button" aria-label={dark?"Ativar tema claro":"Ativar tema escuro"} title="Alternar tema" onClick={toggleTheme}>{dark?<Sun size={22}/>:<Moon size={22}/>}</button>
            <button type="button" aria-label="Compartilhar perfil" title="Compartilhar perfil" disabled={!player||loading} onClick={share}>{shareState==="copied"?<Check size={21}/>:<Share2 size={21}/>}</button>
          </div>
        </header>
        <main className={styles.content}>
          {shareState!=="idle" && <div className={styles.notice} role="status"><Link2 size={16}/>{shareState==="copied"?"Link do perfil copiado.":"Não foi possível compartilhar o perfil."}</div>}
          {loading ? <section className={styles.status} role="status"><RefreshCw size={25} className={styles.spin}/><strong>Carregando perfil</strong></section> :
            error ? <section className={styles.status} role="alert"><UserRound size={32}/><strong>Não foi possível carregar o perfil</strong><button onClick={refresh}><RefreshCw size={17}/> Tentar novamente</button></section> :
            !player ? <section className={styles.status}><UserRound size={32}/><strong>Participante não encontrado</strong><p>Esse jogador não está no ranking atual.</p><a href="/#ranking">Ver ranking</a></section> :
            <>
              <section className={styles.identity} aria-label="Resumo do participante">
                <div className={styles.identityMain}>
                  <div className={styles.portrait}>
                    <Avatar src={"/api/avatar?uid="+encodeURIComponent(uid)} name={name}/>
                  </div>
                  <div className={styles.person}>
                    <h2>{name}</h2>
                    <p>Participante do bolão</p>
                    {position===1 ? <span className={styles.leader}><Trophy size={14}/> Líder do ranking</span> :
                      position===2||position===3 ? <span className={styles.leader} data-rank={position}><Medal size={14}/> No pódio</span>:null}
                  </div>
                </div>
                <dl className={styles.stats}>
                  <div><dt><Trophy size={16}/> Pontos</dt><dd>{Number(player.pontos)||0}</dd></div>
                  <div><dt><Target size={16}/> Acertos</dt><dd>{Number(player.total)||0}</dd></div>
                  <div><dt><Medal size={16}/> Posição</dt><dd>{position?position+"º":"—"}</dd></div>
                </dl>
              </section>
              <div className={styles.rankingLink}>
                <a href="/#ranking"><Trophy size={18}/><span>Classificação geral</span><span aria-hidden="true">›</span></a>
                <button aria-label="Atualizar perfil" title="Atualizar perfil" onClick={refresh}><RefreshCw size={18}/></button>
              </div>
              <HitHistory hits={acertos} state={historyState} onRetry={()=>setHistoryRevision(n=>n+1)}/>
            </>}
        </main>
      </div>
    </div>
  )
}
