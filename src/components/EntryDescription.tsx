import { settlement, type Trip, type Entry } from "@/lib/calc";
export function EntryDescription({
  d,
  entry: e,
  showDate = true,
}: {
  d: Trip;
  entry: Entry;
  showDate?: boolean;
}) {
  const payment = e.cat === settlement;
  return (
    <span className="entryDescription">
      <b>{e.name}</b>
      <small className={payment ? "even" : ""}>
        {payment
          ? d.groups[e.from].name + " → " + d.groups[e.to!].name
          : "Pagou · " + d.groups[e.from].name}
      </small>
      <small>
        {payment
          ? "Transferência"
          : d.categories.find((c) => c.id === e.cat)?.name}
        {showDate && " · " + e.date.split("-").reverse().join("/")}
      </small>
    </span>
  );
}
