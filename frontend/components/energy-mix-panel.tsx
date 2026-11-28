"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatPercent, fuelColors, fuelKeys } from "@/lib/format";
import { useErrorMessage, useI18n } from "@/lib/i18n";
import { useEnergyMix } from "@/lib/queries";

export function EnergyMixPanel() {
  const { data, isPending, isError, refetch, isFetching } = useEnergyMix();
  const { t, intlLocale } = useI18n();
  const unavailable = useErrorMessage("UPSTREAM_UNAVAILABLE");
  const best = data?.days.length
    ? Math.max(...data.days.map((day) => day.cleanShare))
    : undefined;

  if (isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-44" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>{unavailable}</span>
          <Button size="xs" variant="outline" isDisabled={isFetching} onClick={() => void refetch()}>
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (!data.days.length) return <p className="text-muted-foreground">{t("mixEmpty")}</p>;

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">{t("mixSubtitle")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {data.days.map((day) => {
          const cleanest = best !== undefined && day.cleanShare === best && data.days.length > 1;
          const fuels = Object.entries(day.mix)
            .filter(([, share]) => share > 0)
            .sort(([, a], [, b]) => b - a);

          return (
            <div
              key={day.date}
              className={`flex min-w-0 flex-col gap-3 border bg-background/40 p-3 ${cleanest ? "ring-1 ring-emerald-500" : "ring-1 ring-foreground/10"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium capitalize">
                    {formatDate(`${day.date}T12:00:00Z`, intlLocale, {
                      weekday: "long",
                      day: "numeric",
                      month: "short",
                    })}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{day.date}</div>
                </div>
                {cleanest ? (
                  <Badge variant="secondary">{t("bestDay")}</Badge>
                ) : null}
              </div>

              <div>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-semibold tabular-nums">
                    {formatPercent(day.cleanShare, intlLocale)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {t("cleanShare")}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-muted">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${Math.min(100, Math.max(0, day.cleanShare))}%` }}
                  />
                </div>
              </div>

              <div className="flex h-2 w-full overflow-hidden bg-muted">
                {fuels.map(([fuel, share]) => (
                  <div
                    key={fuel}
                    style={{ width: `${share}%`, backgroundColor: fuelColors[fuel] ?? fuelColors.other }}
                    title={`${t(fuelKeys[fuel] ?? "fuelOther")}: ${formatPercent(share, intlLocale)}`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap gap-x-2 gap-y-1">
                {fuels.map(([fuel, share]) => (
                  <span key={fuel} className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <span
                      className="size-2 shrink-0"
                      style={{ backgroundColor: fuelColors[fuel] ?? fuelColors.other }}
                    />
                    {t(fuelKeys[fuel] ?? "fuelOther")} {formatPercent(share, intlLocale)}
                  </span>
                ))}
              </div>

              {day.intervals < day.expectedIntervals ? (
                <p className="text-[10px] text-amber-600 dark:text-amber-400">
                  {t("partialForecast", {
                    have: day.intervals,
                    total: day.expectedIntervals,
                  })}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
