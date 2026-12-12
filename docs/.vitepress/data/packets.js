// Aggregates per-protocol packet flow definitions under ./flows/*.json for Vite/VitePress.
const modules = import.meta.glob("./flows/*.json", { eager: true, import: "default" });

const packetsData = {};
for (const [filePath, spec] of Object.entries(modules)) {
  const fallbackId = filePath.split("/").pop().replace(/\.json$/, "");
  const id = spec && spec.id ? spec.id : fallbackId;
  packetsData[id] = spec;
}

export default packetsData;
