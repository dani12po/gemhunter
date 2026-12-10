import { notFound } from 'next/navigation';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Input,
  Label,
  Textarea,
  Skeleton,
  EmptyState,
  ErrorState,
  Banner,
  PageHeader,
  ScoreRing,
  RiskMeter,
  NetworkPill,
  AddressChip,
  StaleDataBadge,
} from '@/components/ui';
import {
  AnimatedNumber,
  HoverLift,
  Pressable,
  Stagger,
  StaggerItem,
} from '@/components/motion';

// Guard: dev-only page
export default function DesignPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <div className="min-h-screen bg-gh-bg p-6 text-gh-text">
      <PageHeader
        title="Design System Reference"
        subtitle="Component library — dev only. Not visible in production."
      />

      {/* ══════════════════════════════════════════════
          SECTION: Color Tokens
      ══════════════════════════════════════════════ */}
      <Section title="Color Tokens">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {TOKEN_SWATCHES.map(({ name, cssVar }) => (
            <Swatch key={name} name={name} cssVar={cssVar} />
          ))}
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Typography
      ══════════════════════════════════════════════ */}
      <Section title="Typography">
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-xs text-gh-muted">text-2xl font-bold</p>
            <p className="text-2xl font-bold text-gh-text">The quick brown fox</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-gh-muted">text-xl font-semibold</p>
            <p className="text-xl font-semibold text-gh-text">The quick brown fox</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-gh-muted">text-lg font-semibold</p>
            <p className="text-lg font-semibold text-gh-text">The quick brown fox</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-gh-muted">text-base</p>
            <p className="text-base text-gh-text">The quick brown fox jumps over the lazy dog</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-gh-muted">text-sm</p>
            <p className="text-sm text-gh-text">The quick brown fox jumps over the lazy dog</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-gh-muted">text-xs (default UI text)</p>
            <p className="text-xs text-gh-text">The quick brown fox jumps over the lazy dog</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-gh-muted">font-mono text-sm</p>
            <p className="font-mono text-sm text-gh-text">0xAbCdEf1234567890</p>
          </div>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Button
      ══════════════════════════════════════════════ */}
      <Section title="Button">
        <div className="space-y-4">
          <Row label="Variants">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="success">Success</Button>
            <Button variant="link">Link</Button>
          </Row>
          <Row label="Sizes">
            <Button variant="primary" size="sm">Small</Button>
            <Button variant="primary" size="md">Medium</Button>
            <Button variant="primary" size="lg">Large</Button>
            <Button variant="primary" size="icon" aria-label="icon">◎</Button>
          </Row>
          <Row label="States">
            <Button variant="primary" disabled>Disabled</Button>
            <Button variant="primary" loading>Loading</Button>
          </Row>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Badge
      ══════════════════════════════════════════════ */}
      <Section title="Badge">
        <Row label="Variants">
          <Badge variant="neutral">Neutral</Badge>
          <Badge variant="info">Info</Badge>
          <Badge variant="positive">Positive</Badge>
          <Badge variant="negative">Negative</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="accent">Accent</Badge>
        </Row>
        <Row label="With dot">
          <Badge variant="positive" dot>Live</Badge>
          <Badge variant="warning" dot>Stale</Badge>
          <Badge variant="negative" dot>Critical</Badge>
        </Row>
        <Row label="Sizes">
          <Badge variant="info" size="sm">SM</Badge>
          <Badge variant="info" size="md">MD</Badge>
        </Row>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Card
      ══════════════════════════════════════════════ */}
      <Section title="Card">
        <div className="grid gap-3 sm:grid-cols-2">
          {(['default', 'surface', 'interactive', 'overlay'] as const).map((v) => (
            <Card key={v} variant={v}>
              <CardHeader>
                <CardTitle>Card — {v}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gh-muted">Card body content goes here.</p>
              </CardContent>
              <CardFooter>
                <Button size="sm" variant="secondary">Action</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Form Elements
      ══════════════════════════════════════════════ */}
      <Section title="Form Elements">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="ex-input">Label + Input (normal)</Label>
            <Input id="ex-input" placeholder="Placeholder text" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ex-invalid">Input (invalid)</Label>
            <Input id="ex-invalid" invalid placeholder="Error state" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ex-textarea">Textarea</Label>
            <Textarea id="ex-textarea" placeholder="Multi-line input..." rows={3} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ex-textarea-invalid">Textarea (invalid)</Label>
            <Textarea id="ex-textarea-invalid" invalid placeholder="Error state" rows={3} />
          </div>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Skeleton
      ══════════════════════════════════════════════ */}
      <Section title="Skeleton">
        <div className="space-y-3">
          <div className="space-y-2">
            <Skeleton variant="line" />
            <Skeleton variant="line" className="w-3/4" />
            <Skeleton variant="line" className="w-1/2" />
          </div>
          <div className="flex gap-3">
            <Skeleton variant="circle" className="h-10 w-10" />
            <Skeleton variant="rect" className="h-10 w-32" />
          </div>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Banner
      ══════════════════════════════════════════════ */}
      <Section title="Banner">
        <div className="space-y-2">
          <Banner variant="info">This is an info message.</Banner>
          <Banner variant="warning">This is a warning message.</Banner>
          <Banner variant="error">This is an error message.</Banner>
          <Banner variant="success">This is a success message.</Banner>
          <Banner variant="info" dismissible>Dismissible info banner.</Banner>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Empty / Error States
      ══════════════════════════════════════════════ */}
      <Section title="EmptyState / ErrorState">
        <div className="grid gap-4 sm:grid-cols-2">
          <EmptyState
            title="No tokens found"
            description="Adjust your filters to see results."
            action={<Button size="sm" variant="secondary">Reset Filters</Button>}
          />
          <ErrorState
            message="Failed to fetch token data."
            onRetry={() => undefined}
            providerStatus="mainnet-beta"
          />
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: ScoreRing
      ══════════════════════════════════════════════ */}
      <Section title="ScoreRing">
        <Row label="Values">
          {[0, 20, 33, 50, 66, 75, 90, 100].map((s) => (
            <div key={s} className="flex flex-col items-center gap-1">
              <ScoreRing score={s} size={48} />
              <span className="text-xs text-gh-muted">{s}</span>
            </div>
          ))}
        </Row>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: RiskMeter
      ══════════════════════════════════════════════ */}
      <Section title="RiskMeter">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(['low', 'medium', 'high', 'critical'] as const).map((l) => (
            <div key={l} className="space-y-1">
              <span className="text-xs text-gh-muted capitalize">{l}</span>
              <RiskMeter level={l} />
            </div>
          ))}
        </div>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: NetworkPill
      ══════════════════════════════════════════════ */}
      <Section title="NetworkPill">
        <Row label="">
          <NetworkPill network="mainnet-beta" />
          <NetworkPill network="devnet" />
          <NetworkPill network="testnet" />
          <NetworkPill network="unknown" />
        </Row>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: AddressChip
      ══════════════════════════════════════════════ */}
      <Section title="AddressChip">
        <Row label="">
          <AddressChip address="So11111111111111111111111111111111111111112" />
          <AddressChip address="EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" chars={6} />
          <AddressChip address="ShortAddr" copyable={false} />
        </Row>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: StaleDataBadge
      ══════════════════════════════════════════════ */}
      <Section title="StaleDataBadge">
        <Row label="">
          <StaleDataBadge timestamp={Date.now()} />
          <StaleDataBadge timestamp={Date.now() - 3 * 60 * 1000} />
          <StaleDataBadge timestamp={Date.now() - 10 * 60 * 1000} />
          <StaleDataBadge timestamp={null} isUpdating />
        </Row>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: PageHeader
      ══════════════════════════════════════════════ */}
      <Section title="PageHeader">
        <Card>
          <CardContent>
            <PageHeader
              title="Page Title"
              subtitle="Optional subtitle below the title"
              actions={
                <>
                  <Button size="sm" variant="secondary">Secondary</Button>
                  <Button size="sm" variant="primary">Primary</Button>
                </>
              }
            />
          </CardContent>
        </Card>
      </Section>

      {/* ══════════════════════════════════════════════
          SECTION: Motion Primitives
      ══════════════════════════════════════════════ */}
      <Section title="Motion Primitives (P02)">
        <p className="mb-4 text-xs text-gh-muted">
          All motion components respect{' '}
          <code className="rounded bg-gh-raised px-1 py-0.5 font-mono text-[11px]">
            prefers-reduced-motion
          </code>
          . Disable in OS accessibility settings to see animations.
        </p>

        {/* AnimatedNumber */}
        <div className="mb-6">
          <p className="mb-2 text-xs font-semibold text-gh-subtle uppercase tracking-wider">AnimatedNumber</p>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex flex-col items-center gap-1">
              <AnimatedNumber value={0} className="text-2xl font-bold text-gh-text" />
              <span className="text-xs text-gh-muted">Zero</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <AnimatedNumber value={-1234} className="text-2xl font-bold text-negative" />
              <span className="text-xs text-gh-muted">Negative</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <AnimatedNumber value={1_234_567} className="text-2xl font-bold text-accent" />
              <span className="text-xs text-gh-muted">1.23M</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <AnimatedNumber value={4_200_000_000} className="text-2xl font-bold text-positive" />
              <span className="text-xs text-gh-muted">4.20B</span>
            </div>
          </div>
        </div>

        {/* HoverLift */}
        <div className="mb-6">
          <p className="mb-2 text-xs font-semibold text-gh-subtle uppercase tracking-wider">HoverLift</p>
          <div className="flex flex-wrap gap-3">
            {(['amber', 'green', 'red', 'none'] as const).map((glow) => (
              <HoverLift key={glow} glow={glow}>
                <Card className="w-32 cursor-pointer">
                  <CardContent>
                    <p className="text-xs text-gh-muted">Glow: {glow}</p>
                    <p className="text-sm font-semibold text-gh-text">Hover me</p>
                  </CardContent>
                </Card>
              </HoverLift>
            ))}
          </div>
        </div>

        {/* Pressable */}
        <div className="mb-6">
          <p className="mb-2 text-xs font-semibold text-gh-subtle uppercase tracking-wider">Pressable</p>
          <div className="flex flex-wrap gap-3">
            <Pressable>
              <Button variant="primary">Press me (div)</Button>
            </Pressable>
            <Pressable as="button" scale={0.9}>
              <span className="inline-flex h-10 items-center rounded-md border border-gh-border bg-gh-card px-4 text-sm text-gh-text">
                Press me (button, scale 0.9)
              </span>
            </Pressable>
          </div>
        </div>

        {/* Stagger + StaggerItem */}
        <div className="mb-6">
          <p className="mb-2 text-xs font-semibold text-gh-subtle uppercase tracking-wider">Stagger / StaggerItem</p>
          <Stagger className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'].map((name) => (
              <StaggerItem key={name}>
                <Card className="text-center">
                  <CardContent className="py-3">
                    <p className="text-xs font-semibold text-gh-text">{name}</p>
                  </CardContent>
                </Card>
              </StaggerItem>
            ))}
          </Stagger>
        </div>

        {/* Badge pulse variant */}
        <div className="mb-6">
          <p className="mb-2 text-xs font-semibold text-gh-subtle uppercase tracking-wider">Badge — Pulse variant</p>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="pulse" dot>Live</Badge>
            <Badge variant="positive" dot>Active</Badge>
            <Badge variant="warning" dot>Stale</Badge>
          </div>
        </div>
      </Section>
    </div>
  );
}

