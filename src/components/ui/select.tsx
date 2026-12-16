import * as React from "react";
import { cn } from "@/lib/utils";

const NativeSelect = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-9 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm text-[#111827] transition-colors duration-state focus-visible:outline-none focus-visible:border-[#EA3815] focus-visible:ring-2 focus-visible:ring-[#EA3815]/20 disabled:cursor-not-allowed disabled:bg-[#EEF2F7] disabled:opacity-65 dark:border-white/15 dark:bg-[#0B0F19] dark:text-[#F8FAFC] dark:focus-visible:border-[#FF4D2D] dark:disabled:bg-white/5",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
NativeSelect.displayName = "NativeSelect";

export { NativeSelect };
