import { Input } from "./ui/input";
import { bankAmount, inputCents, pastedCents } from "@/lib/money";
import { useRef } from "react";
export function MoneyInput({ cents }: { cents: number }) {
  const last = useRef(cents);
  function format(el: HTMLInputElement, parse: () => number) {
    try {
      last.current = parse();
      el.setCustomValidity("");
    } catch (error) {
      el.setCustomValidity((error as Error).message);
      el.reportValidity();
    }
    el.value = bankAmount(last.current);
    el.setSelectionRange(el.value.length, el.value.length);
  }
  function end(el: HTMLInputElement) {
    if (el.selectionStart === el.selectionEnd)
      el.setSelectionRange(el.value.length, el.value.length);
  }
  return (
    <Input
      type="text"
      name="value"
      required
      inputMode="numeric"
      autoComplete="off"
      style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}
      defaultValue={bankAmount(cents)}
      onFocus={(e) => e.currentTarget.select()}
      onClick={(e) => end(e.currentTarget)}
      onKeyDown={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          if (e.key === "Backspace" || /^[0-9]$/.test(e.key))
            end(e.currentTarget);
          if (e.key.length === 1 && !/^[0-9]$/.test(e.key)) e.preventDefault();
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        format(e.currentTarget, () =>
          pastedCents(e.clipboardData.getData("text")),
        );
      }}
      onChange={(e) => {
        const el = e.currentTarget;
        format(el, () => inputCents(el.value));
      }}
    />
  );
}
