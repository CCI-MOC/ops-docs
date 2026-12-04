export default {
	toc: true,
	eleventyComputed: {
		tags: (data) =>
			data.page.inputPath.endsWith("/README.md") ? ["production-change"] : [],
	},
};
