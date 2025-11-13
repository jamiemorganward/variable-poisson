export interface PoissonItem {
  id: string;
  radius: number;
}

export interface PoissonPlacedItem extends PoissonItem {
  x: number;
  y: number;
}

export interface PoissonConfig {
  width: number;
  height: number;
  seed?: string;
  maxAttemptsPerItem?: number;
  border?: number;
}

export interface PoissonResult {
  placed: PoissonPlacedItem[];
  unplaced: PoissonItem[];
}
