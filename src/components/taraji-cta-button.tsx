import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { tarajiCtaClass, type TarajiCtaSize } from "../lib/taraji-cta";

type SharedProps = {
  size?: TarajiCtaSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
};

export function TarajiCtaButton({
  size = "md",
  fullWidth,
  className,
  children,
  ...props
}: SharedProps & ComponentPropsWithoutRef<"button">) {
  return (
    <button
      type="button"
      className={tarajiCtaClass(size, { fullWidth, className })}
      {...props}
    >
      {children}
    </button>
  );
}

export function TarajiCtaLink({
  size = "md",
  fullWidth,
  className,
  children,
  ...props
}: SharedProps & ComponentPropsWithoutRef<typeof Link>) {
  return (
    <Link className={tarajiCtaClass(size, { fullWidth, className })} {...props}>
      {children}
    </Link>
  );
}
