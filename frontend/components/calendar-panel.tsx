"use client";

import * as React from "react";
import { RiDownloadLine } from "@remixicon/react";
import {
  BOOKING_HORIZON_DAYS,
  type Reservation,
} from "@spyrosoft/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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
import {
  downloadText,
  googleCalendarUrl,
  toCsv,
  toIcs,
} from "@/lib/export";
import {
  formatDate,
  formatDateTime,
  formatHour,
  formatTime,
  uniqueChargerCodes,
} from "@/lib/format";
import { errorKey, useI18n } from "@/lib/i18n";
import {
  useChargers,
  useClientId,
  useMyReservations,
  useReservations,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

const HOUR_HEIGHT = 26;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const HOUR_GUTTER = 40;
const DAY_GAP = 8;
const VISIBLE_DAYS = 3;
const SNAP_PADDING = 48;

const SETTINGS_KEY = "green-charging-calendar-preferences";

type CalendarSettings = { filter: string; onlyMine: boolean };

const DEFAULT_SETTINGS: CalendarSettings = { filter: "all", onlyMine: false };
const listeners = new Set<() => void>();
let settings = DEFAULT_SETTINGS;
let cachedRaw: string | null = null;

function parseSettings(raw: string | null): CalendarSettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const value = JSON.parse(raw) as Partial<CalendarSettings>;
    return {
      filter: typeof value.filter === "string" ? value.filter : DEFAULT_SETTINGS.filter,
      onlyMine: value.onlyMine === true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function subscribeSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSettings() {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  const raw = window.localStorage.getItem(SETTINGS_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    settings = parseSettings(raw);
  }
  return settings;
}

function updateSettings(next: Partial<CalendarSettings>) {
  settings = { ...getSettings(), ...next };
  cachedRaw = JSON.stringify(settings);
  window.localStorage.setItem(SETTINGS_KEY, cachedRaw);
  for (const listener of listeners) listener();
}

type Segment = {
  id: string;
  start: number;
  end: number;
  top: number;
  height: number;
  item?: Reservation;
  draft?: boolean;
  pinned?: boolean;
  selected?: boolean;
  continued?: boolean;
  continues?: boolean;
};

type PlacedSegment = Segment & {
  lane: number;
  lanes: number;
  overflow?: boolean;
  count?: number;
};

const MAX_LANES = 3;

export function layoutSegments(
  input: Segment[],
  maxLanes = Number.POSITIVE_INFINITY,
): PlacedSegment[] {
  // Clusters must be built in time order, otherwise a later pinned segment can
  // stretch a cluster and give overlapping blocks different lane counts.
  const byStart = [...input].sort((a, b) => a.start - b.start || a.end - b.end);
  const clusters: Segment[][] = [];
  let cluster: Segment[] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;

  for (const segment of byStart) {
    if (cluster.length > 0 && segment.start >= clusterEnd) {
      clusters.push(cluster);
      cluster = [];
      clusterEnd = Number.NEGATIVE_INFINITY;
    }
    cluster.push(segment);
    clusterEnd = Math.max(clusterEnd, segment.end);
  }
  if (cluster.length > 0) clusters.push(cluster);

  const result: PlacedSegment[] = [];
  let clusterIndex = 0;

  for (const group of clusters) {
    // Inside a cluster, pinned segments get the first lanes.
    const ordered = [...group].sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        a.start - b.start ||
        a.end - b.end,
    );
    const laneEnds: number[] = [];
    const placed = ordered.map((segment) => {
      let lane = laneEnds.findIndex((end) => end <= segment.start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(segment.end);
      } else {
        laneEnds[lane] = segment.end;
      }
      return { segment, lane };
    });
    const hidden = placed.filter(
      (item) => item.lane >= maxLanes && !item.segment.pinned,
    );
    const visible = placed.filter(
      (item) => item.lane < maxLanes || item.segment.pinned,
    );
    const lanes = hidden.length
      ? Math.max(maxLanes, ...visible.map((item) => item.lane + 1)) + 1
      : laneEnds.length;
    for (const { segment, lane } of visible) {
      result.push({ ...segment, lane, lanes });
    }
    if (hidden.length) {
      const top = Math.min(...hidden.map((item) => item.segment.top));
      const bottom = Math.max(
        ...hidden.map((item) => item.segment.top + item.segment.height),
      );
      result.push({
        id: `overflow-${clusterIndex++}`,
        start: Math.min(...hidden.map((item) => item.segment.start)),
        end: Math.max(...hidden.map((item) => item.segment.end)),
        top,
        height: bottom - top,
        lane: lanes - 1,
        lanes,
        overflow: true,
        count: hidden.length,
      });
    }
  }
  return result;
}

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
  const mine = useMyReservations(clientId);
  const [exporting, setExporting] = React.useState(false);
  const preferences = React.useSyncExternalStore(
    subscribeSettings,
    getSettings,
    () => DEFAULT_SETTINGS,
  );
  const { filter, onlyMine } = preferences;
  const [showAllLanes, setShowAllLanes] = React.useState(false);
  const codes = React.useMemo(
    () => uniqueChargerCodes(chargers.data ?? []),
    [chargers.data],
  );

  const days = React.useMemo(() => {
    const first = new Date();
    first.setHours(0, 0, 0, 0);
    return Array.from({ length: BOOKING_HORIZON_DAYS }, (_, index) => {
      const day = new Date(first);
      day.setDate(day.getDate() + index);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      return { start: day.getTime(), end: next.getTime() };
    });
  }, []);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const topScrollRef = React.useRef<HTMLDivElement>(null);
  const verticalScrollRef = React.useRef<HTMLDivElement>(null);
  const dayRefs = React.useRef<Array<HTMLDivElement | null>>([]);

  // Choosing a start or duration in the booking form brings its slot into view.
  React.useEffect(() => {
    const start = draft.start ? Date.parse(draft.start) : Number.NaN;
    if (!Number.isFinite(start)) return;
    const index = days.findIndex(
      (day) => start >= day.start && start < day.end,
    );
    const day = dayRefs.current[index];
    const horizontal = scrollRef.current;
    const vertical = verticalScrollRef.current;
    if (!day || !horizontal || !vertical) return;
    horizontal.scrollLeft = Math.max(0, day.offsetLeft - SNAP_PADDING);
    const time = new Date(start);
    const hour = time.getHours() + time.getMinutes() / 60;
    const center = hour + Math.min(draft.hours, 24 - hour) / 2;
    vertical.scrollTop = Math.max(
      0,
      center * HOUR_HEIGHT - vertical.clientHeight / 2,
    );
  }, [draft.start, draft.hours, days, reservations.isPending, exporting]);

  // Hovering a reservation in the booking list scrolls its day into view.
  React.useEffect(() => {
    if (!hoveredId) return;
    const item = reservations.data?.find((row) => row.id === hoveredId);
    const index = item
      ? days.findIndex(
          (day) =>
            Date.parse(item.startsAt) >= day.start &&
            Date.parse(item.startsAt) < day.end,
        )
      : -1;
    const day = dayRefs.current[index];
    const container = scrollRef.current;
    if (!day || !container) return;
    const box = container.getBoundingClientRect();
    const rect = day.getBoundingClientRect();
    const alreadyVisible =
      rect.left >= box.left + HOUR_GUTTER - 1 && rect.right <= box.right + 1;
    if (!alreadyVisible) {
      container.scrollLeft = Math.max(0, day.offsetLeft - SNAP_PADDING);
    }
  }, [hoveredId, reservations.data, days]);

  function syncScroll(from: HTMLDivElement | null, to: HTMLDivElement | null) {
    if (!from || !to) return;
    const fromMax = from.scrollWidth - from.clientWidth;
    const toMax = to.scrollWidth - to.clientWidth;
    if (fromMax <= 0 || toMax <= 0) return;
    const next = (from.scrollLeft / fromMax) * toMax;
    if (Math.abs(to.scrollLeft - next) > 1) to.scrollLeft = next;
  }

  const exportRows = React.useMemo(
    () =>
      (mine.data ?? []).map((reservation) => ({
        reservation,
        charger: chargers.data?.find(
          (charger) => charger.id === reservation.chargerId,
        ),
      })),
    [mine.data, chargers.data],
  );

  if (exporting) {
    return (
      <div className="flex h-full flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-medium">{t("exportTitle")}</h3>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setExporting(false)}
          >
            {t("cancel")}
          </Button>
        </div>
        {exportRows.length ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  downloadText(
                    "green-charging-reservations.csv",
                    toCsv(exportRows),
                    "text/csv;charset=utf-8",
                  )
                }
              >
                {t("exportCsv")}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  downloadText(
                    "green-charging-reservations.ics",
                    toIcs(exportRows),
                    "text/calendar;charset=utf-8",
                  )
                }
              >
                {t("exportIcs")}
              </Button>
            </div>
            <ScrollArea className="min-h-0 flex-1">
              <ul className="space-y-1.5">
                {exportRows.map(({ reservation, charger }) => (
                  <li
                    key={reservation.id}
                    className="flex flex-wrap items-center justify-between gap-2 border bg-background/40 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">
                        {charger?.name ?? reservation.chargerId}
                      </div>
                      <div className="text-[10px] text-muted-foreground tabular-nums">
                        {formatDateTime(reservation.startsAt, intlLocale)}
                      </div>
                    </div>
                    <LinkButton
                      href={googleCalendarUrl({ reservation, charger })}
                      target="_blank"
                      rel="noreferrer"
                      size="xs"
                      variant="outline"
                    >
                      {t("exportGoogle")}
                    </LinkButton>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">{t("exportEmpty")}</p>
        )}
      </div>
    );
  }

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
    (item) =>
      (filter === "all" || item.chargerId === filter) &&
      (!onlyMine || item.clientId === clientId),
  );
  const hoveredItem = hoveredId
    ? (reservations.data ?? []).find((item) => item.id === hoveredId)
    : undefined;
  if (hoveredItem && !visible.some((item) => item.id === hoveredItem.id)) {
    visible.push(hoveredItem);
  }
  const draftChargerId = draft.chargerId ?? chargers.data?.[0]?.id;
  const draftStart = draft.start ? Date.parse(draft.start) : Number.NaN;
  const draftEnd = draftStart + draft.hours * 3_600_000;
  const showDraft =
    Number.isFinite(draftStart) &&
    (filter === "all" || filter === draftChargerId);

  return (
    <div className="flex h-full flex-col gap-3 md:flex-row md:items-start">
      <div className="flex w-44 shrink-0 flex-col gap-2 md:order-2">
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="w-full"
          onClick={() => setExporting(true)}
        >
          <RiDownloadLine />
          {t("exportReservations")}
        </Button>
        <Select
          className="w-full"
          aria-label={t("charger")}
          selectedKey={filter}
          onSelectionChange={(key) =>
            updateSettings({ filter: String(key ?? "all") })
          }
        >
          <SelectTrigger className="w-full">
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
        <div className="flex items-center gap-2">
          <Checkbox
            id="only-mine"
            isSelected={onlyMine}
            onChange={(checked) => updateSettings({ onlyMine: checked })}
          />
          <Label htmlFor="only-mine" className="cursor-pointer text-xs">
            {t("onlyMine")}
          </Label>
        </div>
        {showAllLanes ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setShowAllLanes(false)}
          >
            {t("showFewerLanes")}
          </Button>
        ) : null}
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col space-y-3 self-stretch md:order-1">
        {visible.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("noReservationsInRange")}
          </p>
        ) : null}

        <div className="flex min-h-0 flex-1 flex-col">
          <div
            ref={topScrollRef}
            aria-hidden="true"
            tabIndex={-1}
            className="calendar-top-scroll overflow-x-auto overflow-y-hidden"
            onScroll={(event) =>
              syncScroll(event.currentTarget, scrollRef.current)
            }
          >
            <div
              style={{
                width: `calc(${(BOOKING_HORIZON_DAYS / VISIBLE_DAYS) * 100}% - ${
                  (BOOKING_HORIZON_DAYS / VISIBLE_DAYS - 1) * HOUR_GUTTER
                }px)`,
              }}
            />
          </div>
          <div
            ref={verticalScrollRef}
            className="min-h-0 max-h-96 w-full overflow-x-hidden overflow-y-auto md:max-h-none md:flex-1"
          >
            <div
              ref={scrollRef}
              className="calendar-scroll relative w-full snap-none overflow-x-auto overflow-y-hidden md:snap-x md:snap-mandatory"
              style={{ scrollPaddingLeft: SNAP_PADDING }}
              onScroll={(event) =>
                syncScroll(event.currentTarget, topScrollRef.current)
              }
            >
              <div
                className="grid"
                style={{
                  gap: DAY_GAP,
                  gridTemplateColumns: `${HOUR_GUTTER}px repeat(${BOOKING_HORIZON_DAYS}, calc((100% - ${
                    HOUR_GUTTER + VISIBLE_DAYS * DAY_GAP
                  }px) / ${VISIBLE_DAYS}))`,
                }}
              >
                <div className="sticky left-0 z-10 bg-background" />
                {days.map((day) => (
                  <div
                    key={day.start}
                    className="truncate snap-start border-b pb-1 text-[11px] font-medium capitalize"
                  >
                    {formatDate(new Date(day.start), intlLocale, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </div>
                ))}

                <div
                  className="sticky left-0 z-10 bg-background"
                  style={{ height: 24 * HOUR_HEIGHT }}
                >
                  <div className="relative h-full">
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
                </div>

                {days.map((day, index) => {
                const segments: Segment[] = [];

                for (const item of visible) {
                  const itemStart = Date.parse(item.startsAt);
                  const itemEnd = Date.parse(item.endsAt);
                  if (itemStart >= day.end || itemEnd <= day.start) continue;
                  const start = Math.max(itemStart, day.start);
                  const end = Math.min(itemEnd, day.end);
                  segments.push({
                    id: item.id,
                    start,
                    end,
                    top: ((start - day.start) / 3_600_000) * HOUR_HEIGHT,
                    height: Math.max(((end - start) / 3_600_000) * HOUR_HEIGHT, 14),
                    item,
                    selected: item.chargerId === draftChargerId,
                    pinned:
                      Boolean(clientId && item.clientId === clientId) ||
                      item.chargerId === draftChargerId,
                    continued: itemStart < day.start,
                    continues: itemEnd > day.end,
                  });
                }

                if (showDraft && draftStart < day.end && draftEnd > day.start) {
                  const start = Math.max(draftStart, day.start);
                  const end = Math.min(draftEnd, day.end);
                  segments.push({
                    id: "draft",
                    start,
                    end,
                    top: ((start - day.start) / 3_600_000) * HOUR_HEIGHT,
                    height: Math.max(((end - start) / 3_600_000) * HOUR_HEIGHT, 14),
                    draft: true,
                    pinned: true,
                  });
                }

                return (
                  <div
                    key={day.start}
                    ref={(node) => {
                      dayRefs.current[index] = node;
                    }}
                    className="relative snap-start border-l"
                    style={{
                      height: 24 * HOUR_HEIGHT,
                      backgroundImage: `repeating-linear-gradient(to bottom, var(--color-border) 0 1px, transparent 1px ${HOUR_HEIGHT}px)`,
                    }}
                  >
                    {layoutSegments(
                      segments,
                      showAllLanes ? Number.POSITIVE_INFINITY : MAX_LANES,
                    ).map((segment) => {
                      const position = {
                        top: segment.top,
                        height: segment.height,
                        left: `calc(${(segment.lane / segment.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / segment.lanes}% - 4px)`,
                      };

                      if (segment.overflow) {
                        return (
                          <button
                            key={segment.id}
                            type="button"
                            title={t("showHiddenReservations", {
                              count: segment.count ?? 0,
                            })}
                            className="absolute overflow-hidden border bg-foreground/10 px-0.5 text-[9px] leading-tight"
                            style={position}
                            onClick={() => setShowAllLanes(true)}
                          >
                            +{segment.count}
                          </button>
                        );
                      }

                      if (segment.draft) {
                        return (
                          <div
                            key="draft"
                            data-slot="booking-draft"
                            title={t("draftReservation")}
                            className={cn(
                              "pointer-events-none absolute overflow-hidden border-2 border-dashed px-1 leading-tight backdrop-blur-[1px]",
                              segment.lanes >= 3 ? "text-[9px]" : "text-[11px]",
                              draftInvalid
                                ? "border-destructive bg-destructive/10 text-destructive"
                                : "border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                            )}
                            style={position}
                          >
                            {segment.lanes >= 3 && draftChargerId
                              ? (codes.get(draftChargerId) ??
                                draftChargerId.slice(0, 2).toUpperCase())
                              : t("draftReservation")}
                          </div>
                        );
                      }

                      const item = segment.item!;
                      const mine = Boolean(clientId && item.clientId === clientId);
                      const name =
                        chargers.data?.find(
                          (charger) => charger.id === item.chargerId,
                        )?.name ?? item.chargerId;
                      const time = formatTime(item.startsAt, intlLocale);
                      const markers = [
                        segment.continued ? t("continuedFrom") : "",
                        segment.continues ? t("continuesNextDay") : "",
                      ].filter(Boolean);
                      const fullLabel = [name, time, ...markers].join(" · ");
                      const compact = segment.lanes >= 3;
                      const shortName =
                        codes.get(item.chargerId) ?? name.slice(0, 2).toUpperCase();
                      const label = compact
                        ? [
                            shortName,
                            segment.lanes <= MAX_LANES ? time : "",
                            ...markers,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : fullLabel;

                      return (
                        <div
                          key={item.id}
                          title={fullLabel}
                          aria-label={fullLabel}
                          data-own={mine ? "true" : "false"}
                          onMouseEnter={() => {
                            if (mine) onHover(item.id);
                          }}
                          onMouseLeave={() => {
                            if (mine) onHover(null);
                          }}
                          className={cn(
                            "absolute overflow-hidden px-1 text-[9px] leading-tight",
                            mine && hoveredId === item.id
                              ? "bg-sky-700/70 text-white"
                              : segment.selected
                                ? mine
                                  ? "selected-charger-slot selected-charger-slot--mine"
                                  : "selected-charger-slot selected-charger-slot--other"
                                : mine
                                  ? "bg-emerald-600 text-white"
                                  : "bg-muted-foreground/20 text-foreground",
                        )}
                          style={position}
                        >
                          {label}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
