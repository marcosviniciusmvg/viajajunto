import "./globals.css";
export const metadata = { title: "Viaja Junto • Despesas compartilhadas" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
