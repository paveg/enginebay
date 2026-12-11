import { Link } from "@void/react";
import type { ErrorPageProps } from "@void/react";
import { Stack } from "../src/ui";

const ErrorPage = ({ error }: ErrorPageProps) => (
	<Stack gap={4}>
		<h1>Something went wrong ({error.status})</h1>
		<p>{error.message}</p>
		<Link href="/">Back to the start</Link>
	</Stack>
);

export default ErrorPage;
