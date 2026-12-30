export function parseLink(hash: string) {
  const match = /^#([a-f0-9]{48})(?:\/(g[1-9]\d{0,2}|[a-f0-9]{32}))?$/.exec(
    hash,
  );
  return match ? { key: match[1], group: match[2] } : undefined;
}
export function groupKey(g: { id?: string }, i: number) {
  return g.id || "g" + (i + 1);
}
export function groupUrl(url: string, g: { id?: string }, i: number) {
  return url + "/" + groupKey(g, i);
}
export function message(
  name: string,
  groups: { name: string; id?: string }[],
  url: string,
  expires: string,
  total: string,
  balances: string[],
  general: boolean,
) {
  return [
    "🧳 *Viaja Junto · " + name + "*",
    "Abra o link do seu grupo para conferir a divisão. Não é preciso entrar com uma conta.",
    total && "Total de despesas · " + total,
    ...groups.map(
      (g, i) =>
        "*" +
        g.name +
        "*" +
        (balances[i] ? " · " + balances[i] : "") +
        "\n" +
        groupUrl(url, g, i),
    ),
    general ? "📊 *Resumo geral*\n" + url : "",
    "Somente leitura · Links válidos até " + expires,
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function preference(scope: string, value?: string) {
  try {
    const key = "viajajunto:grupo:" + scope;
    if (value) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
