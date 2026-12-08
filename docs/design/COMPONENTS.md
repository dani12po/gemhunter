# GEM HUNTER — Component Library

**Version:** T3 (Prompt 03)
**Location:** `src/components/ui/`
**Barrel:** `src/components/ui/index.ts`

---

## Usage

```ts
import { Button, Badge, Card, Input, ... } from '@/components/ui';
```

---

## Components

### Button

```tsx
<Button variant="primary" size="md" loading={false}>Click me</Button>
```

**Variants:** `primary` | `secondary` | `ghost` | `outline` | `destructive` | `success` | `link`
**Sizes:** `sm` | `md` | `lg` | `icon` | `icon-sm`
**Props:** `loading`, `leftIcon`, `rightIcon`, `asChild`, `disabled`

---

### Badge

```tsx
<Badge variant="positive" size="sm" dot>Live</Badge>
```

**Variants:** `neutral` | `info` | `positive` | `negative` | `warning` | `accent`
**Sizes:** `sm` | `md`
**Props:** `dot` (boolean — shows leading colored dot)

---

### Card

```tsx
<Card variant="interactive">
  <CardHeader>
    <CardTitle>Title</CardTitle>
  </CardHeader>
  <CardContent>Content</CardContent>
  <CardFooter>Footer</CardFooter>
</Card>
```

**Variants:** `default` | `surface` | `interactive` | `overlay`

---

### Input / Textarea / Label

```tsx
<Label htmlFor="email">Email</Label>
<Input id="email" invalid={false} leftIcon={<Mail size={14} />} />
<Textarea invalid rows={4} />
```

---

### Select

```tsx
<Select>
  <SelectTrigger>
    <SelectValue placeholder="Choose..." />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="a">Option A</SelectItem>
  </SelectContent>
</Select>
```

---

### Switch

```tsx
<Switch checked={on} onCheckedChange={setOn} aria-label="Toggle feature" />
```

---

### Tabs

```tsx
<Tabs defaultValue="a">
  <TabsList>
    <TabsTrigger value="a">Tab A</TabsTrigger>
    <TabsTrigger value="b">Tab B</TabsTrigger>
  </TabsList>
  <TabsContent value="a">Content A</TabsContent>
</Tabs>
```

---

### Tooltip

```tsx
<Tooltip content="Explanation text" side="top">
  <Button variant="ghost" size="icon-sm" aria-label="Info">?</Button>
</Tooltip>
```

---

### Dialog

```tsx
<Dialog>
  <DialogTrigger asChild><Button>Open</Button></DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Title</DialogTitle>
      <DialogDescription>Description</DialogDescription>
    </DialogHeader>
    <DialogBody>Content</DialogBody>
    <DialogFooter>
      <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

---

### Toast (sonner)

Do **not** import the old `useToast`. Use sonner directly:

```ts
import { toast } from 'sonner';

toast.success('Transaction confirmed');
toast.error('Something went wrong');
toast('Info message');
```

The `<Toaster>` is registered in `src/app/layout.tsx`.

---

### DataTable

```tsx
<DataTable
  columns={[
    { key: 'name', header: 'Name', sortable: true },
    { key: 'price', header: 'Price', sortable: true, render: (row) => `$${row.price}` },
  ]}
  data={rows}
  keyExtractor={(row) => row.id}
  emptyState={<EmptyState title="No data" />}
  loading={false}
  density="normal"
/>
```

---

### AddressChip

```tsx
<AddressChip address="So11111111111111111111111111111111111111112" chars={4} />
```

---

### TxLink

```tsx
<TxLink signature={sig} network="mainnet-beta" />
```

---

### TokenAvatar

```tsx
<TokenAvatar src={token.imageUrl} symbol={token.symbol} size={32} />
```

---

### NetworkPill

```tsx
<NetworkPill network="mainnet-beta" />  // "Mainnet" with green dot
<NetworkPill network="devnet" />        // "Devnet" with blue dot
<NetworkPill network="testnet" />       // "Testnet" with amber dot
<NetworkPill network="unknown" />       // "Unknown" with muted dot
```

---

### ScoreRing

```tsx
<ScoreRing score={72} size={48} />
// 0-33: red, 34-66: muted, 67-100: green
```

---

### RiskMeter

```tsx
<RiskMeter level="high" />
// levels: low | medium | high | critical
```

---

### Banner

```tsx
<Banner variant="warning" dismissible onDismiss={() => setOpen(false)}>
  Slippage is high.
</Banner>
// variants: info | warning | error | success
```

---

### PageHeader

```tsx
<PageHeader
  title="Scanner"
  subtitle="Real-time token scanner"
  actions={<Button variant="primary">Export</Button>}
/>
```

---

### Skeleton

```tsx
<Skeleton variant="line" />
<Skeleton variant="circle" className="h-10 w-10" />
<Skeleton variant="rect" className="h-20 w-full" />
```

---

### EmptyState / ErrorState

```tsx
<EmptyState
  title="No tokens found"
  description="Try adjusting your filters."
  action={<Button size="sm">Reset</Button>}
/>

<ErrorState
  message="Failed to load"
  onRetry={reload}
  providerStatus="mainnet-beta"
/>
```

---

### StaleDataBadge

```tsx
<StaleDataBadge timestamp={lastUpdated} isUpdating={isFetching} />
```

---

## Color Conventions

| Use case | Tailwind class |
|----------|---------------|
| Primary action | `bg-accent text-gh-bg` |
| Destructive | `bg-negative` / `text-negative` |
| Success | `bg-positive` / `text-positive` |
| Info | `bg-info` / `text-info` |
| Warning | `text-accent` |
| Muted text | `text-gh-muted` |
| Background | `bg-gh-bg`, `bg-gh-card`, `bg-gh-surface` |

**Never** use raw hex colors in component code. Use only token-based classes.

---

## Accessibility Checklist

- All interactive elements have `aria-label` or visible label
- Touch targets are ≥ 40px (`h-10` = 40px minimum)
- Dialog has `aria-labelledby` via DialogTitle
- Toast uses `aria-live="polite"` via sonner Toaster
- ScoreRing/RiskMeter use `role="img"` / `role="meter"` with aria-label
- NetworkPill status dot is `aria-hidden`
- AddressChip "Copied" feedback uses `role="status" aria-live="polite"`
