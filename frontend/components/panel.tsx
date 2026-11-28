import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PanelProps = {
  index: string;
  title: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function Panel({
  index,
  title,
  icon,
  className,
  children,
}: PanelProps) {
  return (
    <Card className={cn("gap-0 py-0 shadow-sm", className)}>
      <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-[10px] leading-none text-muted-foreground">
            {index}
          </span>
          <h2 className="truncate text-[11px] font-semibold tracking-[0.14em] uppercase">
            {title}
          </h2>
        </div>
        {icon ? <span className="text-muted-foreground">{icon}</span> : null}
      </div>
      <CardContent className="min-w-0 flex-1 p-3 sm:p-4">{children}</CardContent>
    </Card>
  );
}
