/**
 * Landing page content — single source of truth for all marketing text.
 * R9: English UI copy. R3: no fabricated stats, no forbidden marketing claims.
 * Per spec: no profit guarantees, no inflated trust claims, no speculative hype.
 */

// ── Feature status (matches docs/KNOWN_LIMITATIONS.md) ──────────────────────
export const FEATURE_STATUS = {
  tokenScanner: 'implemented',
  riskSignals: 'implemented',
  swapJupiter: 'implemented',
  liquidityRaydium: 'implemented',
  createToken: 'implemented',
  aiResearch: 'experimental',
  mcpApi: 'implemented',
  evmChains: 'planned',
  subscription: 'coming_soon',
} as const;

export type FeatureStatusValue = (typeof FEATURE_STATUS)[keyof typeof FEATURE_STATUS];

// ── Plan quotas (from /api/subscription/plans source of truth) ───────────────
// Internal ids (free/starter/pro/elite) are kept for compatibility with
// quota-limits.ts; display names (Free/Intro/Pro/Premium) come from plans.ts.
export const PLAN_QUOTAS = {
  free: { aiPerDay: 3, mcpPerDay: 10, watchlistAssets: 10 },
  intro: { aiPerDay: 20, mcpPerDay: 100, watchlistAssets: 50 },
  pro: { aiPerDay: 100, mcpPerDay: 1000, watchlistAssets: 250 },
  premium: { aiPerDay: 400, mcpPerDay: 5000, watchlistAssets: 1000 },
} as const;

// ── Hero ─────────────────────────────────────────────────────────────────────
export const HERO = {
  eyebrow: 'Solana First · Multi-chain Planned',
  h1: 'Crypto intelligence terminal. Spot early. Analyze deeply. Act wisely.',
  sub: 'Real-time token scanner, on-chain risk signals, price charts and non-custodial swaps — no signup, your keys stay in your wallet.',
  ctaPrimary: 'Open the terminal',
  ctaSecondary: 'How it works',
  trust: 'Free to use · No account · Your keys stay in your wallet',
} as const;

// ── Trial CTA ─────────────────────────────────────────────────────────────────
export const TRIAL_CTA = {
  headline: 'Try premium features free',
  body: 'Every visitor gets 2 free uses of the most powerful analysis tools. No signup.',
  cta: 'Open the terminal',
} as const;

// ── Integration strip ────────────────────────────────────────────────────────
export const INTEGRATION_STRIP = {
  label: 'Powered by',
  items: [
    { name: 'DexScreener', role: 'Market data' },
    { name: 'Jupiter', role: 'Routing' },
    { name: 'Raydium', role: 'Pools' },
    { name: 'Solana', role: 'Network' },
  ],
} as const;

// ── Features ─────────────────────────────────────────────────────────────────
export interface Feature {
  id: string;
  title: string;
  description: string;
  icon: string;
  status: FeatureStatusValue;
}

export const FEATURES: Feature[] = [
  {
    id: 'scanner',
    title: 'Token Scanner',
    description: 'Scan newly launched Solana tokens, filter by age, liquidity, and holder distribution.',
    icon: 'Search',
    status: FEATURE_STATUS.tokenScanner,
  },
  {
    id: 'risk-signals',
    title: 'Risk Signals',
    description: 'On-chain signals: mint/freeze authority, holder concentration, liquidity depth, and token age.',
    icon: 'ShieldAlert',
    status: FEATURE_STATUS.riskSignals,
  },
  {
    id: 'swap',
    title: 'Swap via Jupiter',
    description: 'One-click token swaps routed through Jupiter aggregator. 0.5% platform fee applies.',
    icon: 'ArrowLeftRight',
    status: FEATURE_STATUS.swapJupiter,
  },
  {
    id: 'liquidity',
    title: 'Liquidity Tools',
    description: 'Add liquidity to Raydium CPMM pools, manage LP positions, and view pool reserves.',
    icon: 'Layers',
    status: FEATURE_STATUS.liquidityRaydium,
  },
  {
    id: 'create-token',
    title: 'Create SPL Token',
    description: 'Deploy a new SPL token on Solana with configurable supply, decimals, and metadata.',
    icon: 'PlusCircle',
    status: FEATURE_STATUS.createToken,
  },
  {
    id: 'ai-research',
    title: 'AI Research',
    description: 'Experimental AI-generated token analysis. Requires a compatible language model backend.',
    icon: 'BrainCircuit',
    status: FEATURE_STATUS.aiResearch,
  },
  {
    id: 'mcp-api',
    title: 'Developer API / MCP',
    description: '14 tools via plain HTTP/JSON. Connect AI agents to scanner data, quotes, and pool info.',
    icon: 'Code2',
    status: FEATURE_STATUS.mcpApi,
  },
];

