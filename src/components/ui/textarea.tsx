import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[80px] w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#111827] transition-colors duration-state placeholder:text-[#64748B] focus-visible:outline-none focus-visible:border-[#EA3815] focus-visible:ring-2 focus-visible:ring-[#EA3815]/20 disabled:cursor-not-allowed disabled:bg-[#EEF2F7] disabled:opacity-65 dark:border-white/15 dark:bg-[#0B0F19]/80 dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8] dark:focus-visible:border-[#FF4D2D] dark:disabled:bg-white/5",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