// ──────────────────────────────────────────────────
// Local helpers
// ──────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="mb-4 border-b border-gh-border-subtle pb-2 text-sm font-semibold uppercase tracking-wider text-gh-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      {label && <p className="mb-1.5 text-xs text-gh-subtle">{label}</p>}
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function Swatch({ name, cssVar }: { name: string; cssVar: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div
        className="h-10 w-full rounded-md border border-gh-border-subtle"
        style={{ background: `var(${cssVar})` }}
        aria-label={name}
      />
      <span className="text-[10px] text-gh-muted">{name}</span>
      <span className="font-mono text-[9px] text-gh-subtle">{cssVar}</span>
    </div>
  );
}

const TOKEN_SWATCHES = [
  { name: 'Background',    cssVar: '--gh-bg' },
  { name: 'Surface',       cssVar: '--gh-surface' },
  { name: 'Card',          cssVar: '--gh-card' },
  { name: 'Card Hover',    cssVar: '--gh-card-hover' },
  { name: 'Raised',        cssVar: '--gh-raised' },
  { name: 'Border',        cssVar: '--gh-border' },
  { name: 'Border Subtle', cssVar: '--gh-border-subtle' },
  { name: 'Text',          cssVar: '--gh-text' },
  { name: 'Muted',         cssVar: '--gh-muted' },
  { name: 'Subtle',        cssVar: '--gh-subtle' },
  { name: 'Amber',         cssVar: '--gh-amber' },
  { name: 'Amber Dim',     cssVar: '--gh-amber-dim' },
  { name: 'Green',         cssVar: '--gh-green' },
  { name: 'Green Dim',     cssVar: '--gh-green-dim' },
  { name: 'Red',           cssVar: '--gh-red' },
  { name: 'Red Dim',       cssVar: '--gh-red-dim' },
  { name: 'Blue',          cssVar: '--gh-blue' },
  { name: 'Purple',        cssVar: '--gh-purple' },
  { name: 'Sol Green',     cssVar: '--gh-sol-green' },
];
