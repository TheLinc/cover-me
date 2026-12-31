export function importJobs(options: {
  databaseUrl: string
  manifest: { generated_at: string; by_ats: Record<string, { parquet: string } | undefined> }
  citiesFile: string
  sources: string[]
}): Promise<{ loaded: number; failed: string[] }>
