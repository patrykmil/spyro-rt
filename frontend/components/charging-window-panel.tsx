"use client";

import * as React from "react";
import type { ChargingWindow } from "@spyrosoft/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { formatDateTime, formatPercent, formatTime } from "@/lib/format";
import { useErrorMessage, useI18n } from "@/lib/i18n";
import { useChargingWindow } from "@/lib/queries";

const durations = [1, 2, 3, 4, 5, 6];

export function ChargingWindowPanel({
  onUse,
}: {
  onUse: (window: ChargingWindow) => void;
}) {
  const { t, intlLocale } = useI18n();
  const [hours, setHours] = React.useState(2);
  const { data, isPending, isFetching, isError, error, refetch } =
    useChargingWindow(hours);
  const message = useErrorMessage(
    error instanceof ApiError ? error.code : undefined,
  );

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">{t("windowSubtitle", { hours })}</p>

      <div role="group" aria-label={t("windowDuration")} className="flex flex-wrap gap-1">
        {durations.map((value) => (
          <Button
            key={value}
            type="button"
            size="xs"
            variant={value === hours ? "default" : "outline"}
            aria-pressed={value === hours}
            onClick={() => setHours(value)}
          >
            {value} h
          </Button>
        ))}
      </div>

      {isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
      ) : isError || !data ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{message}</span>
            <Button size="xs" variant="outline" isDisabled={isFetching} onClick={() => void refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-3 border bg-background/40 p-3 ring-1 ring-emerald-500/40">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatPercent(data.cleanShare, intlLocale)}
            </span>
            <span className="text-[10px] text-muted-foreground">{t("cleanShare")}</span>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            <dt className="text-muted-foreground">{t("windowStart")}</dt>
            <dd className="tabular-nums">{formatDateTime(data.startsAt, intlLocale)}</dd>
            <dt className="text-muted-foreground">{t("windowEnd")}</dt>
            <dd className="tabular-nums">{formatTime(data.endsAt, intlLocale)}</dd>
          </dl>
          <p className="text-[10px] text-muted-foreground">
            {t("windowSlots", { count: data.slots })}
          </p>
          <Button
            type="button"
            size="sm"
            className="self-start"
            onClick={() => onUse(data)}
          >
            {t("useWindow")}
          </Button>
        </div>
      )}
    </div>
  );
}
