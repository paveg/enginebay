import type { ReactNode } from "react";
import styles from "./Sheet.module.css";

export type SheetProps = { children: ReactNode };

export const Sheet = ({ children }: SheetProps) => <div className={styles.sheet}>{children}</div>;
