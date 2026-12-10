"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, ClipboardTextIcon } from "@phosphor-icons/react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { createClient } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

// Supabase's default wait between sign-up emails to one address (#534).
const RESEND_WAIT_MS = 60_000;

export function codeErrorMessage(error: { code?: string; message: string }): string {
  return error.code === "otp_expired" ? "That code didn't work. Use the newest code from your email, or send a new one. If your email is already confirmed, sign in instead." : error.message;
}

export function codeFromClipboard(text: string): string | null {
  return text.match(/(?<!\d)\d(?:[\s-]?\d){5}(?!\d)/)?.[0].replace(/\D/g, "") ?? null;
}

const SLOT = "h-14 w-11 sm:w-12 rounded-md border border-input bg-background font-mono text-2xl text-foreground first:rounded-md last:rounded-md";

export function ConfirmCode({ email, emailRedirectTo, initialError = "", onDone, onSignIn, onStartOver }: {
  email: string;
  emailRedirectTo: string;
  initialError?: string;
  onDone: () => void;
  onSignIn: () => void;
  onStartOver: () => void;
}) {
  const [code, setCode] = useState("");
  const codeField = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const [sentAt, setSentAt] = useState(() => (initialError ? 0 : Date.now()));
  const [now, setNow] = useState(Date.now);
  const wait = Math.max(0, Math.ceil((sentAt + RESEND_WAIT_MS - now) / 1000));

  useEffect(() => {
    if (!wait) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [wait > 0]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6 || busy) return;
    setBusy("verify");
    setError("");
    setNotice("");
    const { error } = await createClient().auth.verifyOtp({ email, token: code, type: "email" });
    if (error) {
      setError(codeErrorMessage(error));
      setBusy(null);
    } else onDone();
  }

  async function paste() {
    setError("");
    setNotice("");
    const text = (await navigator.clipboard?.readText().catch(() => null)) ?? null;
    if (text === null) {
      setNotice(`Press ${/Mac/.test(navigator.platform) ? "⌘V" : "Ctrl+V"} to paste the code.`);
      codeField.current?.focus();
      return;
    }
    const pasted = codeFromClipboard(text);
    if (pasted) setCode(pasted);
    else setError("There's no 6-digit code on your clipboard. Copy the code from the email, then try again.");
  }

  async function resend() {
    setBusy("resend");
    setError("");
    setNotice("");
    const { error } = await createClient().auth.resend({ type: "signup", email, options: { emailRedirectTo } });
    if (error) setError(error.message);
    else {
      const at = Date.now();
      setCode("");
      setSentAt(at);
      setNow(at);
      setNotice("We sent a new code. Use the newest one.");
    }
    setBusy(null);
  }

  return (
    <>
      <div className="mb-7">
        <h2 className="text-2xl text-foreground leading-[1.2] mb-[5px]">Check your inbox.</h2>
        <p className="text-[13.5px] text-muted-foreground leading-[1.55]">
          We emailed a 6-digit code to <strong className="text-foreground">{email}</strong>. Type it here to confirm your account.
        </p>
      </div>

      <form onSubmit={verify}>
        <div className="flex flex-col gap-2 mb-[18px]">
          <Label htmlFor="signup-code">6-digit code</Label>
          <InputOTP
            id="signup-code"
            ref={codeField}
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            onPaste={(e) => {
              const pasted = codeFromClipboard(e.clipboardData.getData("text"));
              if (!pasted) return;
              e.preventDefault();
              setCode(pasted);
              setError("");
              setNotice("");
            }}
            autoFocus
            value={code}
            onChange={setCode}
            containerClassName="gap-4"
          >
            <InputOTPGroup className="gap-2" aria-hidden="true">
              {[0, 1, 2].map((i) => <InputOTPSlot key={i} index={i} className={SLOT} />)}
            </InputOTPGroup>
            <InputOTPGroup className="gap-2" aria-hidden="true">
              {[3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className={SLOT} />)}
            </InputOTPGroup>
          </InputOTP>
        </div>

        {error && (
          <p role="alert" className="text-[13px] text-destructive bg-destructive/10 border border-destructive/20 rounded-[var(--r)] px-[13px] py-2.5 mb-3.5 leading-[1.5]">{error}</p>
        )}
        <p role="status" className={notice ? "text-[13px] text-muted-foreground mb-3.5 leading-[1.5]" : undefined}>{notice}</p>

        <div className="flex flex-col gap-2.5">
          {code.length === 6 ? (
            <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
              {busy === "verify" ? <><Spinner />Confirming</> : "Confirm"}
            </Button>
          ) : (
            <Button type="button" size="lg" className="w-full" disabled={busy !== null} onClick={paste}>
              <ClipboardTextIcon size={16} aria-hidden="true" />Paste code
            </Button>
          )}
          <Button type="button" size="lg" variant="outline" className="w-full" disabled={busy !== null || wait > 0} onClick={resend}>
            {wait > 0 ? `Send a new code (${wait} s)` : "Send a new code"}
          </Button>
        </div>
      </form>

      <p className="text-center text-[13px] text-dim mt-4">
        Already have an account, or clicked the link in the email?{" "}
        <button
          type="button"
          className="inline-flex items-center gap-1 align-baseline bg-transparent border-none text-brand-light font-semibold text-[13px] cursor-pointer p-0 hover:text-foreground transition-colors"
          onClick={onSignIn}
        >
          Sign in <ArrowRightIcon size={12} className="-translate-y-px" aria-hidden="true" />
        </button>
      </p>
      <p className="text-center text-[13px] text-dim mt-2">
        <button
          type="button"
          className="bg-transparent border-none text-dim text-[13px] cursor-pointer p-0 underline underline-offset-2 hover:text-muted-foreground transition-colors"
          onClick={onStartOver}
        >
          Use a different email
        </button>
      </p>
    </>
  );
}
