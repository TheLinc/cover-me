import { CheckIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

// The extension keeps its own session (#463) and signs itself in once the
// address is confirmed, so its sign-ups are sent back to it (#458).
export function EmailConfirmed({ accountEmail, next, from }: { accountEmail: string; next: string | null; from: string | null }) {
  const extensionStep = from === "extension" ? "Go back to the Cover Me tab." : from === "popup" ? "Open Cover Me from Chrome's toolbar." : null;
  return (
    <>
      <div className="w-12 h-12 rounded-full bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.25)] flex items-center justify-center mb-6">
        <CheckIcon size={22} color="var(--success)" />
      </div>
      <h2 className="text-2xl text-foreground leading-[1.2] mb-[5px]">
        Email confirmed.
      </h2>
      <p className="text-[13.5px] text-muted-foreground leading-[1.6] mb-7">
        Your account is active.{extensionStep
          ? <> <strong className="text-foreground">{extensionStep}</strong></>
          : accountEmail && <> You&apos;re signed in as <strong className="text-foreground">{accountEmail}</strong>.</>}
      </p>
      <Button onClick={() => { window.location.href = next ?? "/dashboard"; }} size="lg" variant={extensionStep ? "outline" : "default"} className="w-full">
        {next ? "Continue" : "Go to dashboard"}
      </Button>
    </>
  );
}
