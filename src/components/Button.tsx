import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "tertiary";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  block?: boolean;
  icon?: ReactNode;
}

/** Primary, secondary and tertiary actions. Status colours never mark actions (D5). */
export function Button({ variant = "secondary", block = false, icon, className, children, type = "button", ...rest }: ButtonProps) {
  const cls = [styles.button, styles[variant], block ? styles.block : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <button type={type} className={cls} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name; required because the button shows only an icon. */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
}

export function IconButton({ label, icon, variant = "tertiary", className, type = "button", ...rest }: IconButtonProps) {
  const cls = [styles.button, styles[variant], styles.icon, className ?? ""].filter(Boolean).join(" ");
  return (
    <button type={type} className={cls} aria-label={label} title={label} {...rest}>
      {icon}
    </button>
  );
}
