import { Link } from "@void/react";
import type { ErrorPageProps } from "@void/react";
import { Stack } from "../src/ui";

const NotFoundPage = ({ error }: ErrorPageProps) => (
	<Stack gap={4}>
		<h1>Not found</h1>
		<p>{error.message}</p>
		<Link href="/">Back to the start</Link>
	</Stack>
);

export default NotFoundPage;
