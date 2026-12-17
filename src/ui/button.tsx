import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * primary: ink fill, the default call to action.
 * signal: chartreuse fill, reserved for AI and agent actions.
 * outline / ghost: secondary actions. danger: destructive actions.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-medium",
    "transition-[background-color,color,box-shadow,transform] duration-150 ease-out",
    "active:translate-y-px disabled:pointer-events-none disabled:opacity-45",
    "[&_svg]:size-[1.1em] [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-ink font-semibold text-ink-inverse shadow-[inset_0_1px_0_oklch(100%_0_0/0.14),var(--shadow-1)] hover:bg-ink-2",
        signal:
          "bg-signal font-bold tracking-[-0.01em] text-signal-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_-2px_0_rgb(0_0_0/0.10),0_10px_28px_-12px_color-mix(in_oklab,var(--signal)_85%,transparent)] hover:bg-signal-hover disabled:bg-surface-3 disabled:text-ink-3 disabled:opacity-100 disabled:shadow-none",
        outline:
          "border border-line-strong bg-surface text-ink shadow-1 hover:border-ink-3 hover:bg-surface-2",
        ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
        danger: "bg-danger text-white hover:brightness-95",
        link: "h-auto px-0 text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink",
      },
      size: {
        sm: "h-8 rounded-[8px] px-3 text-[13px]",
        md: "h-10 rounded-control px-4 text-sm",
        lg: "h-12 rounded-[12px] px-5 text-[15px]",
        xl: "h-14 rounded-[14px] px-7 text-base",
        icon: "size-9 rounded-control",
        "icon-sm": "size-7 rounded-[7px]",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, type, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
    />
  );
});
