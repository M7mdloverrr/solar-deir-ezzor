"use client";
import { favStore, toggleId } from "@/lib/client/store";
import { useI18n } from "./I18nProvider";
import { IcHeart } from "./Icons";

export function FavButton({ id, withLabel = false }: { id: string; withLabel?: boolean }) {
  const { t } = useI18n();
  const on = favStore.use().includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t(on ? "p.removeFav" : "p.addFav")}
      onClick={() => toggleId(favStore, id)}
      className={withLabel ? `btn-ghost ${on ? "!text-danger" : ""}` : `grid h-8 w-8 place-items-center rounded-full bg-card/90 shadow ${on ? "text-danger" : "text-muted"}`}
    >
      <span className={on ? "[&_path]:fill-current" : ""}><IcHeart className="h-4 w-4" /></span>
      {withLabel && t(on ? "p.removeFav" : "p.addFav")}
    </button>
  );
}
