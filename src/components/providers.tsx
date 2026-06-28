"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AuthProvider, useAuth } from "../contexts/auth-context";
import { CartProvider } from "../contexts/cart-context";
import { WishlistProvider } from "../contexts/wishlist-context";
import { CursorGlow } from "./cursor-glow";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { TarajiChatWidget } from "./taraji-chat-widget";

function ChatWidgetGate() {
  const pathname = usePathname();
  const { user } = useAuth();
  const hideForAdminRoute = pathname?.startsWith("/admin") ?? false;
  const hideForAdminUser = user?.role === "ADMIN";
  if (hideForAdminRoute || hideForAdminUser) return null;
  return <TarajiChatWidget />;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <WishlistProvider>
        <CartProvider>
          <CursorGlow />
          <div className="relative flex min-h-full min-w-0 flex-1 flex-col bg-[var(--surface-muted)]/80 text-zinc-900">
            <SiteHeader />
            <div className="min-w-0 flex-1">{children}</div>
            <SiteFooter />
            <ChatWidgetGate />
          </div>
        </CartProvider>
      </WishlistProvider>
    </AuthProvider>
  );
}

export default Providers;
