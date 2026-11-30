"use client";

import * as React from "react";
import { BOOKING_HORIZON_DAYS } from "@spyrosoft/shared";
import { RiCalendarLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type DateTimePickerProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  id?: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
};

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function allowedDays(now = new Date()) {
  const first = new Date(now);
  first.setHours(0, 0, 0, 0);
  return Array.from({ length: BOOKING_HORIZON_DAYS }, (_, index) => {
    const day = new Date(first);
    day.setDate(day.getDate() + index);
    return day;
  });
}

export function timeChoices(selected: Date, now: Date) {
  const today = sameDay(selected, now);
  const exhausted = today && now.getHours() === 23 && now.getMinutes() >= 30;
  const base = exhausted ? new Date(selected.getTime() + 86_400_000) : new Date(selected);
  const isBaseToday = sameDay(base, now);
  const firstHour = isBaseToday ? now.getHours() + (now.getMinutes() < 30 ? 0 : 1) : 0;
  const hours = Array.from(
    { length: Math.max(0, 24 - firstHour) },
    (_, index) => index + firstHour,
  );
  const minutes = (hour: number) =>
    isBaseToday && hour === now.getHours() && now.getMinutes() < 30
      ? ["30"]
      : ["00", "30"];
  return { base, hours, minutes };
}

export function DateTimePicker({
  label,
  value,
  onChange,
  id,
  buttonRef,
}: DateTimePickerProps) {
  const { t, intlLocale } = useI18n();
  const [open, setOpen] = React.useState(false);
  const date = value ? new Date(value) : undefined;
  const now = new Date();
  const days = allowedDays(now);
  const choices = timeChoices(date ?? now, now);
  const hour = date?.getHours();
  const chosenHour =
    hour !== undefined && choices.hours.includes(hour) ? hour : undefined;
  const minuteOptions = chosenHour === undefined ? ["00", "30"] : choices.minutes(chosenHour);
  const minute = date?.getMinutes();
  const chosenMinute =
    minute !== undefined && minuteOptions.includes(String(minute).padStart(2, "0"))
      ? String(minute).padStart(2, "0")
      : undefined;

  function emit(next: Date) {
    next.setSeconds(0, 0);
    onChange(next.toISOString());
  }

  function setTime(nextHour?: number, nextMinute?: string) {
    const selectedHour = nextHour ?? chosenHour ?? choices.hours[0];
    if (selectedHour === undefined) return;
    const allowed = choices.minutes(selectedHour);
    const selectedMinute =
      nextMinute ??
      (chosenMinute && allowed.includes(chosenMinute) ? chosenMinute : allowed[0]) ??
      "00";
    const next = new Date(choices.base);
    next.setHours(selectedHour, Number(selectedMinute), 0, 0);
    emit(next);
  }

  function pickDay(day: Date) {
    const picked = new Date(day);
    const pickedChoices = timeChoices(picked, new Date());
    const nextHour =
      chosenHour !== undefined && pickedChoices.hours.includes(chosenHour)
        ? chosenHour
        : (pickedChoices.hours[0] ?? 0);
    const nextMinute = pickedChoices.minutes(nextHour)[0] ?? "00";
    picked.setHours(nextHour, Number(nextMinute), 0, 0);
    emit(picked);
  }

  return (
    <PopoverTrigger isOpen={open} onOpenChange={setOpen}>
      <Button
        id={id}
        ref={buttonRef}
        type="button"
        variant="outline"
        aria-label={label}
        className={cn(
          "w-full justify-start font-normal",
          !value && "text-muted-foreground",
        )}
      >
        <RiCalendarLine className="size-4" />
        {value ? formatDateTime(value, intlLocale) : t("pickDate")}
      </Button>
      <Popover className="mobile-date-popover w-auto p-0">
        <div className="flex flex-col gap-2">
          <div
            role="group"
            aria-label={t("pickDate")}
            className="grid grid-cols-7 gap-1 p-2 pb-0"
          >
            {days.map((day) => {
              const selected = Boolean(date && sameDay(date, day));
              return (
                <Button
                  key={day.getTime()}
                  type="button"
                  size="sm"
                  variant={selected ? "default" : "outline"}
                  aria-pressed={selected}
                  className="h-auto flex-col gap-0 px-1 py-1.5"
                  onClick={() => pickDay(day)}
                >
                  <span className="text-[9px] uppercase opacity-70">
                    {formatDate(day, intlLocale, { weekday: "short" })}
                  </span>
                  <span className="text-xs font-semibold tabular-nums">
                    {formatDate(day, intlLocale, { day: "numeric" })}
                  </span>
                  <span className="text-[9px] uppercase opacity-70">
                    {formatDate(day, intlLocale, { month: "short" })}
                  </span>
                </Button>
              );
            })}
          </div>
          <div className="flex flex-col gap-1 border-t px-2 pb-1 pt-2">
            <span className="text-[10px] text-muted-foreground">{t("time")}</span>
            <div className="flex items-center gap-1">
              <Select
                aria-label={t("hour")}
                placeholder="--"
                selectedKey={chosenHour === undefined ? null : String(chosenHour)}
                onSelectionChange={(key) =>
                  setTime(key === null ? undefined : Number(key))
                }
              >
                <SelectTrigger className="w-16">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-52 min-w-0">
                  {choices.hours.map((value) => (
                    <SelectItem key={value} id={String(value)}>
                      {String(value).padStart(2, "0")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-muted-foreground">:</span>
              <Select
                aria-label={t("minute")}
                placeholder="--"
                selectedKey={chosenMinute ?? null}
                onSelectionChange={(key) =>
                  setTime(undefined, key === null ? undefined : String(key))
                }
              >
                <SelectTrigger className="w-16">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="min-w-0">
                  {minuteOptions.map((value) => (
                    <SelectItem key={value} id={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </Popover>
    </PopoverTrigger>
  );
}
