'use client';

/**
 * Create Token wizard state machine (T3): 3 steps, local state + zod,
 * no react-hook-form (R8).
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { useConnection, useWallet, type WalletContextState } from '@solana/wallet-adapter-react';
import { toast } from 'sonner';
import { calculateTokenFees, type CreateTokenFees } from '@/lib/token/fees';
import { logActivity } from '@/lib/activity';
import { TRADE_CONTENT as C } from '@/content/trade';
import {
  detailsSchema,
  validateSupply,
  validateLogoFile,
} from './validation';
import type { CreateTokenFormData, CreateTokenSecurityOptions, CreateTokenSuccess } from './types';
import { executeCreateToken, mapCreateTokenError } from './executeCreateToken';

export type WizardStep = 1 | 2 | 3;

interface CachedProof {
  proof: string;
  expiresAt: number; // Unix ms
}

const EMPTY_FORM: CreateTokenFormData = {
  name: '',
  symbol: '',
  totalSupply: '',
  decimals: '9',
  description: '',
  website: '',
  twitter: '',
  telegram: '',
};

export function useCreateTokenWizard() {
  const { connection } = useConnection();
  const wallet = useWallet();

  const [step, setStep] = useState<WizardStep>(1);
  const [formData, setFormData] = useState<CreateTokenFormData>(EMPTY_FORM);
  const [options, setOptions] = useState<CreateTokenSecurityOptions>({
    revokeMint: true,
    revokeFreeze: true,
    makeImmutable: true,
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [success, setSuccess] = useState<CreateTokenSuccess | null>(null);

  // Cached auth proof (5-minute TTL) — same pattern as phase 01
  const proofCacheRef = useRef<CachedProof | null>(null);

  const getAuthProof = useCallback(async (): Promise<string | null> => {
    const now = Date.now();
    if (proofCacheRef.current && proofCacheRef.current.expiresAt - now > 30_000) {
      return proofCacheRef.current.proof;
    }
    const { publicKey, signMessage } = wallet as WalletContextState;
    if (!publicKey || !signMessage) return null;
    try {
      const pubkeyStr = publicKey.toBase58();
      const challengeRes = await fetch(
        `/api/auth/challenge?wallet=${encodeURIComponent(pubkeyStr)}`,
      );
      if (!challengeRes.ok) return null;
      const { message, challengeToken } = (await challengeRes.json()) as {
        message: string;
        challengeToken: string;
      };
      const msgBytes = new TextEncoder().encode(message);
      const sigBytes = await signMessage(msgBytes);
      const sigBase64 = Buffer.from(sigBytes).toString('base64');
      const sessionRes = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet: pubkeyStr, message, signature: sigBase64, challengeToken }),
      });
      if (!sessionRes.ok) return null;
      const { proof } = (await sessionRes.json()) as { proof: string };
      if (!proof) return null;
      proofCacheRef.current = { proof, expiresAt: now + 4.5 * 60_000 };
      return proof;
    } catch {
      return null;
    }
  }, [wallet]);

  const hasCoreFields = useMemo(
    () =>
      formData.name.trim() !== '' &&
      formData.symbol.trim() !== '' &&
      formData.totalSupply.trim() !== '' &&
      formData.decimals.trim() !== '',
    [formData],
  );

  const fees: CreateTokenFees = useMemo(
    () =>
      calculateTokenFees({
        hasCoreFields,
        hasDescription: formData.description.trim() !== '',
        hasLogo: logoFile !== null,
        hasWebsite: formData.website.trim() !== '',
        hasTwitter: formData.twitter.trim() !== '',
        hasTelegram: formData.telegram.trim() !== '',
        options,
      }),
    [formData, logoFile, hasCoreFields, options],
  );

  const setField = useCallback((name: keyof CreateTokenFormData, value: string) => {
    setFormData((prev) => {
      if (name === 'symbol') return { ...prev, symbol: value.slice(0, 8).toUpperCase() };
      return { ...prev, [name]: value };
    });
  }, []);

  const setLogo = useCallback((file: File | null) => {
    setStepErrors((e) => ({ ...e, logo: '' }));
    if (!file) {
      setLogoFile(null);
      setLogoPreview('');
      return;
    }
    const err = validateLogoFile(file);
    if (err) {
      setStepErrors((e) => ({ ...e, logo: err }));
      return;
    }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setLogoPreview(reader.result as string);
    reader.readAsDataURL(file);
  }, []);

  const validateStep1 = useCallback((): boolean => {
    const parsed = detailsSchema.safeParse(formData);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      // Joint check: supply decimals vs chosen decimals
      const supplyErr = validateSupply(formData.totalSupply, formData.decimals);
      if (supplyErr) errs.totalSupply = supplyErr;
      setStepErrors(errs);
      return false;
    }
    const supplyErr = validateSupply(formData.totalSupply, formData.decimals);
    if (supplyErr) {
      setStepErrors({ totalSupply: supplyErr });
      return false;
    }
    setStepErrors({});
    return true;
  }, [formData]);

  const goNext = useCallback(() => {
    if (step === 1 && !validateStep1()) return;
    setStep((s) => (s === 1 ? 2 : s === 2 ? 3 : s));
  }, [step, validateStep1]);

  const goBack = useCallback(() => {
    setStep((s) => (s === 2 ? 1 : s === 3 ? 2 : s));
  }, []);

  const submit = useCallback(async () => {
    if (!wallet.publicKey) {
      toast.error(C.createTokenMissingWallet);
      return;
    }
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    setIsLoading(true);
    try {
      const result = await executeCreateToken({
        connection,
        wallet,
        formData,
        options,
        logoFile,
        totalFeeSol: fees.total,
        getAuthProof,
        onStatus: setStatusMsg,
      });
      setSuccess(result);
      // Local activity log — signature + token symbol only
      logActivity('create-token', result.signature, formData.symbol || 'New token');
      toast.success(C.createTokenSuccessTitle);
    } catch (err) {
      toast.error(mapCreateTokenError(err));
    } finally {
      setIsLoading(false);
      setStatusMsg('');
    }
  }, [
    connection,
    wallet,
    formData,
    options,
    logoFile,
    fees.total,
    getAuthProof,
    validateStep1,
  ]);

  const reset = useCallback(() => {
    setSuccess(null);
    setFormData(EMPTY_FORM);
    setLogoFile(null);
    setLogoPreview('');
    setStep(1);
    setStepErrors({});
  }, []);

  return {
    step,
    formData,
    setField,
    options,
    setOptions,
    logoFile,
    logoPreview,
    setLogo,
    stepErrors,
    fees,
    isLoading,
    statusMsg,
    success,
    goNext,
    goBack,
    submit,
    reset,
    connected: wallet.connected,
  };
}
