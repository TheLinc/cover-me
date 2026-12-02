"use client";

import { useEffect, useRef } from "react";
import { Spinner } from "@/components/ui/spinner";
import { extensionSignIn } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

export default function ExtensionSignIn() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { hash, pathname, search } = window.location;
    history.replaceState(null, "", pathname + search);
    extensionSignIn(createClient().auth, hash, new URLSearchParams(search).get("next")).then((url) => window.location.replace(url));
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center gap-3 text-[15px] text-muted-foreground">
      <Spinner />
      Opening your dashboard…
    </main>
  );
}
