import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-display font-medium transition-[transform,background-color,color,box-shadow,opacity] duration-150 ease-out active:not-disabled:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink",
  {
    variants: {
      variant: {
        primary:
          "bg-pink text-white shadow-[0_8px_20px_-8px_color-mix(in_oklab,var(--color-pink)_80%,transparent)] hover:bg-pink-deep",
        secondary:
          "bg-white/80 text-ink shadow-card backdrop-blur-md hover:shadow-card-hover",
        outline:
          "bg-transparent text-ink shadow-[0_0_0_1.5px_var(--color-line)] hover:shadow-[0_0_0_1.5px_var(--color-pink)] hover:text-pink-deep",
        ghost: "bg-transparent text-ink hover:bg-bg-warm",
        deep: "bg-deep text-deep-fg hover:bg-ink",
        cyan: "bg-cyan text-deep hover:bg-cyan-deep",
      },
      size: {
        sm: "h-9 rounded-full px-3.5 text-sm",
        md: "h-11 rounded-full px-5 text-sm",
        lg: "h-12 rounded-full px-6 text-base",
        icon: "size-11 rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  asChild,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
