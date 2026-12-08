'use client';

import { Input, Label, Textarea } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { CreateTokenFormData } from './types';

export interface Step1Props {
  formData: CreateTokenFormData;
  setField: (name: keyof CreateTokenFormData, value: string) => void;
  errors: Record<string, string>;
  logoFile: File | null;
  logoPreview: string;
  onLogoChange: (file: File | null) => void;
}

export function CreateTokenStep1({
  formData,
  setField,
  errors,
  logoFile,
  logoPreview,
  onLogoChange,
}: Step1Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-name">{C.createTokenNameLabel} *</Label>
          <Input
            id="ct-name"
            value={formData.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder={C.createTokenNamePlaceholder}
            invalid={!!errors.name}
            maxLength={32}
          />
          {errors.name && <p className="text-xs text-negative">{errors.name}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-symbol">{C.createTokenSymbolLabel} * (max 8)</Label>
          <Input
            id="ct-symbol"
            value={formData.symbol}
            onChange={(e) => setField('symbol', e.target.value)}
            placeholder={C.createTokenSymbolPlaceholder}
            invalid={!!errors.symbol}
            maxLength={8}
          />
          {errors.symbol && <p className="text-xs text-negative">{errors.symbol}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-supply">{C.createTokenSupplyLabel} *</Label>
          <Input
            id="ct-supply"
            value={formData.totalSupply}
            onChange={(e) => setField('totalSupply', e.target.value)}
            placeholder="1000000000"
            inputMode="decimal"
            invalid={!!errors.totalSupply}
          />
          {errors.totalSupply ? (
            <p className="text-xs text-negative">{errors.totalSupply}</p>
          ) : (
            <p className="text-xs text-gh-subtle">Plain decimal number, no scientific notation.</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-decimals">{C.createTokenDecimalsLabel} (0–9)</Label>
          <Input
            id="ct-decimals"
            value={formData.decimals}
            onChange={(e) => setField('decimals', e.target.value)}
            inputMode="numeric"
            maxLength={2}
            invalid={!!errors.decimals}
          />
          {errors.decimals && <p className="text-xs text-negative">{errors.decimals}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ct-desc">{C.createTokenDescriptionLabel}</Label>
        <Textarea
          id="ct-desc"
          value={formData.description}
          onChange={(e) => setField('description', e.target.value)}
          placeholder={C.createTokenDescriptionPlaceholder}
          rows={3}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ct-logo">{C.createTokenLogoLabel}</Label>
        <div className="flex items-center gap-3">
          <Input
            id="ct-logo"
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => onLogoChange(e.target.files?.[0] ?? null)}
            className="cursor-pointer"
          />
          {logoPreview && (
            // eslint-disable-next-line @next/next/no-img-element -- local data-URL preview
            <img
              src={logoPreview}
              alt="Logo preview"
              className="h-11 w-11 rounded-lg border border-gh-border object-cover"
            />
          )}
        </div>
        <p className="text-xs text-gh-subtle">
          {logoFile ? logoFile.name : C.createTokenLogoHint}
        </p>
        {errors.logo && <p className="text-xs text-negative">{errors.logo}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-website">{C.createTokenWebsiteLabel}</Label>
          <Input
            id="ct-website"
            value={formData.website}
            onChange={(e) => setField('website', e.target.value)}
            placeholder="https://…"
            invalid={!!errors.website}
          />
          {errors.website && <p className="text-xs text-negative">{errors.website}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-twitter">{C.createTokenTwitterLabel}</Label>
          <Input
            id="ct-twitter"
            value={formData.twitter}
            onChange={(e) => setField('twitter', e.target.value)}
            placeholder="@handle"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ct-telegram">{C.createTokenTelegramLabel}</Label>
          <Input
            id="ct-telegram"
            value={formData.telegram}
            onChange={(e) => setField('telegram', e.target.value)}
            placeholder="t.me/…"
          />
        </div>
      </div>
    </div>
  );
}
