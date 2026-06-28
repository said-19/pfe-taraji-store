import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

/**
 * Ancrer Turbopack sur ce dossier pour éviter que Next résolve les paquets
 * depuis un autre `package-lock.json` (ex. C:\\Users\\…\\package.json).
 */
const turbopackRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  /**
   * Évite ENOTEMPTY sur Windows : NextTypesPlugin écrit des fichiers sous
   * `.next/dev/types/app/...` puis tente parfois un rmdir sur des dossiers encore verrouillés.
   * Les types de routes (`routes.d.ts`, etc.) restent générés par le serveur de dev.
   */
  webpack: (config, { dev, isServer }) => {
    if (dev && isServer && Array.isArray(config.plugins)) {
      config.plugins = config.plugins.filter(
        (plugin: { constructor?: { name?: string } }) =>
          plugin?.constructor?.name !== "NextTypesPlugin",
      );
    }
    return config;
  },
  experimental: {
    strictRouteTypes: false,
  },
  allowedDevOrigins: [
    // Autoriser les hôtes LAN privés en dev (HMR/websocket cross-origin).
    "10.*.*.*",
    "192.168.*.*",
    "172.16.*.*",
    "172.17.*.*",
    "172.18.*.*",
    "172.19.*.*",
    "172.20.*.*",
    "172.21.*.*",
    "172.22.*.*",
    "172.23.*.*",
    "172.24.*.*",
    "172.25.*.*",
    "172.26.*.*",
    "172.27.*.*",
    "172.28.*.*",
    "172.29.*.*",
    "172.30.*.*",
    "172.31.*.*",
    "192.168.100.6",
    "192.168.1.199",
    "192.168.1.41",
    "10.56.19.1",
    "10.60.164.1",
    "10.124.110.1",
  ],
  turbopack: {
    root: turbopackRoot,
  },
  /** Images uploadées (Nest `/assets/uploads/...`) servies sans passer par `/api`. */
  async rewrites() {
    const backend =
      process.env.BACKEND_INTERNAL_URL?.replace(/\/$/, "") ??
      "http://127.0.0.1:3001";
    return [{ source: "/assets/:path*", destination: `${backend}/assets/:path*` }];
  },
};

export default nextConfig;
