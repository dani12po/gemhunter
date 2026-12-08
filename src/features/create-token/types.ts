/** Shared types for the Create Token wizard (T3). */

export interface CreateTokenFormData {
  name: string;
  symbol: string;
  totalSupply: string;
  decimals: string;
  description: string;
  website: string;
  twitter: string;
  telegram: string;
}

export interface CreateTokenSecurityOptions {
  revokeMint: boolean;
  revokeFreeze: boolean;
  makeImmutable: boolean;
}

export interface CreateTokenSuccess {
  mint: string;
  ata: string;
  signature: string;
}
