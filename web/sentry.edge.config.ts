import * as Sentry from "@sentry/nextjs";
import { scrubServerEvent, sentryEnvironment } from "@/lib/sentry-env";

const environment = sentryEnvironment();

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment,
  // A local run would report next to real users, in the same Sentry project (#183).
  enabled: environment !== "development",

  sendDefaultPii: false,

  tracesSampleRate: 0.1,

  beforeSend: scrubServerEvent,
  beforeSendTransaction: scrubServerEvent,
});
