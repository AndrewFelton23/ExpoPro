export type EventType =
  | 'road_cycling'
  | 'mtb'
  | 'triathlon'
  | 'trail_running'
  | 'road_running'
  | 'obstacle'
  | 'paddle'
  | 'general'

export interface EventTypeDef {
  id: EventType
  label: string
  description: string
  categoryWeights: Record<string, number>
  genderSplit: { mens: number; ladies: number }
}

export const EVENT_TYPES: EventTypeDef[] = [
  {
    id: 'road_cycling',
    label: 'Road Cycling',
    description: 'Sportives, gran fondos, road races',
    categoryWeights: { footwear: 0.5, clothing: 1.0, accessories: 0.9, nutrition: 1.0, equipment: 0.6, other: 0.4 },
    genderSplit: { mens: 0.65, ladies: 0.35 },
  },
  {
    id: 'mtb',
    label: 'Mountain Bike',
    description: 'Trail rides, enduro, downhill',
    categoryWeights: { footwear: 0.6, clothing: 0.9, accessories: 0.8, nutrition: 0.7, equipment: 1.0, other: 0.5 },
    genderSplit: { mens: 0.75, ladies: 0.25 },
  },
  {
    id: 'triathlon',
    label: 'Triathlon',
    description: 'Sprint, Olympic, Ironman events',
    categoryWeights: { footwear: 0.6, clothing: 1.0, accessories: 0.8, nutrition: 1.0, equipment: 0.5, other: 0.4 },
    genderSplit: { mens: 0.6, ladies: 0.4 },
  },
  {
    id: 'trail_running',
    label: 'Trail Running',
    description: 'Trail, ultra, skyrunning',
    categoryWeights: { footwear: 1.0, clothing: 0.9, accessories: 0.8, nutrition: 0.9, equipment: 0.4, other: 0.4 },
    genderSplit: { mens: 0.55, ladies: 0.45 },
  },
  {
    id: 'road_running',
    label: 'Road Running',
    description: '5K, 10K, half & full marathon',
    categoryWeights: { footwear: 1.0, clothing: 0.8, accessories: 0.7, nutrition: 0.7, equipment: 0.3, other: 0.3 },
    genderSplit: { mens: 0.5, ladies: 0.5 },
  },
  {
    id: 'obstacle',
    label: 'Obstacle / OCR',
    description: 'Warrior Race, Tough Mudder',
    categoryWeights: { footwear: 0.7, clothing: 1.0, accessories: 0.7, nutrition: 0.6, equipment: 0.8, other: 0.5 },
    genderSplit: { mens: 0.6, ladies: 0.4 },
  },
  {
    id: 'paddle',
    label: 'Paddle / Water',
    description: 'Canoe, kayak, surfski, rowing',
    categoryWeights: { footwear: 0.2, clothing: 0.6, accessories: 0.9, nutrition: 0.5, equipment: 1.0, other: 0.6 },
    genderSplit: { mens: 0.7, ladies: 0.3 },
  },
  {
    id: 'general',
    label: 'General / Trade',
    description: 'Mixed sports, expos, trade shows',
    categoryWeights: { footwear: 1.0, clothing: 1.0, accessories: 1.0, nutrition: 1.0, equipment: 1.0, other: 1.0 },
    genderSplit: { mens: 0.55, ladies: 0.45 },
  },
]
