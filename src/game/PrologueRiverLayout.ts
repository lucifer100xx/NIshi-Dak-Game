// River geometry and the navigable bank share the same authored shoreline.
// The previous village plane extended into the boat's travel lane (x=-68.5),
// occluding the water beneath the hull during the opening.
export const RIVER_SHORE_X=-36.6;
export const POND_LEFT_EDGE_X=3.5;
export const RIVER_LAND_WIDTH=POND_LEFT_EDGE_X-RIVER_SHORE_X;
export const RIVER_LAND_CENTER=(POND_LEFT_EDGE_X+RIVER_SHORE_X)/2;
export const BOAT_DOCK_X=-39.8;
export const RIVER_WATER_Y=-0.46;
export const BOAT_DRAFT_Y=RIVER_WATER_Y-.085;
export const BOAT_HULL_HALF_LENGTH=2.9;
