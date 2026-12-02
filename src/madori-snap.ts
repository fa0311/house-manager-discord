// The floor plan of the house with the current state of its devices, drawn by madori-snap.
export const fetchFloorplan = async (url: string) => {
  const response = await fetch(new URL("/floorplan.png", url), { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`madori-snap answered ${response.status} to /floorplan.png: ${await response.text()}`);
  }
  return Buffer.from(await response.arrayBuffer());
};
