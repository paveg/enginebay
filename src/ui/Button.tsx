import { Button as BaseButton } from "@base-ui/react/button";
import type { ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonProps = {
	children: ReactNode;
	variant?: "primary" | "secondary";
	type?: "button" | "submit";
	disabled?: boolean;
	onClick?: () => void | Promise<void>;
};

export const Button = ({
	children,
	variant = "primary",
	type = "button",
	disabled,
	onClick,
}: ButtonProps) => (
	<BaseButton
		type={type}
		disabled={disabled}
		focusableWhenDisabled
		onClick={onClick === undefined ? undefined : () => void onClick()}
		className={styles.button}
		data-variant={variant}
	>
		{children}
	</BaseButton>
);
