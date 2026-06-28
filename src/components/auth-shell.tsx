import type { ReactNode } from "react";
import Image from "next/image";
import { homeGalleryImageSrc } from "../lib/site-api";

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Image latérale (CMS ou `/vitrine/slide-N.png`). */
  sideImage?: string;
};

function sideImageSrc(url: string): string {
  const u = url.trim();
  if (!u) return "";
  if (u.startsWith("/vitrine/")) return u;
  return homeGalleryImageSrc(u) || u;
}

export function AuthShell({
  title,
  subtitle,
  children,
  sideImage = "/vitrine/slide-2.png",
}: Props) {
  const src = sideImageSrc(sideImage);
  const useNativeImg = src.startsWith("/assets/") || /^https?:\/\//i.test(src);

  return (
    <div className="grid min-h-[calc(100vh-5rem)] lg:min-h-[calc(100vh-6rem)] lg:grid-cols-2">
      <div className="relative hidden min-h-[320px] lg:block">
        {src ? (
          useNativeImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <Image
              src={src}
              alt=""
              fill
              className="object-cover"
              sizes="50vw"
              priority
            />
          )
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-black/80" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-[#d4af37]">
            Espérance Sportive de Tunis
          </p>
          <p className="mt-3 font-serif text-2xl font-bold leading-tight md:text-3xl">
            Blood &amp; Gold — boutique officielle
          </p>
        </div>
      </div>
      <div className="flex flex-col justify-center bg-white px-4 py-12 sm:px-8 lg:px-12">
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{title}</h1>
          {subtitle ? <p className="mt-2 text-sm text-zinc-600">{subtitle}</p> : null}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
