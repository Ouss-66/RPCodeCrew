import { nl, type Dictionary } from "./nl";
import { en } from "./en";
import type { Locale } from "@/types/database";

export type { Dictionary };

const dictionaries: Record<Locale, Dictionary> = { nl, en };

export function getDictionary(locale: Locale = "nl"): Dictionary {
  return dictionaries[locale] ?? dictionaries.nl;
}
