import "./globals.css";
import { AppProvider } from "@/contexts/AppContext";
export const viewport = { themeColor: "#081b35" };
export const metadata = {
  description:
    "Organize eventos e divida despesas por pessoa, casal ou família.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Viaja Junto",
    statusBarStyle: "default",
  },
  icons: { apple: "/vj-180.png?v=horizonte1" },
  title: "Viaja Junto • Despesas compartilhadas",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
