"use client";

import * as React from "react";
import {
  CalendarDate,
  getLocalTimeZone,
  Time,
} from "@internationalized/date";
import { RiCalendarLine } from "@remixicon/react";
import {
  DateInput,
  DateSegment,
  Label,
  TimeField,
} from "react-aria-components";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { formatDateTime, minInputValue } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type DateTimePickerProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  id?: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
};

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
  const minDate = new Date(minInputValue());
  const selectedDate = date
    ? new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
    : undefined;
  const minCalendar = new CalendarDate(
    minDate.getFullYear(),
    minDate.getMonth() + 1,
    minDate.getDate(),
  );
  const time = new Time(date?.getHours() ?? 9, date?.getMinutes() ?? 0);

  function emit(next: Date) {
    next.setSeconds(0, 0);
    onChange(next.toISOString());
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
      <Popover className="w-auto p-0">
        <div className="flex flex-col gap-2">
          <Calendar
            value={selectedDate}
            minValue={minCalendar}
            onChange={(next) => {
              if (!next) return;
              const picked = next.toDate(getLocalTimeZone());
              picked.setHours(date?.getHours() ?? 9, date?.getMinutes() ?? 0, 0, 0);
              emit(picked);
            }}
          />
          <div className="border-t px-2 pb-1 pt-2">
            <TimeField
              hourCycle={24}
              granularity="minute"
              value={time}
              onChange={(next) => {
                if (!next) return;
                const base = date ?? minDate;
                base.setHours(next.hour, next.minute, 0, 0);
                emit(base);
              }}
              className="flex flex-col gap-1"
            >
              <Label className="text-[10px] text-muted-foreground">
                {t("time")}
              </Label>
              <DateInput className="flex w-fit gap-0.5 border bg-background p-1 text-xs tabular-nums">
                {(segment) => (
                  <DateSegment
                    segment={segment}
                    className="rounded-none px-0.5 text-xs tabular-nums outline-none focus:bg-primary focus:text-primary-foreground"
                  />
                )}
              </DateInput>
            </TimeField>
          </div>
        </div>
      </Popover>
    </PopoverTrigger>
  );
}
