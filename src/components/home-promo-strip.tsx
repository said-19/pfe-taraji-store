"use client";

type Props = {
  message: string;
};

export function HomePromoStrip({ message }: Props) {
  const safeMessage = message.trim();
  if (!safeMessage) return null;

  return (
    <div className="border-b border-zinc-800 bg-black">
      <div className="mx-auto max-w-7xl px-4 py-2.5">
        <p className="text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d4af37] md:text-sm">
          {safeMessage}
        </p>
      </div>
    </div>
  );
}
