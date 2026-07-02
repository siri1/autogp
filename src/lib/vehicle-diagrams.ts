// Multi-view vehicle damage diagrams
// Top, Front, Side, and Rear views with interactive zones

export type VehicleViewType = 'top' | 'front' | 'side' | 'rear';

export interface VehicleViewZone {
  id: string;
  points: string; // SVG polygon points
  labelX: number;
  labelY: number;
  label: string;
  rotate?: boolean;
}

// ── TOP VIEW (Bird's eye) ────────────────────────────────────────────────
export const TOP_VIEW_ZONES: VehicleViewZone[] = [
  { id: 'top-hood', points: '80,30 180,30 180,100 80,100', labelX: 130, labelY: 65, label: 'Hood' },
  { id: 'top-fl-door', points: '30,100 80,100 80,220 30,220', labelX: 55, labelY: 160, label: 'L Door', rotate: true },
  { id: 'top-roof', points: '80,100 180,100 180,220 80,220', labelX: 130, labelY: 160, label: 'Roof' },
  { id: 'top-fr-door', points: '180,100 230,100 230,220 180,220', labelX: 205, labelY: 160, label: 'R Door', rotate: true },
  { id: 'top-trunk', points: '80,220 180,220 180,280 80,280', labelX: 130, labelY: 250, label: 'Trunk' },
  { id: 'top-fl-quarter', points: '30,220 80,220 80,280 30,280', labelX: 55, labelY: 250, label: 'L Quarter', rotate: true },
  { id: 'top-rr-quarter', points: '180,220 230,220 230,280 180,280', labelX: 205, labelY: 250, label: 'R Quarter', rotate: true },
];

// ── FRONT VIEW ───────────────────────────────────────────────────────────
export const FRONT_VIEW_ZONES: VehicleViewZone[] = [
  { id: 'front-fl-headlight', points: '40,60 80,60 85,90 35,85', labelX: 60, labelY: 75, label: 'L Light' },
  { id: 'front-fr-headlight', points: '180,60 220,60 225,85 185,90', labelX: 200, labelY: 75, label: 'R Light' },
  { id: 'front-bumper', points: '50,100 210,100 220,130 40,130', labelX: 130, labelY: 115, label: 'Bumper' },
  { id: 'front-fl-fender', points: '20,90 50,85 48,200 20,195', labelX: 35, labelY: 145, label: 'L Fender', rotate: true },
  { id: 'front-fr-fender', points: '280,90 250,85 252,200 280,195', labelX: 265, labelY: 145, label: 'R Fender', rotate: true },
  { id: 'front-windscreen', points: '50,130 210,130 200,160 60,160', labelX: 130, labelY: 145, label: 'Windscreen' },
  { id: 'front-hood', points: '65,85 235,85 205,130 95,130', labelX: 150, labelY: 108, label: 'Hood' },
  { id: 'front-grille', points: '80,110 220,110 215,125 85,125', labelX: 150, labelY: 118, label: 'Grille' },
];

// ── SIDE VIEW (Current implementation) ────────────────────────────────────
export const SIDE_VIEW_ZONES: VehicleViewZone[] = [
  { id: 'side-front-bumper', points: '65,20 155,20 170,40 50,40', labelX: 110, labelY: 30, label: 'Bumper' },
  { id: 'side-fl-fender', points: '10,45 50,40 48,170 10,165', labelX: 29, labelY: 105, label: 'Fender', rotate: true },
  { id: 'side-hood', points: '50,40 170,40 170,170 50,170', labelX: 110, labelY: 105, label: 'Hood' },
  { id: 'side-windscreen', points: '50,170 170,170 165,210 55,210', labelX: 110, labelY: 190, label: 'Windscreen' },
  { id: 'side-fl-door', points: '8,170 50,170 50,350 8,345', labelX: 29, labelY: 260, label: 'Door', rotate: true },
  { id: 'side-roof', points: '55,210 165,210 165,330 55,330', labelX: 110, labelY: 270, label: 'Roof' },
  { id: 'side-rear-window', points: '55,330 165,330 170,370 50,370', labelX: 110, labelY: 350, label: 'Rear Window' },
  { id: 'side-rl-quarter', points: '8,345 50,350 50,450 8,445', labelX: 29, labelY: 398, label: 'Quarter', rotate: true },
  { id: 'side-trunk', points: '50,370 170,370 172,450 48,450', labelX: 110, labelY: 410, label: 'Trunk' },
  { id: 'side-rear-bumper', points: '50,450 170,450 157,470 63,470', labelX: 110, labelY: 460, label: 'Bumper' },
];

