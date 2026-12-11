import { useDisclosure } from "@mantine/hooks";
import { Link } from "@void/react";
import {
	Button,
	Colophon,
	Dialog,
	EngineIndex,
	Masthead,
	PartsList,
	SectionDrawing,
	Sheet,
	Stack,
	TitleBlock,
} from "../../src/ui";

const GalleryPage = () => {
	const [opened, { open, close }] = useDisclosure(false);
	return (
		<Stack gap={8}>
			<h1>Design system</h1>
			<Masthead>
				<Link href="/">Engines</Link>
			</Masthead>
			<Sheet>
				<SectionDrawing
					boreMm={100}
					strokeMm={76.4}
					rodMm={127}
					callouts={[
						{ item: 1, spot: "case" },
						{ item: 2, spot: "crank" },
						{ item: 3, spot: "piston" },
					]}
					label="Sample section drawing"
				/>
				<TitleBlock
					rows={[
						{ label: "Engine", value: "Sample" },
						{ label: "Firing", value: "1-2-3" },
					]}
				/>
			</Sheet>
			<PartsList
				parts={[
					{ item: 1, name: "Crankcase", qty: 2 },
					{ item: 2, name: "Crankshaft", qty: 1 },
				]}
			/>
			<EngineIndex engines={[{ slug: "sample", name: "Sample engine", layout: "Flat 6" }]} />
			<Stack gap={4}>
				<Button>Primary</Button>
				<Button variant="secondary">Secondary</Button>
				<Button onClick={open}>Open dialog</Button>
				<Dialog open={opened} onOpenChange={(next) => (next ? open() : close())} title="Dialog">
					<p>State comes from useDisclosure (@mantine/hooks).</p>
					<Button onClick={close}>Close</Button>
				</Dialog>
			</Stack>
			<Colophon>
				<span>Colophon</span>
			</Colophon>
		</Stack>
	);
};

export default GalleryPage;
