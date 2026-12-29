import "./globals.css";
import { AppProvider } from "@/contexts/AppContext";
export const viewport = { themeColor: "#081728" };
export const metadata = {
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Viaja Junto",
    statusBarStyle: "default",
  },
  icons: { apple: "/vj-180.png" },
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
