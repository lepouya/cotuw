// Bakes 3:2 studio-lit 3D renders of every playable unit and building into
// src/ui/portraits/<id>.jpg using the same GLBs and surface textures as play.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import type { Browser } from "playwright";
import { createServer } from "vite";

import type { BakedPortraitId } from "../src/ui/actor-portrait.ts";

type CameraPreset = {
  alpha: number;
  beta: number;
  radiusScale: number;
  targetYOffset?: number;
};

type PortraitSpec = CameraPreset & {
  id: BakedPortraitId;
  faction: "arc" | "circle";
  /** Renders this actor's model; otherwise the actor naming this portrait. */
  actor?: string;
};

const PORT = 4181;
const WIDTH = 240;
const HEIGHT = 160;
const OUTPUT_DIR = path.resolve("src/ui/portraits");

const ARC_BUILDING: CameraPreset = {
  alpha: 1.03,
  beta: 1.06,
  radiusScale: 1.24,
};
const CIRCLE_BUILDING: CameraPreset = {
  alpha: 1.07,
  beta: 1.1,
  radiusScale: 1.26,
};
const INFANTRY: CameraPreset = {
  alpha: 1.25,
  beta: 1.32,
  radiusScale: 1.28,
  targetYOffset: 0.02,
};

const portrait = (
  faction: "arc" | "circle",
  camera: CameraPreset,
  overrides?: Partial<Omit<PortraitSpec, "id" | "faction">>,
): Omit<PortraitSpec, "id"> => ({ faction, ...camera, ...overrides });

/** A render recipe for every baked portrait the sidebar shows. */
const RECIPES: Record<BakedPortraitId, Omit<PortraitSpec, "id">> = {
  // ARC buildings & vehicles
  headquarters: portrait("arc", ARC_BUILDING, {
    actor: "arc-command-center-prototype",
    alpha: 1.05,
    beta: 1.05,
  }),
  refinery: portrait("arc", ARC_BUILDING, {
    actor: "arc-materials-refinery",
    alpha: 1.0,
  }),
  "arc-field-barracks": portrait("arc", ARC_BUILDING),
  "arc-relay-station": portrait("arc", ARC_BUILDING, {
    beta: 1.08,
    radiusScale: 1.26,
  }),
  "arc-sentry-turret": portrait("arc", ARC_BUILDING, {
    alpha: 0.92,
    beta: 1.08,
    radiusScale: 1.22,
  }),
  harvester: portrait(
    "arc",
    { alpha: 0.88, beta: 1.12, radiusScale: 1.2 },
    { actor: "arc-harvester" },
  ),
  // ARC infantry
  "arc-trooper": portrait("arc", INFANTRY),
  "arc-scout": portrait("arc", INFANTRY),
  "arc-medic": portrait("arc", INFANTRY),
  "arc-mechanic": portrait("arc", INFANTRY),
  "arc-demolition-trooper": portrait("arc", INFANTRY, { radiusScale: 1.24 }),
  // Circle buildings & vehicles
  "circle-heartgrove": portrait("circle", CIRCLE_BUILDING, {
    alpha: 1.12,
    beta: 1.16,
    radiusScale: 1.3,
  }),
  "circle-conservatory": portrait("circle", CIRCLE_BUILDING, {
    alpha: 1.05,
    beta: 1.08,
    radiusScale: 1.24,
  }),
  "circle-musterhall": portrait("circle", CIRCLE_BUILDING, {
    beta: 1.12,
    radiusScale: 1.34,
  }),
  "circle-construct-nursery": portrait("circle", CIRCLE_BUILDING, {
    radiusScale: 1.34,
  }),
  "circle-thornspire": portrait("circle", CIRCLE_BUILDING, {
    alpha: 1.05,
    beta: 1.18,
    radiusScale: 1.54,
    targetYOffset: 0.04,
  }),
  "circle-briar-ram": portrait("circle", {
    alpha: 0.85,
    beta: 1.14,
    radiusScale: 1.22,
  }),
  // Circle infantry
  "circle-cultivator": portrait("circle", INFANTRY),
  "circle-sentinel": portrait("circle", INFANTRY),
  "circle-wayfinder": portrait("circle", INFANTRY),
  "circle-healer": portrait("circle", INFANTRY),
  "circle-artificer": portrait("circle", INFANTRY),
};

const PORTRAITS: readonly PortraitSpec[] = Object.entries(RECIPES).map(
  ([id, recipe]) => ({ id: id as BakedPortraitId, ...recipe }),
);

