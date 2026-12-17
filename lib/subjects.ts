/** Předměty na rozcestníku. Každý má vlastní barvu; detailní paleta je v globals.css pod data-subject. */
export interface Subject {
  id: "aj" | "pm" | "prov" | "aj1" | "es";
  /** kód předmětu, jen pokud ho známe z Moodlu */
  code: string | null;
  name: string;
  about: string;
  color: string;
  /** null = předmět se teprve chystá */
  href: string | null;
  /** termín z IS VŠE (RRRR-MM-DD), pokud už ho známe */
  exam?: { date: string; label: string };
}

/** Termín písemky z managementu z IS VŠE. Dá se přepsat v Přehledu. */
export const PM_EXAM_DEFAULT = "2027-01-13";

export const SUBJECTS: Subject[] = [
  {
    id: "aj",
    code: "2AJ212",
    name: "Angličtina pro ekonomická studia 2",
    about: "Testy z Moodlu, poslech, slovíčka a příručka",
    color: "#23b5d3",
    href: "/aj",
  },
  {
    id: "pm",
    code: "3MA103",
    name: "Principy managementu",
    about: "Test nanečisto o 12 otázkách, procvičování témat a kartičky",
    color: "#a594f9",
    href: "/pm",
  },
  {
    id: "prov",
    code: "3MA112",
    name: "Provozní management",
    about: "Čeká na vzorový test a zápisky",
    color: "#9ccc65",
    href: null,
    exam: { date: "2027-01-11", label: "Zkouška" },
  },
  {
    id: "aj1",
    code: "2AJ211",
    name: "Angličtina pro ekonomická studia 1",
    about: "Zápočet už začátkem ledna, předmět se chystá",
    color: "#7aa7ff",
    href: null,
    exam: { date: "2027-01-05", label: "Zápočet" },
  },
  {
    id: "es",
    code: null,
    name: "Španělština",
    about: "Přijde později, i s poslechem",
    color: "#ffa94d",
    href: null,
  },
];