// ── How it works ─────────────────────────────────────────────────────────────
export interface Step {
  number: number;
  title: string;
  description: string;
  hint: string;
}

export const HOW_IT_WORKS: Step[] = [
  {
    number: 1,
    title: 'Scan',
    description: 'Open the scanner to see recently launched Solana tokens, filtered by liquidity and age.',
    hint: 'No wallet connection needed to scan.',
  },
  {
    number: 2,
    title: 'Inspect risk',
    description: 'Review on-chain risk signals: mint authority, freeze authority, holder concentration, and liquidity.',
    hint: 'Scores are algorithmic estimates, not recommendations.',
  },
  {
    number: 3,
    title: 'Trade or watch',
    description: 'Swap directly via Jupiter or add to your watchlist. Connect your wallet only when you trade.',
    hint: '0.5% platform fee on swaps. Keys never leave your wallet.',
  },
];

// ── Risk transparency ────────────────────────────────────────────────────────
export const RISK_TRANSPARENCY = {
  title: 'What our scores mean (and don\'t)',
  calculated: [
    'Mint authority status (can new tokens be minted?)',
    'Freeze authority status (can accounts be frozen?)',
    'Top-10 holder concentration',
    'Liquidity pool depth and age',
    'Token creation date and transaction count',
    'Matching patterns against known risk narratives',
  ],
  limitations: [
    'Scores are not financial advice or buy/sell signals',
    'DexScreener data may be stale or manipulated by wash trading',
    'Liquidity lock evidence is not verifiable on-chain (shown as "unknown" flag, no score impact)',
    'Wallet history is partial — no indexer-grade data',
    'On-chain data can be gamed by token creators',
    'A high score does not indicate safety or future performance',
  ],
} as const;

// ── Security section ─────────────────────────────────────────────────────────
export const SECURITY_POINTS = [
  {
    title: 'Keys never leave your wallet',
    description: 'Gem Hunter never accesses, stores, or transmits your private keys or seed phrase.',
  },
  {
    title: 'Transactions signed in your wallet',
    description: 'Every transaction is constructed client-side and signed exclusively in your wallet extension.',
  },
  {
    title: 'No user database',
    description: 'No accounts. No passwords. Preferences are stored only in your browser\'s localStorage.',
  },
  {
    title: 'Read the security page',
    description: 'Full non-custodial model, storage policy, and vulnerability reporting details at /security.',
  },
] as const;

// ── Pricing teaser ────────────────────────────────────────────────────────────
export const PRICING_TEASER = {
  note: 'Subscription program is not yet live. All paid plans are shown for preview only.',
  plans: [
    {
      id: 'free',
      name: 'Free',
      status: 'active' as const,
      aiPerDay: PLAN_QUOTAS.free.aiPerDay,
      mcpPerDay: PLAN_QUOTAS.free.mcpPerDay,
      highlights: ['Basic scanner', '3 AI requests/day', '10 watchlist assets'],
    },
    {
      id: 'intro',
      name: 'Intro',
      status: 'coming_soon' as const,
      price: '$4.99',
      period: '7-day pass',
      note: 'Planned — payments not live',
      aiPerDay: PLAN_QUOTAS.intro.aiPerDay,
      mcpPerDay: PLAN_QUOTAS.intro.mcpPerDay,
      highlights: ['7-day pass', '20 AI requests/day', '100 MCP calls/day'],
    },
    {
      id: 'pro',
      name: 'Pro',
      status: 'coming_soon' as const,
      price: '$19.99',
      period: '30 days',
      note: 'Planned — payments not live',
      aiPerDay: PLAN_QUOTAS.pro.aiPerDay,
      mcpPerDay: PLAN_QUOTAS.pro.mcpPerDay,
      highlights: ['30-day plan', '100 AI requests/day', '1,000 MCP calls/day'],
    },
    {
      id: 'premium',
      name: 'Premium',
      status: 'coming_soon' as const,
      price: '$99',
      period: '30 days',
      note: 'Planned — payments not live',
      aiPerDay: PLAN_QUOTAS.premium.aiPerDay,
      mcpPerDay: PLAN_QUOTAS.premium.mcpPerDay,
      highlights: ['30-day plan', '400 AI requests/day', '5,000 MCP calls/day'],
    },
  ],
} as const;

