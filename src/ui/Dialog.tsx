import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import styles from "./Dialog.module.css";

export type DialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	children: ReactNode;
};

export const Dialog = ({ open, onOpenChange, title, children }: DialogProps) => (
	<BaseDialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
		<BaseDialog.Portal>
			<BaseDialog.Backdrop className={styles.backdrop} />
			<BaseDialog.Popup className={styles.popup}>
				<BaseDialog.Title className={styles.title}>{title}</BaseDialog.Title>
				{children}
			</BaseDialog.Popup>
		</BaseDialog.Portal>
	</BaseDialog.Root>
);
