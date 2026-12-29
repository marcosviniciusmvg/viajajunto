import "./globals.css";
import { AppProvider } from "@/contexts/AppContext";
export const metadata = { title: "Viaja Junto • Despesas compartilhadas" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
