import Image from "next/image";

export function HomeTarajiDawlaTicker() {
  const items = Array.from({ length: 12 }).map((_, i) => (
    <span key={i} className="inline-flex items-center gap-4 px-6">
      <Image
        src="/images/logo-taraji-store.png"
        alt=""
        width={120}
        height={36}
        className="h-7 w-auto object-contain opacity-95 md:h-9"
      />
      <span className="whitespace-nowrap font-black uppercase tracking-[0.12em] text-white md:tracking-[0.18em]">
        TARAJI DAWLA
      </span>
    </span>
  ));
  return (
    <div
      className="relative overflow-hidden border-y border-[#d4af37]/18 bg-black py-3 shadow-[inset_0_1px_0_rgba(212,175,55,0.1),inset_0_-1px_0_rgba(255,255,255,0.04)] md:py-3.5"
      aria-hidden
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d4af37]/45 to-transparent"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
        aria-hidden
      />
      <div className="est-taraji-ticker-wrap overflow-hidden">
        <div className="est-taraji-ticker-track flex w-max items-center">
          <div className="flex shrink-0">{items}</div>
          <div className="flex shrink-0">{items}</div>
        </div>
      </div>
    </div>
  );
}
