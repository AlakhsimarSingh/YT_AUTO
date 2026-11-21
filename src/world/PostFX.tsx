import { useFrame, useThree } from "@react-three/fiber";
import {
  BlendFunction,
  BloomEffect,
  BrightnessContrastEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "./layout";

export type PostFXSettings = {
  focusTarget: Vec3;
  focusRange?: number;
  bokehScale?: number;
  bloom?: number;
  bloomThreshold?: number;
  saturation?: number;
  contrast?: number;
  vignette?: number;
  grain?: number;
};

// Cinematic post stack: depth of field → bloom → ACES tone mapping → grade
// → vignette → film grain.
//
// Built synchronously instead of using @react-three/postprocessing's
// <EffectComposer>, which creates its composer in an effect. Remotion renders
// exactly one advance() per frame, so an async composer misses that frame and
// the canvas comes out blank.
export const PostFX: React.FC<PostFXSettings> = ({
  focusTarget,
  focusRange = 2.2,
  bokehScale = 3,
  bloom = 0.75,
  bloomThreshold = 0.72,
  saturation = 0.08,
  contrast = 0.07,
  vignette = 0.6,
  grain = 0.035,
}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  const fx = useMemo(() => {
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    const dof = new DepthOfFieldEffect(camera, { worldFocusRange: focusRange, bokehScale });
    dof.target = new THREE.Vector3();
    const bloomFx = new BloomEffect({
      intensity: bloom,
      luminanceThreshold: bloomThreshold,
      luminanceSmoothing: 0.25,
      mipmapBlur: true,
    });
    const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
    noise.blendMode.opacity.value = grain;

    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new EffectPass(camera, dof));
    composer.addPass(
      new EffectPass(
        camera,
        bloomFx,
        new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
        new HueSaturationEffect({ saturation }),
        new BrightnessContrastEffect({ brightness: 0.01, contrast }),
        new VignetteEffect({ offset: 0.28, darkness: vignette }),
        noise,
      ),
    );
    return { composer, dof };
  }, [gl, scene, camera, focusRange, bokehScale, bloom, bloomThreshold, saturation, contrast, vignette, grain]);

  useEffect(() => () => fx.composer.dispose(), [fx]);

  useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping;
    fx.composer.setSize(size.width, size.height);
  }, [gl, fx, size.width, size.height]);

  fx.dof.target!.set(...focusTarget);

  useFrame((_, delta) => {
    fx.composer.render(delta);
  }, 1);

  return null;
};