// ── REAR VIEW ────────────────────────────────────────────────────────────
export const REAR_VIEW_ZONES: VehicleViewZone[] = [
  { id: 'rear-trunk', points: '80,40 180,40 195,100 65,100', labelX: 130, labelY: 70, label: 'Trunk' },
  { id: 'rear-rl-taillight', points: '40,100 80,100 85,130 35,125', labelX: 60, labelY: 115, label: 'L Light' },
  { id: 'rear-rr-taillight', points: '180,100 220,100 225,125 185,130', labelX: 200, labelY: 115, label: 'R Light' },
  { id: 'rear-bumper', points: '50,120 210,120 220,160 40,160', labelX: 130, labelY: 140, label: 'Bumper' },
  { id: 'rear-rl-fender', points: '20,100 50,100 48,220 20,215', labelX: 35, labelY: 160, label: 'L Fender', rotate: true },
  { id: 'rear-rr-fender', points: '280,100 250,100 252,220 280,215', labelX: 265, labelY: 160, label: 'R Fender', rotate: true },
  { id: 'rear-window', points: '60,100 200,100 200,160 60,160', labelX: 130, labelY: 130, label: 'Rear Window' },
  { id: 'rear-rl-quarter', points: '20,215 50,220 50,280 20,275', labelX: 35, labelY: 248, label: 'L Quarter', rotate: true },
  { id: 'rear-rr-quarter', points: '280,215 250,220 250,280 280,275', labelX: 265, labelY: 248, label: 'R Quarter', rotate: true },
];

// ── TYRE ZONES (All views) ──────────────────────────────────────────────
export const TYRE_ZONES = [
  { id: 'tyre-fl', cx: -7, cy: 82, rx: 10, ry: 27, labelX: -7, labelY: 82, label: 'FL' },
  { id: 'tyre-fr', cx: 227, cy: 82, rx: 10, ry: 27, labelX: 227, labelY: 82, label: 'FR' },
  { id: 'tyre-rl', cx: -7, cy: 375, rx: 10, ry: 27, labelX: -7, labelY: 375, label: 'RL' },
  { id: 'tyre-rr', cx: 227, cy: 375, rx: 10, ry: 27, labelX: 227, labelY: 375, label: 'RR' },
];

export const getViewConfig = (view: VehicleViewType) => {
  switch (view) {
    case 'top':
      return { zones: TOP_VIEW_ZONES, viewBox: '0 0 260 310', frontLabel: 'FRONT', rearLabel: 'REAR' };
    case 'front':
      return { zones: FRONT_VIEW_ZONES, viewBox: '0 40 300 200', frontLabel: 'FRONT', rearLabel: '' };
    case 'side':
      return { zones: SIDE_VIEW_ZONES, viewBox: '-18 0 256 475', frontLabel: 'FRONT', rearLabel: 'REAR' };
    case 'rear':
      return { zones: REAR_VIEW_ZONES, viewBox: '0 40 300 200', frontLabel: '', rearLabel: 'REAR' };
    default:
      return { zones: SIDE_VIEW_ZONES, viewBox: '-18 0 256 475', frontLabel: 'FRONT', rearLabel: 'REAR' };
  }
};
