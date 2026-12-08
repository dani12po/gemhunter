// Core primitives
export { Button, buttonVariants } from './Button';
export type { ButtonProps } from './Button';
export { Badge, badgeVariants } from './Badge';
export type { BadgeProps } from './Badge';
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './Card';
export type { CardProps } from './Card';

// Form elements
export { Input } from './Input';
export type { InputProps } from './Input';
export { Label } from './Label';
export { Textarea } from './Textarea';
export type { TextareaProps } from './Textarea';
export { Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectItem, SelectLabel } from './Select';
export { Switch } from './Switch';
export { Tabs, TabsList, TabsTrigger, TabsContent } from './Tabs';

// Overlay / interactive
export { Tooltip, TooltipRoot, TooltipTrigger, TooltipContent, TooltipProvider } from './Tooltip';
export {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuCheckboxItem, DropdownMenuRadioItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuGroup,
  DropdownMenuPortal, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuRadioGroup,
} from './DropdownMenu';
export {
  Dialog, DialogTrigger, DialogPortal, DialogOverlay, DialogClose,
  DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription, DialogBody,
} from './Dialog';

// Notifications
// Toast: use `import { toast } from 'sonner'` directly; <Toaster> is in layout.tsx

// Data display
export { DataTable } from './DataTable';
export type { Column, DataTableProps } from './DataTable';
export { Skeleton } from './Skeleton';
export type { SkeletonProps } from './Skeleton';

// Token / address
export { AddressChip } from './AddressChip';
export type { AddressChipProps } from './AddressChip';
export { TxLink } from './TxLink';
export type { TxLinkProps } from './TxLink';
export { TokenAvatar } from './TokenAvatar';
export type { TokenAvatarProps } from './TokenAvatar';
export { NetworkPill } from './NetworkPill';
export type { NetworkPillProps } from './NetworkPill';

// Score / risk
export { ScoreRing } from './ScoreRing';
export type { ScoreRingProps } from './ScoreRing';
export { RiskMeter } from './RiskMeter';
export type { RiskMeterProps, RiskLevel } from './RiskMeter';

// Feedback / layout
export { Banner } from './Banner';
export type { BannerProps } from './Banner';
export { PageHeader } from './PageHeader';
export type { PageHeaderProps } from './PageHeader';
export { EmptyState } from './EmptyState';
export { ErrorState } from './ErrorState';
export { StaleDataBadge } from './StaleDataBadge';
// Metrics
export { Stat } from './Stat';
export type { StatProps } from './Stat';
export { CopyButton } from './CopyButton';
export type { CopyButtonProps } from './CopyButton';
export { CodeBlock } from './CodeBlock';
export type { CodeBlockProps } from './CodeBlock';

// Legacy / transitional (kept for pages not yet migrated — phase 04-08)
export { Modal } from './Modal';
export { Panel } from './Panel';
export { StatCard } from './StatCard';
// GemButton is intentionally NOT re-exported — use Button instead
