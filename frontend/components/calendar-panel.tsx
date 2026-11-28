"use client";

import * as React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { formatDate, formatHour, formatTime } from "@/lib/format";
import { errorKey, useI18n } from "@/lib/i18n";
import {
  useChargers,
  useClientId,
  useReservations,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

const HOUR_HEIGHT = 26;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

type CalendarPanelProps = {
  draft: { chargerId?: string; start: string; hours: number };
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  draftInvalid: boolean;
};

export function CalendarPanel({
  draft,
  hoveredId,
  onHover,
  draftInvalid,
}: CalendarPanelProps) {
  const { t, intlLocale } = useI18n();
  const clientId = useClientId();
  const chargers = useChargers();
  const reservations = useReservations();
  const [filter, setFilter] = React.useState("all");

  const days = React.useMemo(() => {
    const first = new Date();
    first.setHours(0, 0, 0, 0);
    return Array.from({ length: 3 }, (_, index) => {
      const day = new Date(first);
      day.setDate(day.getDate() + index);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      return { start: day.getTime(), end: next.getTime() };
    });
  }, []);

  if (reservations.isPending) return <Skeleton className="h-72" />;
  if (reservations.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {t(
            errorKey(
              reservations.error instanceof ApiError
                ? reservations.error.code
                : undefined,
            ),
          )}
        </AlertDescription>
      </Alert>
    );
  }

  const visible = (reservations.data ?? []).filter(
    (item) => filter === "all" || item.chargerId === filter,
  );
  const draftChargerId = draft.chargerId ?? chargers.data?.[0]?.id;
  const draftStart = draft.start ? Date.parse(draft.start) : Number.NaN;
  const draftEnd = draftStart + draft.hours * 3_600_000;
  const showDraft =
    Number.isFinite(draftStart) &&
    (filter === "all" || filter === draftChargerId);

  return (
    <div className="flex h-full flex-col gap-3 md:flex-row md:items-start">
      <Select
        aria-label={t("charger")}
        className="w-44 shrink-0 md:order-2"
        selectedKey={filter}
        onSelectionChange={(key) => setFilter(String(key ?? "all"))}
      >
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem id="all">{t("allChargers")}</SelectItem>
          {(chargers.data ?? []).map((charger) => (
            <SelectItem key={charger.id} id={charger.id} textValue={charger.name}>
              {charger.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col space-y-3 self-stretch md:order-1">
        {visible.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("noReservationsInRange")}
          </p>
        ) : null}

        <ScrollArea className="min-h-0 max-h-96 w-full md:max-h-none md:flex-1">
        <div className="grid min-w-[560px] grid-cols-[40px_repeat(3,minmax(0,1fr))] gap-2">
          <div />
          {days.map((day) => (
            <div
              key={day.start}
              className="truncate border-b pb-1 text-[11px] font-medium capitalize"
            >
              {formatDate(new Date(day.start), intlLocale, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </div>
          ))}

          <div className="relative" style={{ height: 24 * HOUR_HEIGHT }}>
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="absolute right-1 -translate-y-1/2 font-mono text-[9px] text-muted-foreground"
                style={{ top: hour * HOUR_HEIGHT }}
              >
                {formatHour(hour)}
              </div>
            ))}
          </div>

          {days.map((day) => {
            const blocks = visible
              .filter((item) => {
                const start = Date.parse(item.startsAt);
                const end = Date.parse(item.endsAt);
                return start < day.end && end > day.start;
              })
              .map((item) => {
                const start = Math.max(Date.parse(item.startsAt), day.start);
                const end = Math.min(Date.parse(item.endsAt), day.end);
                return {
                  item,
                  top: ((start - day.start) / 3_600_000) * HOUR_HEIGHT,
                  height: Math.max(
                    ((end - start) / 3_600_000) * HOUR_HEIGHT,
                    14,
                  ),
                  continued: Date.parse(item.startsAt) < day.start,
                  continues: Date.parse(item.endsAt) > day.end,
                };
              });

            const draftFrom = Math.max(draftStart, day.start);
            const draftTo = Math.min(draftEnd, day.end);
            const hasDraft = showDraft && draftStart < day.end && draftEnd > day.start;

            return (
              <div
                key={day.start}
                className="relative border-l"
                style={{
                  height: 24 * HOUR_HEIGHT,
                  backgroundImage: `repeating-linear-gradient(to bottom, var(--color-border) 0 1px, transparent 1px ${HOUR_HEIGHT}px)`,
                }}
              >
                {blocks.map(({ item, top, height, continued, continues }) => {
                  const mine = Boolean(clientId && item.clientId === clientId);
                  const label = [
                    chargers.data?.find((charger) => charger.id === item.chargerId)?.name ?? item.chargerId,
                    formatTime(item.startsAt, intlLocale),
                    continued ? t("continuedFrom") : "",
                    continues ? t("continuesNextDay") : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div
                      key={item.id}
                      title={label}
                      aria-label={label}
                      data-own={mine ? "true" : "false"}
                      onMouseEnter={() => {
                        if (mine) onHover(item.id);
                      }}
                      onMouseLeave={() => {
                        if (mine) onHover(null);
                      }}
                      className={cn(
                        "absolute left-0.5 right-0.5 overflow-hidden px-1 text-[9px] leading-tight",
                        mine && hoveredId === item.id
                          ? "bg-sky-700/70 text-white"
                          : mine
                            ? "bg-emerald-600 text-white"
                            : "bg-muted-foreground/20 text-foreground",
                      )}
                      style={{ top, height }}
                    >
                      {label}
                    </div>
                  );
                })}
                {hasDraft ? (
                  <div
                    data-slot="booking-draft"
                    title={t("draftReservation")}
                    className={cn(
                      "pointer-events-none absolute left-0.5 right-0.5 overflow-hidden border-2 border-dashed px-1 text-[11px] leading-tight backdrop-blur-[1px]",
                      draftInvalid
                        ? "border-destructive bg-destructive/10 text-destructive"
                        : "border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                    )}
                    style={{
                      top: ((draftFrom - day.start) / 3_600_000) * HOUR_HEIGHT,
                      height: Math.max(
                        ((draftTo - draftFrom) / 3_600_000) * HOUR_HEIGHT,
                        14,
                      ),
                    }}
                  >
                    {t("draftReservation")}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        </ScrollArea>
      </div>
    </div>
  );
}
