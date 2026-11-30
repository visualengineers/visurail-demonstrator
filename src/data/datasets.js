import rawStudy from "../observable/space-time/raw_studie.json";

const DATASETS = {
  study_routes: rawStudy,
};

export async function getLocomotives(datasetKey) {
  const dataset = DATASETS[datasetKey];

  if (!dataset) {
    throw new Error(`Unknown dataset: ${datasetKey}`);
  }

  return dataset.lines.map((line) => ({
    route_id: line.id,
    loco_id: line.loco_id,
  }));
}