import { Button } from "@/components/ui/button";

/**
 * "Add to my order" (default) / "I'm buying my own", shown on a sink or faucet line in the cart.
 * The second keeps the line in the cart and the design at $0, but off shipping and checkout.
 */
export function CustomerSuppliedSwitch({
  value,
  onChange,
  item,
  testId,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  /** "sink" or "faucet", for the helper text. */
  item: "sink" | "faucet";
  testId: string;
}) {
  return (
    <div className="grid gap-1.5 rounded-lg border p-3" data-testid={testId}>
      <span className="text-xs font-medium text-muted-foreground">Who is buying this {item}?</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Who is buying this ${item}`}>
        <Button
          type="button"
          size="sm"
          variant={value ? "outline" : "default"}
          aria-pressed={!value}
          data-testid={`${testId}-order`}
          onClick={() => onChange(false)}
        >
          Add to my order
        </Button>
        <Button
          type="button"
          size="sm"
          variant={value ? "default" : "outline"}
          aria-pressed={value}
          data-testid={`${testId}-own`}
          onClick={() => onChange(true)}
        >
          I&apos;m buying my own
        </Button>
      </div>
      <p className="text-xs text-muted-foreground" data-testid={`${testId}-note`}>
        {value
          ? `Customer-supplied, $0. You are buying this ${item} yourself. It stays in your design, but is not charged or shipped.`
          : `This ${item} is part of your order.`}
      </p>
    </div>
  );
}