// ── FAQ ───────────────────────────────────────────────────────────────────────
export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-is',
    question: 'What is Gem Hunter?',
    answer:
      'Gem Hunter is a non-custodial Solana token discovery tool. It scans recently launched tokens, calculates on-chain risk signals, and lets you swap or watch tokens — all without an account or giving up control of your wallet.',
  },
  {
    id: 'funds',
    question: 'Does Gem Hunter store my funds or keys?',
    answer:
      'No. Gem Hunter is non-custodial. Your private keys and seed phrase never leave your wallet. The app only reads on-chain data and prepares unsigned transactions; you approve every transaction inside your own wallet.',
  },
  {
    id: 'data-source',
    question: 'Where does the data come from?',
    answer:
      'Token market data comes from DexScreener. On-chain data (mint authority, freeze authority, holder distribution) is read directly from Solana RPC. Swap quotes are fetched from Jupiter aggregator. Data may be delayed or incomplete.',
  },
  {
    id: 'score-profit',
    question: 'Does a high risk score mean the token is safe or profitable?',
    answer:
      'No. Risk scores are algorithmic estimates based on on-chain signals. They are informational tools, not financial advice. A high score does not predict future performance. Always do your own research before trading.',
  },
  {
    id: 'chains',
    question: 'Which chains are supported?',
    answer:
      'Solana mainnet and devnet are fully supported. EVM chains (Ethereum, BNB, Base, etc.) are planned but not yet implemented. All EVM features are marked "Planned" in the app.',
  },
  {
    id: 'swap-fee',
    question: 'What fees does Gem Hunter charge on swaps?',
    answer:
      'Gem Hunter adds a 0.5% platform fee on each swap. Jupiter may add additional routing fees, and Solana network fees (transaction costs) apply separately.',
  },
  {
    id: 'wallet-needed',
    question: 'Do I need a wallet to use the scanner?',
    answer:
      'No. The token scanner, risk signals, and market data are available without connecting a wallet. You only need a wallet to execute swaps, add liquidity, or create tokens.',
  },
  {
    id: 'report-bug',
    question: 'How do I report a bug or security issue?',
    answer:
      'For general bugs, use the feedback link in the app. For security vulnerabilities, see the /security page for responsible disclosure guidelines.',
  },
];

// ── Final CTA ─────────────────────────────────────────────────────────────────
export const FINAL_CTA = {
  heading: 'Start scanning in seconds',
  sub: 'No account. No wallet needed to scan. Free to use.',
  cta: 'Open the terminal',
} as const;

// ── Footer ────────────────────────────────────────────────────────────────────
export const FOOTER_DISCLAIMER =
  'Gem Hunter provides market data and tools, not financial advice. Crypto assets are volatile and you can lose all of your funds. Early-stage token trading carries extreme risk. Not financial advice.';

export const FOOTER_LINKS = {
  product: [
    { label: 'Scanner', href: '/app/scanner' },
    { label: 'Swap', href: '/app/swap' },
    { label: 'Create Token', href: '/app/create-token' },
    { label: 'Pricing', href: '/pricing' },
  ],
  developers: [
    { label: 'API Docs', href: '/developers' },
    { label: 'MCP Reference', href: '/developers#mcp' },
    { label: 'Security', href: '/security' },
  ],
  legal: [
    { label: 'Terms of Service', href: '/legal/terms' },
    { label: 'Privacy Policy', href: '/legal/privacy' },
    { label: 'Risk Disclosure', href: '/legal/risk' },
  ],
} as const;
