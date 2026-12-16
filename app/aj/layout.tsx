import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Angličtina 2AJ212 – VŠE Study Hub",
  description: "Testy, poslech, slovíčka a příručka k 2AJ212 Angličtina pro ekonomická studia 2 (B2).",
};

export default function AjLayout({ children }: LayoutProps<"/aj">) {
  return children;
}
