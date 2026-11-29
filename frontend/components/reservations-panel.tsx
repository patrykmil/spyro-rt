"use client";

import * as React from "react";
import { RiCrosshairLine, RiMapPinLine, RiNavigationLine } from "@remixicon/react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { DateTimePicker } from "@/components/date-time-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { distanceKm, formatDateTime, formatDistance } from "@/lib/format";
import { errorKey, useI18n } from "@/lib/i18n";
import { requestLocation, useUserLocation } from "@/lib/location";
import {
  appleMapsUrl,
  googleMapsUrl,
  wazeUrl,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";
import {
  useCancelReservation,
  useChargers,
  useClientId,
  useCreateReservation,
  useMyReservations,
} from "@/lib/queries";

export type BookingPrefill = {
  startsAt: string;
  hours: number;
  nonce: number;
};

type Notice = { kind: "success" | "error"; text: string };

type ReservationsPanelProps = {
  prefill?: BookingPrefill | null;
  selectedChargerId?: string;
  onChargerChange: (id?: string) => void;
  start: string;
  onStartChange: (value: string) => void;
  hours: number;
  onHoursChange: (hours: number) => void;
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  draftInvalid: boolean;
  onOpenMap: () => void;
};

export function ReservationsPanel({
  prefill,
  selectedChargerId,
  onChargerChange,
  start,
  onStartChange,
  hours,
  onHoursChange,
  hoveredId,
  onHover,
  draftInvalid,
  onOpenMap,
}: ReservationsPanelProps) {
  const { t, intlLocale } = useI18n();
  const clientId = useClientId();
  const chargers = useChargers();
  const location = useUserLocation();
  const mine = useMyReservations(clientId);
  const create = useCreateReservation();
  const cancel = useCancelReservation();

  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [navigatingId, setNavigatingId] = React.useState<string | null>(null);
  const chargerId = selectedChargerId ?? chargers.data?.[0]?.id;
  const startRef = React.useRef<HTMLButtonElement>(null);
  const [showApplied, setShowApplied] = React.useState(Boolean(prefill));

  React.useEffect(() => {
    if (prefill) startRef.current?.focus();
  }, [prefill]);

  const chargerFor = (id: string) => chargers.data?.find((charger) => charger.id === id);
  const chargerName = (id: string) => chargerFor(id)?.name ?? id;

  const origin = React.useMemo(
    () =>
      location.status === "granted" &&
      typeof location.latitude === "number" &&
      typeof location.longitude === "number"
        ? { latitude: location.latitude, longitude: location.longitude }
        : null,
    [location],
  );

  const sortedChargers = React.useMemo(() => {
    const list = [...(chargers.data ?? [])];
    return origin
      ? list.sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b))
      : list;
  }, [chargers.data, origin]);

  function submit() {
    setNotice(null);
    if (!chargerId || !clientId || !start) return;

    const startsAt = new Date(start);
    if (Number.isNaN(startsAt.getTime())) {
      setNotice({ kind: "error", text: t("errorVALIDATION_ERROR") });
      return;
    }
    const endsAt = new Date(startsAt.getTime() + hours * 3_600_000);

    create.mutate(
      {
        chargerId,
        clientId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      },
      {
        onSuccess: (reservation) => {
          setShowApplied(false);
          setNotice({
            kind: "success",
            text: t("bookingSuccess", {
              charger: chargerName(reservation.chargerId),
              time: formatDateTime(reservation.startsAt, intlLocale),
            }),
          });
          onStartChange("");
        },
        onError: (error) => {
          setNotice({
            kind: "error",
            text: t(
              errorKey(error instanceof ApiError ? error.code : undefined),
            ),
          });
        },
      },
    );
  }

  function onCancel(id: string) {
    if (!clientId) return;
    setNotice(null);
    cancel.mutate(
      { id, clientId },
      {
        onSuccess: () =>
          setNotice({ kind: "success", text: t("cancelSuccess") }),
        onError: (error) =>
          setNotice({
            kind: "error",
            text: t(errorKey(error instanceof ApiError ? error.code : undefined)),
          }),
      },
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">
        {t("bookingSubtitle")}
        {showApplied ? (
          <Badge variant="secondary" className="ml-2 field-flash">
            {t("windowApplied")}
          </Badge>
        ) : null}
      </p>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="grid gap-x-3 gap-y-1 sm:grid-cols-2"
      >
        <div className="space-y-1.5 sm:order-2">
          <span className="text-xs">{t("charger")}</span>
          <Select
            className="w-full"
            aria-label={t("charger")}
            placeholder={t("chargerPlaceholder")}
            selectedKey={chargerId ?? null}
            onSelectionChange={(key) => {
              onChargerChange(key === null ? undefined : String(key));
            }}
            isDisabled={!chargers.data?.length}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortedChargers.map((charger) => (
                <SelectItem key={charger.id} id={charger.id} textValue={charger.name}>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{charger.name}</span>
                    <span className="truncate text-[10px] text-muted-foreground">
                      {charger.location} · {charger.connector} · {charger.powerKw} kW
                      {origin
                        ? ` · ${formatDistance(distanceKm(origin, charger), intlLocale)}`
                        : ""}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!chargers.data?.length && chargers.isSuccess ? (
            <p className="text-[10px] text-muted-foreground">{t("noChargers")}</p>
          ) : null}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <Button type="button" size="xs" variant="outline" onClick={onOpenMap}>
              <RiMapPinLine />
              {t("openMap")}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              isDisabled={location.status === "pending"}
              onClick={() => requestLocation(true)}
            >
              <RiCrosshairLine />
              {location.status === "pending" ? t("locating") : t("useMyLocation")}
            </Button>
          </div>
          {location.status === "denied" ? (
            <p className="text-[10px] text-destructive">{t("locationDenied")}</p>
          ) : null}
        </div>

        <div
          className={cn(
            "-mx-1 space-y-1.5 px-1 py-0.5 sm:order-1",
            showApplied && "field-flash",
          )}
        >
          <span className="text-xs">{t("start")}</span>
          <DateTimePicker
            id="reservation-start"
            buttonRef={startRef}
            label={t("start")}
            value={start}
            onChange={(value) => {
              onStartChange(value);
              setShowApplied(false);
            }}
          />
        </div>

        <div
          className={cn(
            "-mx-1 space-y-1.5 px-1 py-0.5 sm:order-3",
            showApplied && "field-flash",
          )}
        >
          <span className="text-xs">{t("duration")}</span>
          <Select
            aria-label={t("duration")}
            selectedKey={String(hours)}
            onSelectionChange={(key) => {
              onHoursChange(Number(key) || 1);
              setShowApplied(false);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[1, 2, 3, 4, 5, 6].map((value) => (
                <SelectItem key={value} id={String(value)}>
                  {t("durationUnit", { count: value })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-end sm:order-4">
          <Button
            type="button"
            onClick={submit}
            variant={draftInvalid ? "destructive" : "default"}
            isDisabled={create.isPending || !clientId}
          >
            {create.isPending ? t("reserving") : t("reserve")}
          </Button>
        </div>
      </form>

      {notice ? (
        <Alert variant={notice.kind === "error" ? "destructive" : "default"}>
          <AlertDescription>{notice.text}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <h3 className="text-xs font-medium">{t("myReservations")}</h3>
        {mine.isPending || !clientId ? (
          <Skeleton className="h-12" />
        ) : mine.data?.length ? (
          <ul className="space-y-1.5">
            {mine.data.map((reservation) => {
              const place = chargerFor(reservation.chargerId);
              return (
              <li
                key={reservation.id}
                onMouseEnter={() => onHover(reservation.id)}
                onMouseLeave={() => onHover(null)}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 border bg-background/40 px-2.5 py-2",
                  hoveredId === reservation.id && "bg-sky-700/70 text-white",
                )}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium">
                    {chargerName(reservation.chargerId)}
                  </div>
                  <div
                    className={cn(
                      "text-[10px] tabular-nums",
                      hoveredId === reservation.id
                        ? "text-white/80"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatDateTime(reservation.startsAt, intlLocale)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    className="text-foreground"
                    onClick={() =>
                      setNavigatingId(
                        navigatingId === reservation.id ? null : reservation.id,
                      )
                    }
                  >
                    <RiNavigationLine />
                    {t("navigate")}
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    isDisabled={cancel.isPending}
                    onClick={() => {
                      setNavigatingId(null);
                      onCancel(reservation.id);
                    }}
                  >
                    {cancel.isPending && cancel.variables?.id === reservation.id
                      ? t("cancelling")
                      : t("cancel")}
                  </Button>
                </div>
                {navigatingId === reservation.id && place ? (
                  <div className="flex w-full flex-wrap gap-1.5 border-t pt-2">
                    <LinkButton
                      href={googleMapsUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      size="xs"
                      variant="outline"
                      className="text-foreground"
                    >
                      Google Maps
                    </LinkButton>
                    <LinkButton
                      href={wazeUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      size="xs"
                      variant="outline"
                      className="text-foreground"
                    >
                      Waze
                    </LinkButton>
                    <LinkButton
                      href={appleMapsUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      size="xs"
                      variant="outline"
                      className="text-foreground"
                    >
                      Apple Maps
                    </LinkButton>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => setNavigatingId(null)}
                    >
                      {t("close")}
                    </Button>
                  </div>
                ) : null}
              </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">{t("noReservations")}</p>
        )}
      </div>
    </div>
  );
}
