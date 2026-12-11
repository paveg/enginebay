import type { ReactNode } from "react";
import styles from "./Colophon.module.css";

export type ColophonProps = { children: ReactNode };

export const Colophon = ({ children }: ColophonProps) => (
	<footer className={styles.colophon}>{children}</footer>
);
