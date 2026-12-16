import { Composition, type CalculateMetadataFunction } from "remotion";
import { createEmptyProject } from "../model/factory";
import { parseProject } from "../model/schema";
import { msToFrames, projectDurationMs } from "../model/time";
import { VidyComposition, type VidyCompositionProps } from "./Composition";

export const VIDY_COMPOSITION_ID = "vidy";

/** Validates the incoming project and derives the composition's size, fps and length from it. */
export const calculateVidyMetadata: CalculateMetadataFunction<VidyCompositionProps> = ({ props }) => {
  const project = parseProject(props.project);
  return {
    durationInFrames: Math.max(1, msToFrames(projectDurationMs(project), project.fps)),
    width: project.width,
    height: project.height,
    fps: project.fps,
    props: { ...props, project },
  };
};

const defaultProps: VidyCompositionProps = {
  project: createEmptyProject({ id: "default", name: "Empty project" }),
  watermark: false,
};

/** Root for registerRoot (see ./entry.ts); this is what the server renderer bundles. */
export function RemotionRoot() {
  return (
    <Composition
      id={VIDY_COMPOSITION_ID}
      component={VidyComposition}
      defaultProps={defaultProps}
      calculateMetadata={calculateVidyMetadata}
    />
  );
}
