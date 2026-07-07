"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/auth-context";
import { aiChat, type AiProductCard, type ChatResponse } from "../lib/ai-api";
import { productImageSrc } from "../lib/products-api";

type ChatRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  products?: AiProductCard[];
  mode?: string;
};

const QUICK_PROMPTS_GUEST = [
  "Maillot domicile taille M",
  "Promos survêtements",
  "Délais de livraison",
  "Cadeau fan de l'EST",
];

const EMPTY_CATALOG_REPLY =
  "Aucun article ne correspond à votre recherche. Essayez un autre mot-clé, une catégorie ou un budget en TND.";

const FALLBACK_PRODUCT_REPLY =
  "Voici une sélection d'articles correspondant à votre recherche :";

const QUICK_PROMPTS_AUTH = [
  "Maillot domicile taille L",
  "Promos sur les survêtements",
  "Produits enfants ESS",
  "Accessoires moins de 50 TND",
];

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function ChatIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 10h8M8 14h5M12 3c-4.4 0-8 3.1-8 7 0 1.5.5 2.9 1.4 4.1L4 21l5.2-1.2c1 .5 2.1.8 3.2.8 4.4 0 8-3.1 8-7s-3.6-7-8.3-7z"
      />
    </svg>
  );
}

function ProductSuggestions({ products }: { products: AiProductCard[] }) {
  if (!products.length) return null;
  return (
    <ul className="space-y-2">
      {products.slice(0, 5).map((p) => {
        const img = p.imageUrl ? productImageSrc(p.imageUrl) : "";
        const href = `/p/${encodeURIComponent(p.pathSlug)}`;
        return (
          <li key={p.pathSlug || p.sku}>
            <Link
              href={href}
              className="flex gap-2.5 rounded-xl border border-zinc-200/90 bg-white/95 p-2.5 transition hover:border-[#d4af37]/50 hover:shadow-md"
            >
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                {img ? (
                  <Image
                    src={img}
                    alt=""
                    fill
                    sizes="56px"
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-[10px] text-zinc-400">
                    EST
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-900">
                  {p.title}
                </p>
                <p className="mt-0.5 text-xs font-bold text-[#9a7328]">
                  {p.price} {p.currency || "TND"}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  const hasProducts = Boolean(msg.products?.length);

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
          isUser
            ? "rounded-br-md bg-gradient-to-br from-[#1a1a1c] to-zinc-900 text-[#f5e6b8]"
            : "rounded-bl-md border border-zinc-200/80 bg-white text-zinc-800"
        }`}
      >
        {!isUser && hasProducts && msg.products ? (
          <>
            <p className="mb-2 whitespace-pre-wrap text-sm text-zinc-800">
              {msg.content?.trim() || FALLBACK_PRODUCT_REPLY}
            </p>
            <ProductSuggestions products={msg.products} />
          </>
        ) : (
          <p className="whitespace-pre-wrap">{msg.content}</p>
        )}
      </div>
    </div>
  );
}

export function TarajiChatWidget() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const welcomeText = user
    ? `Salut ${user.firstName || ""} ! Décrivez un produit, une catégorie ou un budget — je cherche dans le catalogue Taraji et vous propose les fiches les plus proches. Pour le suivi de commande, consultez votre espace client.`
    : "Bienvenue ! Indiquez ce que vous cherchez (article, taille, promo…) — je parcours le catalogue et affiche les produits correspondants. Connectez-vous pour gérer vos commandes.";
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: welcomeText.trim(),
    },
  ]);
  const quickPrompts = user ? QUICK_PROMPTS_AUTH : QUICK_PROMPTS_GUEST;
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const hidden = pathname.startsWith("/admin");

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    if (open) scrollToBottom();
  }, [open, messages, loading, scrollToBottom]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      setError(null);
      setInput("");
      const userMsg: ChatMessage = { id: newId(), role: "user", content: trimmed };
      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      const history = [...messages, userMsg]
        .filter((m) => m.id !== "welcome")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      try {
        const res: ChatResponse = await aiChat(trimmed, {
          history,
          userId: user?.id,
          email: user?.email,
        });
        setMessages((prev) => {
          const hasProducts = Boolean(res.products?.length);
          const hasReply = Boolean(res.reply?.trim());
          const content = hasReply
            ? res.reply!
            : hasProducts
              ? FALLBACK_PRODUCT_REPLY
              : EMPTY_CATALOG_REPLY;
          return [
            ...prev,
            {
              id: newId(),
              role: "assistant",
              content,
              products: res.products,
              mode: res.mode,
            },
          ];
        });
      } catch (e) {
        const msg =
          e instanceof Error
            ? e.message
            : "Impossible de joindre l'assistant. Vérifiez que le service IA (Flask) est démarré.";
        setError(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: "assistant",
            content:
              "Je n’ai pas pu traiter votre demande pour le moment. Reformulez avec un nom de produit ou une catégorie, ou parcourez le catalogue.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, messages, user],
  );

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length !== 1 || prev[0]?.id !== "welcome") return prev;
      return [{ ...prev[0], content: welcomeText.trim() }];
    });
  }, [welcomeText]);

  if (hidden) return null;

  return (
    <>
      <div
        className={`fixed bottom-24 right-4 z-[250] flex origin-bottom-right flex-col overflow-hidden rounded-2xl border border-[#d4af37]/30 bg-gradient-to-b from-zinc-950 via-zinc-900 to-black shadow-2xl shadow-black/50 transition-all duration-300 sm:right-6 ${
          open
            ? "pointer-events-auto scale-100 opacity-100"
            : "pointer-events-none scale-95 opacity-0"
        }`}
        style={{
          width: "min(100vw - 2rem, 400px)",
          height: "min(80vh, 560px)",
        }}
        aria-hidden={!open}
        role="dialog"
        aria-label="Assistant Taraji Store"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-[#d4af37]/25 bg-black/40 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d4af37]/15 ring-1 ring-[#d4af37]/40">
            <ChatIcon className="h-5 w-5 text-[#e8d5a3]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold tracking-wide text-[#f5e6b8]">
              Assistant Taraji
            </p>
            <p className="truncate text-[11px] text-zinc-400">
              Conseiller boutique EST · IA
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Fermer le chat"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4">
          {messages.map((m) => (
            <MessageBubble key={m.id} msg={m} />
          ))}
          {loading && (
            <p className="text-center text-xs text-zinc-500">
              <span className="inline-flex gap-1">
                <span className="animate-pulse">●</span>
                <span className="animate-pulse">●</span>
                <span className="animate-pulse">●</span>
              </span>{" "}
              Recherche dans le catalogue…
            </p>
          )}
        </div>

        {error && (
          <p className="shrink-0 border-t border-red-900/30 bg-red-950/40 px-3 py-2 text-center text-[11px] text-red-300">
            {error}
          </p>
        )}

        {!loading && messages.length <= 2 && (
          <div className="shrink-0 flex flex-wrap gap-1.5 border-t border-white/5 px-3 py-2">
            {quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-[#d4af37]/25 bg-[#d4af37]/10 px-2.5 py-1 text-[10px] font-medium text-[#e8d5a3] transition hover:bg-[#d4af37]/20"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <form
          className="shrink-0 border-t border-[#d4af37]/20 bg-black/50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
        >
          <div className="flex gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              rows={2}
              placeholder="Votre message…"
              disabled={loading}
              className="min-h-[44px] flex-1 resize-none rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#d4af37]/50 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/30 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#d4af37] to-[#9a7328] text-zinc-950 shadow-lg transition hover:brightness-110 disabled:opacity-40"
              aria-label="Envoyer"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M3.4 20.6l17.2-8.6L3.4 3.4l2.9 6.8 7.5 2.1-7.5 2.1-2.9 6.8z" />
              </svg>
            </button>
          </div>
        </form>
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`fixed bottom-5 right-4 z-[260] flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#d4af37]/50 bg-gradient-to-br from-zinc-900 via-black to-zinc-900 text-[#e8d5a3] shadow-[0_8px_32px_rgba(212,175,55,0.35)] transition hover:scale-105 hover:border-[#d4af37] hover:shadow-[0_12px_40px_rgba(212,175,55,0.45)] sm:right-6 ${
          open ? "ring-2 ring-[#d4af37]/60" : ""
        }`}
        aria-label={open ? "Fermer l'assistant Taraji" : "Ouvrir l'assistant Taraji"}
        aria-expanded={open}
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <>
            <ChatIcon className="h-7 w-7" />
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#b91c1c] text-[9px] font-bold text-white">
              IA
            </span>
          </>
        )}
      </button>
    </>
  );
}
