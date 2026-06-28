"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";

type Notif = {
  _id: string;
  title: string;
  body: string;
  read?: boolean;
  createdAt?: string;
};

export function ClientNotificationsBell() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Notif[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => {
    void apiFetch<Notif[]>("/me/notifications")
      .then(setList)
      .catch(() => setList([]));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        title="Notifications"
        aria-expanded={open}
        onClick={() =>
          setOpen((o) => {
            const next = !o;
            if (next) void refresh();
            return next;
          })
        }
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/25 bg-black/30 text-[#e8d5a3] transition hover:border-[#d4af37]/50 hover:bg-[#d4af37]/10"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {(() => {
          const unread = list.filter((n) => !n.read).length;
          return unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b91c1c] px-0.5 text-[9px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null;
        })()}
      </button>
      {open ? (
        <div className="absolute right-0 top-[calc(100%+8px)] z-[80] w-[min(100vw-2rem,20rem)] rounded-xl border border-zinc-700 bg-[#0a0a0c] py-2 shadow-2xl">
          <div className="border-b border-white/10 px-3 py-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#d4af37]">Notifications</p>
          </div>
          <ul className="max-h-72 overflow-y-auto">
            {list.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-zinc-500">Aucune notification.</li>
            ) : (
              list.map((n) => (
                <li key={n._id} className="border-b border-white/[0.06] last:border-0">
                  <Link
                    href={`/compte/notifications/${encodeURIComponent(n._id)}`}
                    onClick={() => {
                      setOpen(false);
                      void refresh();
                    }}
                    className="block px-3 py-2.5 text-left transition hover:bg-white/[0.04]"
                  >
                    <p className={`text-sm font-semibold ${n.read ? "text-zinc-400" : "text-white"}`}>
                      {n.title}
                      {!n.read ? (
                        <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-[#d4af37]" aria-hidden />
                      ) : null}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">{n.body}</p>
                    {n.createdAt ? (
                      <p className="mt-1 text-[10px] text-zinc-600">
                        {new Date(n.createdAt).toLocaleString("fr-FR")}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))
            )}
          </ul>
          <div className="border-t border-white/10 px-3 py-2">
            <Link
              href="/compte/notifications"
              className="block text-center text-xs font-semibold text-[#d4af37] hover:underline"
              onClick={() => setOpen(false)}
            >
              Voir toutes les notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
