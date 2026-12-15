import { Search } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { Card } from "@/features/catalog/types/catalog";
import { Notice } from "@/shared/components/notice";
import { useTitleSearch } from "@/features/catalog/hooks/use-title-search";
import { CatalogResults } from "@/features/catalog/components/catalog-results";
import { SearchKeyboard } from "@/features/catalog/components/search-keyboard";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function SearchScreen({
  api,
  profile,
  term,
  page,
  open,
}: {
  api: AuthenticatedClient;
  profile: Profile;
  term: string;
  page: number;
  open: (item: Card, term: string, page: number) => void;
}) {
  const t = useCopy();
  const { input, setInput, setComposing, committed, setCommitted, submit, append, clear } =
    useTitleSearch(term, page);
  return (
    <div className="px-[clamp(1.25rem,4vw,3.7rem)] py-[2.15rem] @container">
      <header className="mb-5 grid gap-2 border-b border-ui-line pb-5">
        <span className="block text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase">
          {t("Biblioteca Zynema", "Zynema library", "Biblioteca Zynema")}
        </span>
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
          className="min-w-0 rounded-[1rem] border border-ui-line bg-ui-panel p-[clamp(.65rem,1.6vw,1.1rem)]"
          aria-label={t("Escribir búsqueda", "Enter a search", "Digitar busca")}
        >
          <form className="mb-3 flex items-end gap-2" onSubmit={submit} role="search">
            <div className="min-w-0 flex-1">
              <label className="sr-only" htmlFor="search">
                {t(
                  "Título de película o serie",
                  "Movie or series title",
                  "Título de filme ou série",
                )}
              </label>
              <input
                className="min-h-10 w-full rounded-brand border border-ui-line bg-ui-control px-[.65rem] py-2 text-ui-ink placeholder:text-ui-muted text-sm"
                id="search"
                data-focus="search-input"
                type="search"
                maxLength={100}
                autoComplete="off"
                enterKeyHint="search"
                placeholder={t("Película o serie", "Movie or series", "Filme ou série")}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onCompositionStart={() => setComposing(true)}
                onCompositionEnd={(event) => {
                  setInput(event.currentTarget.value);
                  setComposing(false);
                }}
              />
            </div>
            <Button
              className="min-h-10! px-2.5!"
              type="submit"
              data-focus="submit-search"
              aria-label={t("Buscar", "Search", "Buscar")}
            >
              <Search size={19} aria-hidden="true" />
            </Button>
          </form>
          <SearchKeyboard
            onKey={append}
            onSpace={() => append(" ")}
            onDelete={() => setInput((value) => Array.from(value).slice(0, -1).join(""))}
            onClear={clear}
            hasText={input.length > 0}
          />
        </section>
        <section className="min-w-0" aria-labelledby="search-results-title">
          <h2 id="search-results-title" className="mb-1 text-[1.2rem] font-semibold tracking-tight">
            {t("Resultados", "Results", "Resultados")}
          </h2>
          {committed.term ? (
            <CatalogResults
              key={`${committed.term}:${committed.page}`}
              tab="search"
              api={api}
              profile={profile}
              page={committed.page}
              term={committed.term}
              open={(item) => open(item, committed.term, committed.page)}
              update={(page, term) => setCommitted({ page, term })}
            />
          ) : (
            <div className="grid min-h-[11rem] place-items-center rounded-[1rem] border border-dashed border-ui-line bg-ui-panel px-3 text-center">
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
