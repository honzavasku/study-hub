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
}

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
    code: null,
    name: "Provozní management",
    about: "Čeká na vzorový test a zápisky",
    color: "#9ccc65",
    href: null,
  },
  {
    id: "aj1",
    code: "2AJ211",
    name: "Angličtina pro ekonomická studia 1",
    about: "Lehčí angličtina, přijde po zkouškách",
    color: "#7aa7ff",
    href: null,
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
