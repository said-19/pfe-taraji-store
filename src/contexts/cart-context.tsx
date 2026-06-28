"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CartFlocage = {
  mode: "player" | "custom";
  name: string;
  number: string;
};

export type CartLine = {
  sku: string;
  title: string;
  qty: number;
  unitPrice: number;
  pathSlug: string;
  imageUrl?: string;
  size?: string;
  color?: string;
  flocage?: CartFlocage;
};

const STORAGE_KEY = "taraji_cart_v1";

type StoredCartV2 = {
  v: 2;
  lines: CartLine[];
};

function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const o = parsed as StoredCartV2 & { coupon?: unknown };
      if (o.v === 2 && Array.isArray(o.lines)) {
        return o.lines as CartLine[];
      }
    }
    if (Array.isArray(parsed)) {
      return parsed as CartLine[];
    }
  } catch {
    /* ignore */
  }
  return [];
}

export function cartLineKey(
  line: Pick<CartLine, "sku" | "size" | "color" | "flocage">,
): string {
  const f = line.flocage;
  const fk = f ? `${f.mode}:${f.number}:${f.name}` : "";
  return `${line.sku}|${line.size ?? ""}|${line.color ?? ""}|${fk}`;
}

type CartContextValue = {
  lines: CartLine[];
  ready: boolean;
  addLine: (input: Omit<CartLine, "qty"> & { qty?: number }) => void;
  setQty: (
    sku: string,
    size: string | undefined,
    color: string | undefined,
    qty: number,
    flocage?: CartFlocage,
  ) => void;
  removeLine: (
    sku: string,
    size?: string,
    color?: string,
    flocage?: CartFlocage,
  ) => void;
  clear: () => void;
  totalQty: number;
  subtotal: number;
};

const CartContext = createContext<CartContextValue | null>(null);

function persist(lines: CartLine[]) {
  const data: StoredCartV2 = { v: 2, lines };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(parseStoredCart(typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    persist(lines);
  }, [lines, ready]);

  const addLine = useCallback(
    (input: Omit<CartLine, "qty"> & { qty?: number }) => {
      const qty = Math.max(1, Math.floor(input.qty ?? 1));
      setLines((prev) => {
        const k = cartLineKey(input);
        const idx = prev.findIndex((l) => cartLineKey(l) === k);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + qty };
          return next;
        }
        return [...prev, { ...input, qty }];
      });
    },
    [],
  );

  const setQty = useCallback(
    (
      sku: string,
      size: string | undefined,
      color: string | undefined,
      qty: number,
      flocage?: CartFlocage,
    ) => {
      const q = Math.max(0, Math.floor(qty));
      setLines((prev) =>
        prev
          .map((l) =>
            cartLineKey(l) === cartLineKey({ sku, size, color, flocage })
              ? { ...l, qty: q }
              : l,
          )
          .filter((l) => l.qty > 0),
      );
    },
    [],
  );

  const removeLine = useCallback(
    (sku: string, size?: string, color?: string, flocage?: CartFlocage) => {
      setLines((prev) =>
        prev.filter((l) => cartLineKey(l) !== cartLineKey({ sku, size, color, flocage })),
      );
    },
    [],
  );

  const clear = useCallback(() => setLines([]), []);

  const totalQty = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines]);
  const subtotal = useMemo(
    () => Math.round(lines.reduce((s, l) => s + l.unitPrice * l.qty, 0) * 100) / 100,
    [lines],
  );

  const value = useMemo(
    () => ({
      lines,
      ready,
      addLine,
      setQty,
      removeLine,
      clear,
      totalQty,
      subtotal,
    }),
    [lines, ready, addLine, setQty, removeLine, clear, totalQty, subtotal],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart doit être utilisé sous CartProvider");
  return ctx;
}
