export const engineFiles = import.meta.glob<unknown>("../../engines/*.json", {
	eager: true,
	import: "default",
});
