import { Search } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { Card } from "@/features/catalog/types/catalog";
import { Notice } from "@/shared/components/notice";
import { useTitleSearch } from "@/features/catalog/hooks/use-title-search";
import { CatalogResults } from "@/features/catalog/components/catalog-results";
import { Brand } from "@/shared/components/brand";
import { SearchKeyboard } from "@/features/catalog/components/search-keyboard";
import { useCopy } from "@/features/settings/hooks/use-locales";

export function SearchScreen({
  api,
  profile,
  term,
  page,
  allResults,
  open,
}: {
  api: AuthenticatedClient;
  profile: Profile;
  term: string;
  page: number;
  allResults: boolean;
  open: (item: Card, term: string, page: number, allResults: boolean) => void;
}) {
  const t = useCopy();
  const { input, setInput, setComposing, committed, setCommitted, pending, submit, append, clear } =
    useTitleSearch(term, page, allResults);
  return (
    <div className="px-[clamp(1.25rem,4vw,3.7rem)] py-[2.15rem] @container">
      <header className="tv-surface-header mb-5 grid gap-2 rounded-2xl border border-ui-line px-4 py-5">
        <div className="flex items-center gap-2 text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase">
          <Brand compact />
          <span>{t("Biblioteca Zynema", "Zynema library", "Biblioteca Zynema")}</span>
        </div>
        <h1 className="text-[clamp(2.3rem,5.25vw,5rem)] leading-[.98] font-bold tracking-[-.06em] wrap-anywhere">
          {t("Buscar", "Search", "Buscar")}
        </h1>
        <p className="text-[.83rem] text-ui-muted">
          {t(
            "Escribe un título con el mando o con tu teclado.",
            "Enter a title with your remote or keyboard.",
            "Digite um título com o controle ou o teclado.",
          )}
        </p>
      </header>
      <div className="grid items-start gap-[clamp(1rem,3vw,2.4rem)] @min-[38rem]:grid-cols-[minmax(14rem,20rem)_minmax(0,1fr)]">
        <section
          className="min-w-0 rounded-[1rem] border border-ui-line tv-surface-panel p-[clamp(.65rem,1.6vw,1.1rem)]"
          aria-label={t("Escribir búsqueda", "Enter a search", "Digitar busca")}
        >
          <form
            className="mb-4 grid gap-2 border-b border-ui-line pb-4"
            onSubmit={submit}
            role="search"
          >
            <label className="text-[.8rem] font-semibold text-ui-accent" htmlFor="search">
              {t("Título de película o serie", "Movie or series title", "Título de filme ou série")}
            </label>
            <input
              className="min-h-12 w-full min-w-0 rounded-full border border-ui-input bg-ui-control px-3 py-2 text-sm text-ui-ink placeholder:text-ui-muted"
              id="search"
              data-focus="search-input"
              type="search"
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              placeholder={t("Escribe un título", "Enter a title", "Digite um título")}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={(event) => {
                setInput(event.currentTarget.value);
                setComposing(false);
              }}
            />
          </form>
          <SearchKeyboard
            onKey={append}
            onSpace={() => append(" ")}
            onDelete={() => setInput((value) => Array.from(value).slice(0, -1).join(""))}
            onClear={clear}
            hasText={input.length > 0}
          />
        </section>
        <section
          className="tv-surface-panel min-w-0 rounded-2xl border border-ui-line p-[clamp(.65rem,1.6vw,1.1rem)]"
          aria-labelledby="search-results-title"
        >
          <h2
            id="search-results-title"
            className="mb-3 border-b border-ui-line pb-2 text-[1.2rem] font-semibold tracking-tight"
          >
            {committed.allResults
              ? t("Resultados", "Results", "Resultados")
              : t("Posibles coincidencias", "Possible matches", "Possíveis resultados")}
          </h2>
          {committed.term ? (
            <CatalogResults
              key={`${committed.term}:${committed.page}`}
              tab="search"
              api={api}
              profile={profile}
              page={committed.page}
              term={committed.term}
              open={(item) => open(item, committed.term, committed.page, committed.allResults)}
              update={(page, term) => setCommitted({ page, term, allResults: true })}
              pending={pending}
              showAll={
                committed.allResults
                  ? undefined
                  : () => setCommitted({ ...committed, allResults: true })
              }
            />
          ) : pending ? (
            <p className="p-3 text-sm text-ui-muted">
              {t("Buscando coincidencias…", "Finding matches…", "Buscando resultados…")}
            </p>
          ) : (
            <div className="grid min-h-[11rem] content-center justify-items-center px-3 text-center">
              <div className="grid size-12 place-items-center rounded-full border border-ui-line bg-ui-selected text-ui-accent">
                <Search size={24} aria-hidden="true" />
              </div>
              <Notice
                title={t("Encuentra qué ver", "Find something to watch", "Encontre o que assistir")}
              >
                {t(
                  "Los resultados aparecerán aquí mientras escribes.",
                  "Results appear here as you type.",
                  "Os resultados aparecem aqui enquanto você digita.",
                )}
              </Notice>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
