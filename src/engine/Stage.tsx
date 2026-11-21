import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useLayoutEffect } from "react";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import type { Vec3 } from "../world/layout";

// ThreeCanvas with the settings every Willowmere shot needs. preserveDrawingBuffer
// is required or Remotion captures a cleared (blank) canvas.
export const Stage: React.FC<React.PropsWithChildren<{ width?: number; height?: number }>> = ({ children, width, height }) => {
  const config = useVideoConfig();
  return (
    <ThreeCanvas
      width={width ?? config.width}
      height={height ?? config.height}
      shadows={{ type: THREE.PCFSoftShadowMap }}
      gl={{ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      camera={{ fov: 38, position: [0, 2, 10] }}
    >
      {children}
    </ThreeCanvas>
  );
};

export type CameraShot = { pos: Vec3; look: Vec3; roll?: number; fov?: number };

export const CameraRig: React.FC<CameraShot> = ({ pos, look, roll = 0, fov = 38 }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.lookAt(...look);
    camera.rotateZ(roll);
    camera.fov = fov;
    camera.near = 0.1;
    camera.far = 500;
    camera.updateProjectionMatrix();
  });
  return null;
};
