import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Principy managementu 3MA103 – VŠE Study Hub",
  description: "Test nanečisto, procvičování témat, kartičky a tahák k 3MA103 Principy managementu.",
};

export default function PmLayout({ children }: LayoutProps<"/pm">) {
  return children;
}
