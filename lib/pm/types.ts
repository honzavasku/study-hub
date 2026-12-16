/** Otázka: [body, zadání, SPRÁVNÁ odpověď, tři špatné, vysvětlení]. Možnosti se míchají až při zobrazení. */
export type Mc = [1 | 2, string, string, string, string, string, string];

export interface Topic {
  id: string;
  title: string;
  /** pojmy pro kartičky a tahák: [pojem, vysvětlení] */
  cards: [string, string][];
  mc: Mc[];
  /** otevřené otázky: [zadání, co má dobrá odpověď obsahovat] */
  open: [string, string[]][];
}
