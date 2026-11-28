"use client";

import { RiMoonLine, RiSunLine } from "@remixicon/react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useI18n, type Locale } from "@/lib/i18n";

const locales: Locale[] = ["pl", "en"];

export function LocaleSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div role="group" aria-label={t("language")} className="flex gap-0.5">
      {locales.map((value) => (
        <Button
          key={value}
          type="button"
          size="xs"
          variant={locale === value ? "default" : "outline"}
          aria-pressed={locale === value}
          onClick={() => setLocale(value)}
        >
          {value.toUpperCase()}
        </Button>
      ))}
    </div>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useI18n();

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label={t("toggleTheme")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <RiSunLine className="size-4 dark:hidden" />
      <RiMoonLine className="hidden size-4 dark:block" />
    </Button>
  );
}
