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
  const isSettlement = e.cat === settlement;
  return (
    <span className="entryDescription">
      <b>{e.name}</b>
      <small className={isSettlement ? "even" : ""}>
        {isSettlement
          ? d.groups[e.from].name + " → " + d.groups[e.to!].name
          : "Pagou · " + d.groups[e.from].name}
      </small>
      {(!isSettlement || showDate) && (
        <small>
          {isSettlement
            ? "Transferência"
            : d.categories.find((c) => c.id === e.cat)?.name}
          {showDate && " · " + e.date.split("-").reverse().join("/")}
        </small>
      )}
    </span>
  );
}
