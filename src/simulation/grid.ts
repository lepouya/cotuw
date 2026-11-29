/** Integer coordinates on a tile or corner grid. */
export type TileCoord = { x: number; z: number };

/** Inclusive tile bounds. */
export type TerrainBounds = {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
};

export function isTileCoord(value: unknown): value is TileCoord {
  if (typeof value !== "object" || value === null) return false;
  const { x, z } = value as Partial<TileCoord>;
  return Number.isSafeInteger(x) && Number.isSafeInteger(z);
}

/** Faces a footprint south (-Z) toward the default north-looking camera. */
export const CAMERA_FACING_QUARTER_TURNS = 2;

/** Turns clockwise so +Z becomes +X after one quarter turn. */
export function rotateOffset(
  { x, z }: TileCoord,
  quarterTurns: number,
): TileCoord {
  switch (quarterTurns) {
    case 0:
      return { x, z };
    case 1:
      return { x: z, z: -x };
    case 2:
      return { x: -x, z: -z };
    case 3:
      return { x: -z, z: x };
    default:
      throw new RangeError(`Invalid footprint rotation: ${quarterTurns}.`);
  }
}

export function containsGridPoint(
  x: number,
  z: number,
  width: number,
  height: number,
): boolean {
  return (
    Number.isSafeInteger(x) &&
    Number.isSafeInteger(z) &&
    x >= 0 &&
    z >= 0 &&
    x < width &&
    z < height
  );
}

export function tileBounds(tiles: readonly TileCoord[]): TerrainBounds {
  if (tiles.length === 0) throw new RangeError("Empty tile bounds.");
  return tiles.reduce(
    (bounds, { x, z }) => ({
      minX: Math.min(bounds.minX, x),
      minZ: Math.min(bounds.minZ, z),
      maxX: Math.max(bounds.maxX, x),
      maxZ: Math.max(bounds.maxZ, z),
    }),
    {
      minX: tiles[0]!.x,
      minZ: tiles[0]!.z,
      maxX: tiles[0]!.x,
      maxZ: tiles[0]!.z,
    },
  );
}

/** Origin whose rotated `tiles` place their minimum corner at `minCorner`. */
export function originForMinCorner(
  tiles: readonly TileCoord[],
  minCorner: TileCoord,
  quarterTurns: number,
): TileCoord {
  const { minX, minZ } = tileBounds(
    tiles.map((offset) => rotateOffset(offset, quarterTurns)),
  );
  return { x: minCorner.x - minX, z: minCorner.z - minZ };
}

/** A tile's identity for sets and maps. */
export function tileKey({ x, z }: TileCoord): string {
  return `${x},${z}`;
}

/** Width × depth of the tiles' bounding box, for display. */
export function footprintSize(tiles: readonly TileCoord[]): string {
  const { minX, minZ, maxX, maxZ } = tileBounds(tiles);
  return `${maxX - minX + 1} × ${maxZ - minZ + 1}`;
}

export function unionBounds(
  left: TerrainBounds,
  right: TerrainBounds,
): TerrainBounds {
  return {
    minX: Math.min(left.minX, right.minX),
    minZ: Math.min(left.minZ, right.minZ),
    maxX: Math.max(left.maxX, right.maxX),
    maxZ: Math.max(left.maxZ, right.maxZ),
  };
}
