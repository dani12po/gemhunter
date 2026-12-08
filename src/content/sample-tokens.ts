/**
 * Sample token data for ProductPreview — clearly fictional, labeled "Sample data".
 * These tokens do not exist on-chain. Names follow SAMPLE_X convention per spec.
 */

import type { RiskLevel } from '@/components/ui/RiskMeter';

export interface SampleToken {
  symbol: string;
  name: string;
  score: number;
  riskLevel: RiskLevel;
  age: string;
  liquidity: string;
  change: string;
  changePositive: boolean;
}

export const SAMPLE_TOKENS: SampleToken[] = [
  {
    symbol: 'SMPL-A',
    name: 'Sample Alpha',
    score: 84,
    riskLevel: 'low',
    age: '2d',
    liquidity: '$12.4K',
    change: '+4.2%',
    changePositive: true,
  },
  {
    symbol: 'SMPL-B',
    name: 'Sample Beta',
    score: 71,
    riskLevel: 'medium',
    age: '5d',
    liquidity: '$8.7K',
    change: '-1.3%',
    changePositive: false,
  },
  {
    symbol: 'SMPL-C',
    name: 'Sample Gamma',
    score: 63,
    riskLevel: 'medium',
    age: '1d',
    liquidity: '$3.1K',
    change: '+11.8%',
    changePositive: true,
  },
  {
    symbol: 'SMPL-D',
    name: 'Sample Delta',
    score: 42,
    riskLevel: 'high',
    age: '12h',
    liquidity: '$980',
    change: '+28.5%',
    changePositive: true,
  },
  {
    symbol: 'SMPL-E',
    name: 'Sample Epsilon',
    score: 28,
    riskLevel: 'critical',
    age: '3h',
    liquidity: '$320',
    change: '-6.0%',
    changePositive: false,
  },
];
