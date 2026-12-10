/**
 * Chart components barrel export.
 *
 * CandleChart and LiquidityChart are heavy (lightweight-charts).
 * Always import them via next/dynamic with ssr:false from page-level code:
 *
 *   import dynamic from 'next/dynamic';
 *   const CandleChart = dynamic(() =>
 *     import('@/components/charts').then((m) => m.CandleChart), { ssr: false }
 *   );
 *
 * Lightweight components (Sparkline, BuySellBar, PriceImpactCurve,
 * ChartSkeleton) can be imported directly.
 */

export { CandleChart } from './CandleChart';
export type { CandleChartProps } from './CandleChart';

export { LiquidityChart } from './LiquidityChart';
export type { LiquidityChartProps } from './LiquidityChart';

export { Sparkline } from './Sparkline';
export { BuySellBar } from './BuySellBar';
export { PriceImpactCurve } from './PriceImpactCurve';
export { ChartSkeleton } from './ChartSkeleton';
