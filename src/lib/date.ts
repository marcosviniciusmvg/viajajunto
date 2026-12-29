export function parseBR(value: string) {
  const [day, month, year] = value.split("/");
  const iso = [year, month, day].join("-");
  const date = new Date(iso + "T00:00:00Z");
  if (
    !/^\d{2}\/\d{2}\/\d{4}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== iso
  )
    throw Error("Informe uma data válida no formato DD/MM/AAAA.");
  return iso;
}
