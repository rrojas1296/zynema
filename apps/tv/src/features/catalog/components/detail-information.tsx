import { Users } from "lucide-react";
import type { Details } from "@/features/catalog/types/catalog";
import { readDetailMetadata } from "@/features/catalog/utils/detail-metadata";
import { useCopy, useLocales } from "@/features/settings/hooks/use-locales";
import { Artwork } from "@/shared/components/artwork";

export function DetailInformation({ item, origin }: { item: Details; origin: string }) {
  const t = useCopy();
  const { locale } = useLocales();
  const data = readDetailMetadata(item.metadata);
  const series = item.type === "SERIES";
  const date = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const timestamp = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(timestamp)
      ? new Intl.DateTimeFormat(locale, {
          year: "numeric",
          month: "long",
          day: "numeric",
          timeZone: "UTC",
        }).format(timestamp)
      : "";
  };
  const { status } = data;
  const statusLabels: Record<string, string> = {
    Released: t("Estrenada", "Released", "Lançado"),
    Ended: t("Finalizada", "Ended", "Encerrada"),
    "Returning Series": t("En emisión", "Returning series", "Em exibição"),
    Canceled: t("Cancelada", "Canceled", "Cancelada"),
    "In Production": t("En producción", "In production", "Em produção"),
  };
  const episodes = item.seasons.reduce((total, season) => total + season.episodes.length, 0);
  const facts: [string, string | number | false | null | undefined][] = [
    [t("Título original", "Original title", "Título original"), item.originalTitle || item.title],
    [
      series
        ? t("Primera emisión", "First aired", "Primeira exibição")
        : t("Estreno", "Release", "Estreia"),
      date(data.releaseDate) || item.year,
    ],
    [t("Última emisión", "Last aired", "Última exibição"), series && date(data.lastAirDate)],
    [
      t("Duración", "Runtime", "Duração"),
      data.runtime &&
        `${data.runtime} min${series ? t(" por episodio", " per episode", " por episódio") : ""}`,
    ],
    [t("Clasificación", "Content rating", "Classificação"), data.certification],
    [
      t("Estado", "Status", "Status"),
      Object.prototype.hasOwnProperty.call(statusLabels, status) ? statusLabels[status] : status,
    ],
    [t("Géneros", "Genres", "Gêneros"), item.genres.map(({ name }) => name).join(", ")],
    [t("Países", "Countries", "Países"), data.countries.join(", ")],
    [t("Estudios", "Studios", "Estúdios"), data.studios.join(", ")],
    [
      t("Canales y plataformas", "Networks and platforms", "Canais e plataformas"),
      series && data.networks.join(", "),
    ],
    [
      t("Episodios en tu biblioteca", "Episodes in your library", "Episódios na sua biblioteca"),
      series && episodes ? episodes.toLocaleString(locale) : null,
    ],
    [t("Votos", "Votes", "Votos"), data.voteCount?.toLocaleString(locale)],
  ];
  const jobLabels: Record<string, string> = {
    Director: t("Dirección", "Direction", "Direção"),
    Writer: t("Guion", "Writing", "Roteiro"),
    Screenplay: t("Guion", "Screenplay", "Roteiro"),
    Producer: t("Producción", "Production", "Produção"),
  };
  const jobs = new Map<string, Set<string>>();
  for (const { name, job } of data.crew) {
    if (!job) continue;
    const label = Object.prototype.hasOwnProperty.call(jobLabels, job) ? jobLabels[job] : job;
    const names = jobs.get(label) ?? new Set<string>();
    names.add(name);
    jobs.set(label, names);
  }
  const crew: [string, string][] = [...jobs].map(([label, names]) => [
    label,
    [...names].join(", "),
  ]);
  if (data.creators.length) {
    crew.unshift([
      t("Creación", "Created by", "Criação"),
      [...new Set(data.creators.map(({ name }) => name))].join(", "),
    ]);
  }

  return (
    <>
      <section
        aria-labelledby="detail-overview"
        className="min-w-0 border-b border-ui-line pt-3 pb-7"
      >
        <h2
          id="detail-overview"
          tabIndex={0}
          data-focus="info:overview"
          className="tv-focus-info mb-3 rounded-sm text-xl font-semibold tracking-tight"
        >
          {t("Sinopsis", "Synopsis", "Sinopse")}
        </h2>
        <div className="flex items-start gap-6">
          {item.poster && (
            <Artwork
              image={item.poster}
              origin={origin}
              className="aspect-[2/3] w-[clamp(6.5rem,11vw,10rem)] shrink-0 rounded-xl border border-ui-line"
            />
          )}
          <div className="grid min-w-0 flex-1 gap-4">
            <p className="max-w-[70ch] text-sm leading-relaxed text-ui-accent wrap-anywhere">
              {item.overview ||
                t(
                  "No hay sinopsis disponible.",
                  "No synopsis available.",
                  "Não há sinopse disponível.",
                )}
            </p>
            {crew.length > 0 && (
              <section aria-labelledby="detail-crew">
                <h3
                  id="detail-crew"
                  tabIndex={0}
                  data-focus="info:crew"
                  className="tv-focus-info mb-2 rounded-sm text-lg font-semibold tracking-tight"
                >
                  {t("Equipo", "Crew", "Equipe")}
                </h3>
                <CreditList entries={crew} />
              </section>
            )}
            <section aria-labelledby="detail-facts">
              <h3
                id="detail-facts"
                tabIndex={0}
                data-focus="info:facts"
                className="tv-focus-info mb-2 rounded-sm text-lg font-semibold tracking-tight"
              >
                {t("Ficha técnica", "Title information", "Ficha técnica")}
              </h3>
              <CreditList entries={facts} />
            </section>
          </div>
        </div>
      </section>
      {data.cast.length > 0 && (
        <section
          aria-labelledby="detail-cast"
          className="tv-cast-section min-w-0 border-b border-ui-line pt-1 pb-4"
        >
          <h2 id="detail-cast" className="mb-3 text-xl font-semibold tracking-tight">
            {t("Reparto", "Cast", "Elenco")}
          </h2>
          <ul
            role="list"
            aria-labelledby="detail-cast"
            tabIndex={0}
            data-focus="info:cast"
            className="tv-focus-info flex scroll-mt-12 gap-3 overflow-x-auto rounded-sm p-1 pb-3"
            onKeyDown={(event) => {
              const shelf = event.currentTarget;
              const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (
                (direction < 0 && shelf.scrollLeft > 0) ||
                (direction > 0 && shelf.scrollLeft + shelf.clientWidth < shelf.scrollWidth - 1)
              ) {
                event.preventDefault();
                shelf.scrollLeft +=
                  direction *
                  ((shelf.firstElementChild?.getBoundingClientRect().width ?? 112) + 12);
              }
            }}
          >
            {data.cast.map(({ name, character, photo }, index) => (
              <li key={index} className="w-[clamp(6.25rem,9vw,9rem)] shrink-0">
                <Artwork
                  image={photo || null}
                  origin={origin}
                  fallback={Users}
                  className="aspect-[2/3] rounded-xl border border-ui-line"
                />
                <p className="mt-2 text-sm font-semibold wrap-anywhere">{name}</p>
                {character && (
                  <p className="mt-1 text-xs leading-relaxed text-ui-muted wrap-anywhere">
                    {character}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function CreditList({
  entries,
}: {
  entries: [string, string | number | false | null | undefined][];
}) {
  return (
    <dl className="grid gap-x-5 gap-y-3 text-sm min-[740px]:grid-cols-2 min-[1150px]:grid-cols-3">
      {entries.map(([label, value]) =>
        value ? (
          <div key={label} className="min-w-0 wrap-anywhere">
            <dt className="text-xs text-ui-muted">{label}</dt>
            <dd className="mt-1 font-medium">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