const STUDIO_HTML = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body { margin: 0; padding: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: #0f1e22; }
    canvas { width: ${WIDTH}px; height: ${HEIGHT}px; display: block; }
  </style>
</head>
<body>
  <canvas id="c" width="${WIDTH}" height="${HEIGHT}"></canvas>
  <script type="module">
    import {
      ArcRotateCamera,
      Color3,
      Color4,
      DirectionalLight,
      Engine,
      HemisphericLight,
      PBRMaterial,
      Scene,
      SceneLoader,
      Vector3,
    } from "@babylonjs/core";
    import "@babylonjs/loaders/glTF";
    import { currentContentPack } from "/src/content/packs.ts";
    import { resolveSurfaces } from "/src/content/surfaces.ts";
    import { applyModelSurfaces } from "/src/render/model-textures.ts";
    import { isOwnerMaterial } from "/src/render/owner-materials.ts";

    const pack = currentContentPack("base");

    const canvas = document.getElementById("c");
    const engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true,
    });

    window.renderPortrait = async (spec) => {
      const scene = new Scene(engine);
      scene.clearColor =
        spec.faction === "arc"
          ? new Color4(0.08, 0.14, 0.17, 1)
          : new Color4(0.08, 0.15, 0.13, 1);

      const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, 0.3), scene);
      hemi.intensity = 0.85;
      hemi.diffuse = new Color3(0.76, 0.87, 0.92);
      hemi.groundColor = new Color3(0.14, 0.2, 0.22);

      const key = new DirectionalLight(
        "key",
        new Vector3(-0.6, -0.85, -0.55).normalize(),
        scene,
      );
      key.intensity = 2.4;
      key.diffuse = new Color3(1.0, 0.9, 0.74);

      const rim = new DirectionalLight(
        "rim",
        new Vector3(0.75, -0.25, 0.65).normalize(),
        scene,
      );
      rim.intensity = 1.45;
      rim.diffuse =
        spec.faction === "arc"
          ? new Color3(0.45, 0.85, 0.98)
          : new Color3(0.42, 0.95, 0.78);

      const presentation = spec.actor
        ? pack.presentation[spec.actor]
        : Object.values(pack.presentation).find(({ portrait }) => portrait === spec.id);
      const graphics = presentation?.model?.glb ?? presentation?.building?.glb;
      if (!graphics) throw new Error(\`No base-pack model for portrait \${spec.id}\`);
      const slash = graphics.url.lastIndexOf("/");
      const result = await SceneLoader.ImportMeshAsync(
        "",
        "/" + graphics.url.slice(0, slash + 1),
        graphics.url.slice(slash + 1),
        scene,
      );

      for (const group of result.animationGroups) group.stop();
      const idle = result.animationGroups.find((g) => g.name === "idle");
      if (idle) {
        idle.start(false, 1, idle.from, idle.from);
        idle.goToFrame(idle.from);
        idle.stop();
      }

      const visible = [];
      for (const mesh of result.meshes) {
        const lower = mesh.name.toLowerCase();
        if (
          lower.includes("damage-moderate") ||
          lower.includes("damage-critical")
        ) {
          mesh.setEnabled(false);
          continue;
        }
        if (mesh.getTotalVertices() > 0) visible.push(mesh);
      }

      for (const mesh of visible) {
        const mat = mesh.material;
        if (!(mat instanceof PBRMaterial)) continue;
        if (isOwnerMaterial(mat.name.toLowerCase())) {
          mat.albedoColor = (
            spec.faction === "arc"
              ? Color3.FromHexString("#5b8fd4")
              : Color3.FromHexString("#4ec492")
          ).toLinearSpace();
        }
      }

      await applyModelSurfaces(
        scene,
        visible,
        resolveSurfaces(pack.surfaces, graphics.surfaces),
      );
      await scene.whenReadyAsync();

      let min = new Vector3(Infinity, Infinity, Infinity);
      let max = new Vector3(-Infinity, -Infinity, -Infinity);
      for (const mesh of visible) {
        mesh.computeWorldMatrix(true);
        const box = mesh.getBoundingInfo().boundingBox;
        min = Vector3.Minimize(min, box.minimumWorld);
        max = Vector3.Maximize(max, box.maximumWorld);
      }
      const center = min.add(max).scale(0.5);
      const size = max.subtract(min);
      if (spec.targetYOffset) center.y += size.y * spec.targetYOffset;
      const diag = Math.hypot(size.x, size.y, size.z);

      const camera = new ArcRotateCamera(
        "cam",
        spec.alpha,
        spec.beta,
        diag * spec.radiusScale,
        center,
        scene,
      );
      camera.fov = 0.62;
      camera.minZ = 0.05;
      scene.activeCamera = camera;

      await scene.whenReadyAsync();
      for (let i = 0; i < 6; i++) scene.render();
      const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      scene.dispose();
      return dataUrl;
    };
  </script>
</body>
</html>`;

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const server = await createServer({
  server: { host: "127.0.0.1", port: PORT, strictPort: true },
  logLevel: "silent",
  plugins: [
    {
      name: "portrait-studio",
      configureServer(srv) {
        srv.middlewares.use(async (req, res, next) => {
          if (req.url === "/portrait-studio.html") {
            const html = await srv.transformIndexHtml(req.url, STUDIO_HTML);
            res.setHeader("Content-Type", "text/html");
            res.end(html);
            return;
          }
          next();
        });
      },
    },
  ],
});
await server.listen();

let browser: Browser | undefined;
try {
  browser = await chromium.launch({ channel: "chromium" });
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
  });
  page.on("pageerror", (error) => {
    console.error("Studio page error:", error);
  });

  await page.goto(`http://127.0.0.1:${PORT}/portrait-studio.html`);
  await page.waitForFunction(
    () =>
      typeof (window as unknown as { renderPortrait?: unknown })
        .renderPortrait === "function",
  );

  for (const spec of PORTRAITS) {
    const dataUrl = await page.evaluate(
      (cfg) =>
        (
          window as unknown as {
            renderPortrait: (s: PortraitSpec) => Promise<string>;
          }
        ).renderPortrait(cfg),
      spec,
    );
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");
    fs.writeFileSync(
      path.join(OUTPUT_DIR, `${spec.id}.jpg`),
      Buffer.from(base64, "base64"),
    );
  }
  console.log(`Baked ${PORTRAITS.length} portraits into ${OUTPUT_DIR}`);
} finally {
  try {
    await browser?.close();
  } finally {
    await server.close();
  }
}
