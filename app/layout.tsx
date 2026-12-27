import "@fontsource-variable/figtree";
import "./globals.css";
import "./details.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Mein Haus",
  description: "Solar, Batterie, Netz und Auto auf einen Blick",
  appleWebApp: { capable: true, title: "Mein Haus", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#1d2738", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="de"><body>{children}</body></html>;
}
