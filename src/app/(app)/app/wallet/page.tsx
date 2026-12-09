'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PageHeader,
  Banner,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Input,
  Button,
} from '@/components/ui';
import { detectAddressNamespace } from '@/lib/chain/detectAddress';

export default function WalletPage() {
  const router = useRouter();
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  function handleLookup() {
    const trimmed = address.trim();
    if (!trimmed) {
      setError('Please enter a wallet address.');
      return;
    }
    const ns = detectAddressNamespace(trimmed);
    if (ns === 'evm') {
      setError('Only Solana wallets are supported. EVM wallets are not yet available.');
      return;
    }
    if (ns === 'unknown') {
      setError('Invalid address format. Please enter a valid Solana base58 address.');
      return;
    }
    setError('');
    router.push(`/app/wallet/${trimmed}`);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleLookup();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet Intelligence"
        subtitle="Look up on-chain Solana wallet balances"
      />

      <Banner variant="info">
        Only Solana wallets are currently supported. Enter a Solana base58 address to view native
        SOL balance and SPL token holdings.
      </Banner>

      <Card>
        <CardHeader>
          <CardTitle>Wallet Lookup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder="Solana wallet address (base58)"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setError('');
              }}
              onKeyDown={handleKeyDown}
              aria-label="Wallet address"
              className="flex-1 font-mono text-sm"
            />
            <Button variant="primary" onClick={handleLookup}>
              Look up
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-negative">
              {error}
            </p>
          )}
          <p className="text-xs text-gh-muted">
            Wallet data reflects on-chain balances. Historical activity and portfolio value are not
            available.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
