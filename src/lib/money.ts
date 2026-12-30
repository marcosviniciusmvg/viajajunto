// Entradas e saldos são armazenados em centavos inteiros.
export const maxCents = 10_000_000_000;
export function bankAmount(value: number) {
  const digits = String(value).padStart(3, "0");
  return (
    digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".") +
    "," +
    digits.slice(-2)
  );
}
export function inputCents(text: string) {
  if (!/^[\d.,]*$/.test(text)) throw Error("Digite apenas números.");
  const amount = Number(text.replace(/\D/g, ""));
  if (amount > maxCents)
    throw Error("O valor máximo é R$ " + bankAmount(maxCents) + ".");
  return amount;
}
export function pastedCents(text: string) {
  const raw = text.trim();
  const value = raw.replace(/^R\$\s*/i, "");
  if (/^\d+$/.test(raw)) return inputCents(raw);
  const parts =
    /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(value) ??
    /^(\d+)\.(\d{1,2})$/.exec(value);
  if (!parts) throw Error("Cole um valor como 1.234,56.");
  return inputCents(parts[1] + (parts[2] ?? "").padEnd(2, "0"));
}
