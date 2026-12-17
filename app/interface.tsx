"use client";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
export function MenuCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="pn-section menu-card" aria-label={title}>
      <div className="pn-heading">
        <h3>{title}</h3>
      </div>
      <div className="menu-card-rows">{children}</div>
    </section>
  );
}
type RowProps = {
  title: string;
  description?: string;
  icon: ReactNode;
  onClick: () => void;
  count?: number;
  checked?: boolean;
  disabled?: boolean;
};
export function MenuRow({
  title,
  description,
  icon,
  onClick,
  count,
  checked,
  disabled,
}: RowProps) {
  const toggle = typeof checked === "boolean";
  return (
    <button
      type="button"
      className="menu-card-row"
      onClick={onClick}
      disabled={disabled}
      role={toggle ? "switch" : undefined}
      aria-checked={toggle ? checked : undefined}
    >
      <span className="menu-card-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="menu-card-copy">
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <span className="menu-card-end" aria-hidden="true">
        {toggle ? (
          <span className="menu-card-switch" data-on={checked}>
            <i />
          </span>
        ) : (
          <>
            {!!count && <b>{count > 99 ? "99+" : count}</b>}
            <ChevronRight size={17} />
          </>
        )}
      </span>
    </button>
  );
}

import { Shield, UserRound } from "lucide-react";
import { useState } from "react";
export function Avatar({
  src,
  name,
  team = false,
}: {
  src?: string;
  name?: string;
  team?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const safe =
    src?.startsWith("/api/avatar?uid=") ||
    (typeof src === "string" &&
      (/^https:\/\//i.test(src) ||
        /^\/media\/ranking\/avatar\/\d+\.jpg$/.test(src)));
  return (
    <span className={team ? "crest" : "avatar"}>
      {safe && failed !== src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
        />
      ) : team ? (
        <Shield size={20} />
      ) : name ? (
        <span>{name.trim().slice(0, 2).toUpperCase()}</span>
      ) : (
        <UserRound size={20} />
      )}
    </span>
  );
}

import { Search, X, RefreshCw } from "lucide-react";
import { useEffect } from "react";
export function SearchBox({
  value,
  change,
  label,
}: {
  value: string;
  change: (s: string) => void;
  label: string;
}) {
  return (
    <div className="search">
      <Search size={18} />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button aria-label="Limpar busca" onClick={() => change("")}>
          <X size={18} />
        </button>
      )}
    </div>
  );
}
export function useFeed<T>(
  url: string,
  parse: (data: any) => T,
  enabled = true,
) {
  const [data, setData] = useState<T>(),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(false),
    [revision, rev] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    setBusy(true);
    setError(false);
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return parse(await r.json());
      })
      .then((v) => {
        if (active) setData(v);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) setBusy(false);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, revision, parse, enabled]);
  return { data, busy, error, refresh: () => rev((n) => n + 1) };
}
export function Retry({
  refresh,
  busy,
}: {
  refresh: () => void;
  busy: boolean;
}) {
  return (
    <button className="retry-feed" disabled={busy} onClick={refresh}>
      <RefreshCw size={16} /> Tentar novamente
    </button>
  );
}
