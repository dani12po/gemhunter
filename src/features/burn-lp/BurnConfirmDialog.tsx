'use client';

/**
 * Typed-confirmation dialog for burning LP tokens (T5).
 * The destructive button stays disabled until the user types "BURN".
 * Wrong input triggers a shake animation; ready-to-burn button pulses amber.
 */

import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
  Input,
  Label,
} from '@/components/ui';
import { BURN_WARNINGS, TRADE_CONTENT as C } from '@/content/trade';

export interface BurnConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  burnAmountDisplay: string;
  burnPercentage: number;
  confirmText: string;
  setConfirmText: (v: string) => void;
  canBurn: boolean;
  isLoading: boolean;
  onConfirm: () => void;
}

export function BurnConfirmDialog({
  open,
  onOpenChange,
  burnAmountDisplay,
  burnPercentage,
  confirmText,
  setConfirmText,
  canBurn,
  isLoading,
  onConfirm,
}: BurnConfirmDialogProps) {
  const [shake, setShake] = useState(false);
  const prevConfirmRef = useRef('');

  // Trigger shake when user types wrong input (not empty, not matching BURN)
  useEffect(() => {
    const prev = prevConfirmRef.current;
    prevConfirmRef.current = confirmText;
    if (confirmText.length > 0 && confirmText !== C.burnLpConfirmWord && prev !== confirmText) {
      setShake(true);
      const t = setTimeout(() => setShake(false), 450);
      return () => clearTimeout(t);
    }
  }, [confirmText]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-negative">{C.burnLpDialogTitle}</DialogTitle>
          <DialogDescription>{C.burnLpDialogBody}</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5 rounded-lg border border-gh-border bg-gh-bg p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gh-muted">{C.burnLpDialogAmount}</span>
              <span className="font-mono text-negative">{burnAmountDisplay} LP</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gh-muted">{C.burnLpDialogPercent}</span>
              <span className="font-mono">{burnPercentage}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gh-muted">{C.burnLpDialogIrreversible}</span>
              <span className="text-negative">Yes</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-bold text-negative">{C.burnLpWarningsTitle}</div>
            <ul className="list-disc pl-5 text-xs leading-relaxed text-gh-muted">
              {BURN_WARNINGS.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="burn-confirm">{C.burnLpDialogInputLabel}</Label>
            <Input
              id="burn-confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="BURN"
              autoComplete="off"
              className={`font-mono ${shake ? 'animate-shake' : ''}`}
            />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {C.cancelButton}
          </Button>
          <Button
            variant="destructive"
            disabled={!canBurn}
            loading={isLoading}
            onClick={onConfirm}
            aria-label={C.burnLpConfirmButton}
            className={canBurn && !isLoading ? 'animate-pulse-amber' : ''}
          >
            {C.burnLpConfirmButton}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
