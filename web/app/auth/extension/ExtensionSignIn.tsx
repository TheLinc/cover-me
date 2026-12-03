"use client";

import { useEffect, useRef } from "react";
import { Spinner } from "@/components/ui/spinner";
import { askExtension, extensionSignIn } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";
import { EXTENSION_ID } from "@/lib/utils";

export default function ExtensionSignIn() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const runtime = (window as { chrome?: { runtime?: Parameters<typeof askExtension>[0] } }).chrome?.runtime;
    askExtension(runtime, EXTENSION_ID)
      .then((token) => extensionSignIn(createClient().auth, token, new URLSearchParams(window.location.search).get("next")))
      .then((url) => window.location.replace(url));
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center gap-3 text-[15px] text-muted-foreground">
      <Spinner />
      Opening your dashboard…
    </main>
  );
}
