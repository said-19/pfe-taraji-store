import { TarajiCtaLink } from "../../../components/taraji-cta-button";

type Props = {
  collectionSlug: string;
  collectionName: string;
  pointsMultiplier: number;
  prizeDescription: string;
};

export function MatchEventClientCards({
  collectionSlug,
  collectionName,
  pointsMultiplier,
  prizeDescription,
}: Props) {
  return (
    <>
      {prizeDescription.trim() ? (
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-xl" aria-hidden>
              🎁
            </span>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">Lots à gagner</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {prizeDescription}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="text-xl" aria-hidden>
            🔥
          </span>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-zinc-900">
              Collection « {collectionName} »
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              La collection est en ligne. Chaque achat éligible rapporte des points avec le
              multiplicateur {pointsMultiplier}x pendant la durée de l&apos;événement.
            </p>
            <TarajiCtaLink href={`/collection/${encodeURIComponent(collectionSlug)}`} className="mt-4">
              Voir la collection →
            </TarajiCtaLink>
          </div>
        </div>
      </section>
    </>
  );
}
