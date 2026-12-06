"use client";

import { useMemo } from "react";
import { DEFAULT_FTL_SETTINGS, type FtlSettings } from "@cielo/core";
import { useAirports } from "@/lib/airports";
import { usePilot } from "@/lib/hooks";

/** The pilot's FTL settings (report and release times, home base and its time zone), from the profile. */
export function useFtlSettings(): FtlSettings {
  const pilot = usePilot();
  const airports = useAirports();
  return useMemo(
    () => ({
      ...DEFAULT_FTL_SETTINGS,
      ...(pilot?.ftlReportMin != null ? { reportBeforeMin: pilot.ftlReportMin } : {}),
      ...(pilot?.ftlReleaseMin != null ? { releaseAfterMin: pilot.ftlReleaseMin } : {}),
      ...(pilot?.homeBaseIcao ? { homeBaseIcao: pilot.homeBaseIcao, homeTimezone: airports?.get(pilot.homeBaseIcao)?.timezone ?? DEFAULT_FTL_SETTINGS.homeTimezone } : {}),
      ...(pilot?.ftlTimezone ? { homeTimezone: pilot.ftlTimezone } : {}),
    }),
    [pilot, airports],
  );
}
