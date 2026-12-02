"use client";

import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { extensionSignIn } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

export default function ExtensionSignIn() {
  useEffect(() => {
    const { hash, pathname, search } = window.location;
    history.replaceState(null, "", pathname + search);
    const next = new URLSearchParams(search).get("next");
    extensionSignIn(createClient().auth, hash, next)
      .catch(() => `/auth?next=${encodeURIComponent(next ?? "/dashboard")}`)
      .then((url) => window.location.replace(url));
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center gap-3 text-[15px] text-muted-foreground">
      <Spinner />
      Opening your dashboard…
    </main>
  );
}
