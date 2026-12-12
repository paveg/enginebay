import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonProps = {
	children: ReactNode;
	variant?: "primary" | "secondary";
	type?: "button" | "submit";
	disabled?: boolean;
	onClick?: () => void | Promise<void>;
	expanded?: boolean;
	controls?: string;
	label?: string;
};

export const Button = ({
	children,
	variant = "primary",
	type = "button",
	disabled,
	onClick,
	expanded,
	controls,
	label,
}: ButtonProps) => (
	<BaseButton
		type={type}
		disabled={disabled}
		focusableWhenDisabled
		onClick={onClick === undefined ? undefined : () => void onClick()}
		className={styles.button}
		data-variant={variant}
		aria-expanded={expanded}
		aria-controls={controls}
		aria-label={label}
	>
		{children}
	</BaseButton>
);
