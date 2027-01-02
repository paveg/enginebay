import { useDisclosure } from "@mantine/hooks";
import { Link } from "@void/react";
import {
	Button,
	Colophon,
	CycleFigure,
	Dialog,
	EngineIndex,
	EngineNav,
	EngineIndexMark,
	EngineStage,
	Masthead,
	PartsList,
	References,
	RotorDrawing,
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
			<Sheet>
				<RotorDrawing
					radiusMm={105}
					eccentricityMm={15}
					widthMm={80}
					callouts={[
						{ item: 1, spot: "housing" },
						{ item: 2, spot: "rotor" },
						{ item: 3, spot: "shaft" },
					]}
					label="Sample rotor drawing"
				/>
			</Sheet>
			<Sheet>
				<CycleFigure
					shape={{
						kind: "piston",
						boreMm: 86,
						strokeMm: 86,
						rodMm: 142,
						compression: 8.5,
						cooling: "water",
						follower: "bucket",
						valvetrain: "overhead-cam",
						camsPerHead: 2,
						camDrive: "crank",
						firingOrder: [1, 5, 3, 6, 2, 4],
						banks: [{ n: 1, axisDeg: 0, offsetDeg: 0 }],
						injection: "port",
						plugs: 1,
						turbo: "sequential",
						valveLift: "fixed",
					}}
					callouts={[{ item: 1, spot: "piston" }]}
					label="Sample four-stroke cycle"
				/>
			</Sheet>
			<Sheet>
				<CycleFigure
					shape={{
						kind: "piston",
						boreMm: 130,
						strokeMm: 150,
						rodMm: 300,
						compression: 7.2,
						cooling: "air",
						follower: "rocker",
						valvetrain: "pushrod",
						camsPerHead: 2,
						camDrive: "crank",
						firingOrder: [1, 3, 5, 7, 2, 4, 6],
						banks: [{ n: 1, axisDeg: 0, offsetDeg: 0 }],
						injection: "carburettor",
						plugs: 2,
						valveLift: "fixed",
					}}
					callouts={[{ item: 1, spot: "cam" }]}
					label="Sample pushrod cycle"
				/>
			</Sheet>
			<Sheet>
				<CycleFigure
					shape={{
						kind: "rotary",
						radiusMm: 105,
						eccentricityMm: 15,
						widthMm: 80,
						rotors: 2,
						compression: 9,
					}}
					label="Sample rotor cycle"
				/>
			</Sheet>
			<EngineStage
				spec={{
					layout: "flat",
					cylinders: 4,
					numbering: "alternate",
					cooling: "water",
					induction: "natural",
					firingOrder: [1, 3, 2, 4],
					valvesPerCylinder: 4,
					rods: "side-by-side",
					camsPerHead: 2,
					camDrive: "crank",
					plugsPerCylinder: 1,
					follower: "bucket",
					boreMm: 90,
					strokeMm: 70,
					rodMm: 130,
				}}
				label="Sample flat four"
				parts={[
					{ item: 1, name: "Crankcase", qty: 2, stage: "case" },
					{ item: 2, name: "Crankshaft", qty: 1, stage: "crank" },
				]}
			>
				<h2>Sample stage</h2>
			</EngineStage>
			<PartsList
				parts={[
					{ item: 1, name: "Crankcase", qty: 2, stage: "case" },
					{ item: 2, name: "Crankshaft", qty: 1, stage: "crank" },
					{
						item: 3,
						name: "Oil pump",
						qty: 1,
						note: "Shown as the second line of a signature part.",
					},
				]}
			/>
			<References
				sources={[
					{
						publisher: "Example",
						title: "Sample engine article",
						url: "https://example.com/engine",
					},
				]}
			/>
			<EngineNav
				prev={{ href: "/engines/sample", name: "Previous engine", code: "P1" }}
				next={{ href: "/engines/sample", name: "Next engine", code: "N1" }}
			/>
			<EngineIndexMark label="Sample crank, rod and piston" />
			<EngineIndex
				groups={[
					{
						title: "Flat",
						engines: [
							{
								slug: "sample",
								sheet: 1,
								code: "S-1",
								name: "Sample flat four",
								layout: "Flat 4",
								displacementCc: 1998,
								years: { from: 2012, to: 2020 },
								drawing: { kind: "piston", boreMm: 86, strokeMm: 86, rodMm: 130, cooling: "water" },
							},
						],
					},
					{
						title: "Rotary",
						engines: [
							{
								slug: "sample-rotary",
								sheet: 2,
								code: "S-2",
								name: "Sample rotary",
								layout: "2-rotor",
								displacementCc: 1308,
								years: { from: 1992, to: 2002 },
								drawing: { kind: "rotor", radiusMm: 105, eccentricityMm: 15, widthMm: 80 },
							},
						],
					},
				]}
			/>
			<Stack gap={4}>
				<Button>Primary</Button>
				<Button variant="secondary">Secondary</Button>
				<Button onClick={open}>Open dialog</Button>
				<Dialog open={opened} onOpenChange={(next) => (next ? open() : close())} title="Dialog">
					<p>State comes from useDisclosure (@mantine/hooks).</p>
					<Button onClick={close}>Close</Button>
				</Dialog>
			</Stack>
			<Colophon
				cells={[
					{ label: "Archive", content: "Colophon" },
					{ label: "Units", content: "All dimensions in mm." },
				]}
			/>
		</Stack>
	);
};

export default GalleryPage;
