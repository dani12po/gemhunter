'use client';
import React, { useState, useRef } from 'react';
import { Header } from '../../components/layout/Header';
import { SwapModal } from '../../components/swap/SwapModal';
import { GemButton } from '../../components/ui/GemButton';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  Keypair,
  Transaction,
  SystemProgram,
  PublicKey as Web3PublicKey,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import {
  createInitializeMintInstruction,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  getAssociatedTokenAddress,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createSetAuthorityInstruction,
  AuthorityType,
  MINT_SIZE,
} from '@solana/spl-token';
import { createMetadataAccountV3 } from '@metaplex-foundation/mpl-token-metadata';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { toWeb3JsInstruction } from '@metaplex-foundation/umi-web3js-adapters';
import { publicKey as umiPublicKey, createNoopSigner } from '@metaplex-foundation/umi';
import { explorerAddressUrl, explorerTxUrl } from '@/lib/explorer';
import { getPlatformFeeWallet } from '@/lib/constants';
import { DEFAULT_NETWORK } from '@/lib/network/defaults';

// Cached proof state (in-memory, 5-minute TTL)
interface CachedProof {
  proof: string;
  expiresAt: number; // Unix ms
}

export default function CreateTokenPage() {
  const [formData, setFormData] = useState({
    name: '',
    symbol: '',
    totalSupply: '',
    decimals: '9',
    description: '',
    website: '',
    twitter: '',
    telegram: '',
  });

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [isCreated, setIsCreated] = useState(false);
  const [createdTokenAddress, setCreatedTokenAddress] = useState('');
  const [createdTokenATA, setCreatedTokenATA] = useState('');
  const [createdSignature, setCreatedSignature] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [isSwapOpen, setIsSwapOpen] = useState(false);

  const [revokeMint, setRevokeMint] = useState(true);
  const [revokeFreeze, setRevokeFreeze] = useState(true);
  const [makeImmutable, setMakeImmutable] = useState(true);

  // Cached auth proof (5-minute TTL)
  const proofCacheRef = useRef<CachedProof | null>(null);

  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected, signMessage } = useWallet();

  /**
   * Obtain a valid auth proof: return cached if still valid, else challenge→sign→session.
   * Returns null if wallet lacks signMessage support.
   */
  async function getAuthProof(): Promise<string | null> {
    const now = Date.now();
    // Return cached proof if still valid (> 30s remaining)
    if (proofCacheRef.current && proofCacheRef.current.expiresAt - now > 30_000) {
      return proofCacheRef.current.proof;
    }
    if (!publicKey || !signMessage) return null;
    try {
      const pubkeyStr = publicKey.toBase58();
      // 1. Get challenge
      const challengeRes = await fetch(
        `/api/auth/challenge?wallet=${encodeURIComponent(pubkeyStr)}`,
      );
      if (!challengeRes.ok) return null;
      const { message, challengeToken } = (await challengeRes.json()) as {
        message: string;
        challengeToken: string;
        expiresAt: string;
      };
      // 2. Sign the message
      const msgBytes = new TextEncoder().encode(message);
      const sigBytes = await signMessage(msgBytes);
      const sigBase64 = Buffer.from(sigBytes).toString('base64');
      // 3. Exchange for session proof
      const sessionRes = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet: pubkeyStr, message, signature: sigBase64, challengeToken }),
      });
      if (!sessionRes.ok) return null;
      const { proof } = (await sessionRes.json()) as { proof: string };
      if (!proof) return null;
      // Cache for ~5 min TTL (minus 30s buffer)
      proofCacheRef.current = { proof, expiresAt: now + 4.5 * 60_000 };
      return proof;
    } catch {
      return null;
    }
  }

  // Dynamic fee calculator
  const hasCoreFields =
    formData.name.trim() !== '' &&
    formData.symbol.trim() !== '' &&
    formData.totalSupply.trim() !== '' &&
    formData.decimals.trim() !== '';

  const baseFee = hasCoreFields ? 0.1 : 0;

  let optionalFieldsFee = 0;
  if (formData.description?.trim()) optionalFieldsFee += 0.01;
  if (logoFile) optionalFieldsFee += 0.01;
  if (formData.website?.trim()) optionalFieldsFee += 0.01;
  if (formData.twitter?.trim()) optionalFieldsFee += 0.01;
  if (formData.telegram?.trim()) optionalFieldsFee += 0.01;

  const securityFee =
    (revokeMint ? 0.01 : 0) + (revokeFreeze ? 0.01 : 0) + (makeImmutable ? 0.01 : 0);

  const totalFee = baseFee + optionalFieldsFee + securityFee;
  const creationFee = totalFee.toFixed(2);

  const isFullySecure = revokeMint && revokeFreeze && makeImmutable;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'symbol') {
      setFormData({ ...formData, [name]: value.slice(0, 8).toUpperCase() });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500 * 1024) {
        alert('Ukuran file terlalu besar! Maksimal 500KB.');
        return;
      }
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setLogoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleCreate = async () => {
    if (!connected || !publicKey) {
      alert('Harap hubungkan wallet!');
      return;
    }

    const name = formData.name.trim();
    const symbol = formData.symbol.trim();
    const supplyNum = parseFloat(formData.totalSupply);
    const decimalsNum = parseInt(formData.decimals);

    if (!name || !symbol || isNaN(supplyNum) || isNaN(decimalsNum)) {
      alert('Isi data dengan benar');
      return;
    }

    // Fee wallet must be configured (single source: NEXT_PUBLIC_PLATFORM_FEE_WALLET)
    const feeWallet = getPlatformFeeWallet();
    if (!feeWallet) {
      alert(
        'Platform fee wallet belum dikonfigurasi. Set NEXT_PUBLIC_PLATFORM_FEE_WALLET di .env.local.',
      );
      return;
    }

    setIsLoading(true);
    setStatusMsg('Mengunggah metadata ke IPFS...');

    try {
      // Step 1: Upload logo + metadata ke IPFS via API route
      let metadataUrl = '';
      if (logoFile) {
        const data = new FormData();
        data.append('logo', logoFile);
        data.append('name', name);
        data.append('symbol', symbol);
        data.append('description', formData.description);

        // Obtain auth proof for upload endpoint
        const authProof = await getAuthProof();
        const uploadHeaders: Record<string, string> = {};
        if (authProof) {
          uploadHeaders['Authorization'] = `Bearer ${authProof}`;
        }

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: data,
          headers: uploadHeaders,
        });
        const uploadData = await uploadRes.json();
        if (!uploadData.success) throw new Error(uploadData.error || 'Gagal mengunggah ke IPFS');
        metadataUrl = uploadData.metadataUrl;
      }

      setStatusMsg('Membangun transaksi...');
      const mintKeypair = Keypair.generate();
      const mintLen = MINT_SIZE;
      const mintRentLamports = await connection.getMinimumBalanceForRentExemption(mintLen);
      const ataRentLamports = await connection.getMinimumBalanceForRentExemption(165);
      const platformFeeLamports = Math.floor(totalFee * LAMPORTS_PER_SOL);
      const txFeeBuffer = 20000;

      const totalRequired = mintRentLamports + ataRentLamports + platformFeeLamports + txFeeBuffer;
      const userBalance = await connection.getBalance(publicKey);

      if (userBalance < totalRequired) {
        const totalSol = (totalRequired / LAMPORTS_PER_SOL).toFixed(4);
        alert(
          `Saldo SOL tidak cukup!\n\nDibutuhkan: ~${totalSol} SOL\nSaldo kamu: ${(userBalance / LAMPORTS_PER_SOL).toFixed(4)} SOL`,
        );
        return;
      }

      const rawSupply = BigInt(Math.round(supplyNum)) * 10n ** BigInt(decimalsNum);

      const userATA = await getAssociatedTokenAddress(
        mintKeypair.publicKey,
        publicKey,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      );

      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
      const transaction = new Transaction();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = publicKey;

      // 1. Create mint account
      transaction.add(
        SystemProgram.createAccount({
          fromPubkey: publicKey,
          newAccountPubkey: mintKeypair.publicKey,
          space: mintLen,
          lamports: mintRentLamports,
          programId: TOKEN_PROGRAM_ID,
        }),
      );

      // 2. Initialize mint
      transaction.add(
        createInitializeMintInstruction(
          mintKeypair.publicKey,
          decimalsNum,
          publicKey,
          publicKey,
          TOKEN_PROGRAM_ID,
        ),
      );

      // 3. Create ATA
      transaction.add(
        createAssociatedTokenAccountInstruction(
          publicKey,
          userATA,
          publicKey,
          mintKeypair.publicKey,
          TOKEN_PROGRAM_ID,
          ASSOCIATED_TOKEN_PROGRAM_ID,
        ),
      );

      // 4. Mint supply
      transaction.add(
        createMintToInstruction(
          mintKeypair.publicKey,
          userATA,
          publicKey,
          rawSupply,
          [],
          TOKEN_PROGRAM_ID,
        ),
      );

      // 5. Metaplex metadata on-chain
      if (metadataUrl) {
        const umi = createUmi(connection.rpcEndpoint);
        const METADATA_PROGRAM_ID_STR = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';
        const metadataProgramId = new Web3PublicKey(METADATA_PROGRAM_ID_STR);
        const [metadataPDA] = Web3PublicKey.findProgramAddressSync(
          [Buffer.from('metadata'), metadataProgramId.toBuffer(), mintKeypair.publicKey.toBuffer()],
          metadataProgramId,
        );
        const umiInstruction = (createMetadataAccountV3 as any)(umi, {
          metadata: umiPublicKey(metadataPDA.toBase58()),
          mint: umiPublicKey(mintKeypair.publicKey.toBase58()),
          mintAuthority: createNoopSigner(umiPublicKey(publicKey.toBase58())),
          payer: createNoopSigner(umiPublicKey(publicKey.toBase58())),
          updateAuthority: umiPublicKey(publicKey.toBase58()),
          data: {
            name,
            symbol,
            uri: metadataUrl,
            sellerFeeBasisPoints: 0,
            creators: null,
            collection: null,
            uses: null,
          },
          isMutable: !makeImmutable,
          collectionDetails: null,
        }).getInstructions()[0];
        transaction.add(toWeb3JsInstruction(umiInstruction));
      }

      // 6. Revoke Freeze Authority
      if (revokeFreeze) {
        transaction.add(
          createSetAuthorityInstruction(
            mintKeypair.publicKey,
            publicKey,
            AuthorityType.FreezeAccount,
            null,
          ),
        );
      }

      // 7. Revoke Mint Authority
      if (revokeMint) {
        transaction.add(
          createSetAuthorityInstruction(
            mintKeypair.publicKey,
            publicKey,
            AuthorityType.MintTokens,
            null,
          ),
        );
      }

      // 8. Platform fee
      if (platformFeeLamports > 0) {
        transaction.add(
          SystemProgram.transfer({
            fromPubkey: publicKey,
            toPubkey: new Web3PublicKey(feeWallet),
            lamports: platformFeeLamports,
          }),
        );
      }

      setStatusMsg('Menunggu tanda tangan wallet...');
      transaction.sign(mintKeypair);
      const signature = await sendTransaction(transaction, connection);

      setStatusMsg('Menunggu konfirmasi blockchain...');
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );

      setCreatedTokenAddress(mintKeypair.publicKey.toString());
      setCreatedTokenATA(userATA.toString());
      setCreatedSignature(signature);
      setIsCreated(true);
      setStatusMsg('');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err);
      let friendlyMsg = msg;
      if (msg.includes('403') || msg.includes('Access forbidden'))
        friendlyMsg =
          'RPC node memblokir request. Silakan ganti RPC endpoint di .env.local (gunakan Helius/Alchemy gratis).';
      else if (msg.includes('insufficient funds') || msg.includes('Insufficient'))
        friendlyMsg = 'Saldo SOL tidak cukup untuk membayar biaya transaksi.';
      else if (msg.includes('User rejected') || msg.includes('rejected'))
        friendlyMsg = 'Transaksi dibatalkan oleh user.';
      else if (msg.includes('Blockhash not found') || msg.includes('block height exceeded'))
        friendlyMsg = 'Transaksi expired karena terlalu lama. Silakan coba lagi.';
      alert(`Gagal membuat token:\n\n${friendlyMsg}`);
    } finally {
      setIsLoading(false);
      setStatusMsg('');
    }
  };

  return (
    <div
      className="bg-gem-bg text-gem-text min-h-screen"
      style={{ fontFamily: "'Trebuchet MS', Verdana, Geneva, sans-serif" }}
    >
      <Header onSwapOpen={() => setIsSwapOpen(true)} />

      <div
        style={{
          paddingTop: 96,
          paddingBottom: 60,
          paddingLeft: 16,
          paddingRight: 16,
          maxWidth: 1280,
          margin: '0 auto',
        }}
      >
        <div className="mb-8">
          <h1 className="text-gem-text font-bold mb-2" style={{ fontSize: 28 }}>
            Create SPL Token{' '}
            <span
              className="bg-gem-card-hover border border-gem-border text-gem-muted text-[10px] px-1.5 py-0.5 align-middle"
              style={{ verticalAlign: 'middle' }}
            >
              v2.0
            </span>
          </h1>
          <p className="text-gem-subtle text-sm">
            Luncurkan token Solana kamu sendiri dengan Logo & Metadata IPFS
          </p>
        </div>

        {isCreated ? (
          <div className="bg-gem-green/5 border border-gem-green/30 rounded-xl p-8">
            <div className="text-center mb-6">
              <h2 className="text-gem-text font-bold text-xl mb-2">Token Berhasil Dibuat</h2>
              <p className="text-gem-muted text-sm">
                Token SPL kamu sudah live dengan metadata on-chain.
              </p>
            </div>

            <div className="mb-3 bg-[#111] border border-gem-border rounded-lg px-4 py-3">
              <div className="text-gem-subtle text-[10px] uppercase tracking-wide mb-1">
                Mint Address (CA Token)
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-gem-amber font-mono text-xs break-all">
                  {createdTokenAddress}
                </code>
                <GemButton
                  size="sm"
                  variant="default"
                  onClick={() => navigator.clipboard.writeText(createdTokenAddress)}
                >
                  Copy
                </GemButton>
              </div>
            </div>

            <div className="mb-3 bg-[#111] border border-gem-border rounded-lg px-4 py-3">
              <div className="text-gem-subtle text-[10px] uppercase tracking-wide mb-1">
                Token Account (ATA)
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-gem-green font-mono text-xs break-all">
                  {createdTokenATA}
                </code>
                <GemButton
                  size="sm"
                  variant="default"
                  onClick={() => navigator.clipboard.writeText(createdTokenATA)}
                >
                  Copy
                </GemButton>
              </div>
            </div>

            <div className="flex gap-2 mb-4">
              <a
                href={explorerAddressUrl(createdTokenAddress, DEFAULT_NETWORK)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-gem-surface border border-gem-border text-gem-blue py-2.5 rounded-lg text-center no-underline text-xs font-bold hover:border-gem-blue transition-colors"
              >
                Lihat di Explorer
              </a>
              <a
                href={explorerTxUrl(createdSignature, DEFAULT_NETWORK)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-gem-surface border border-gem-border text-gem-muted py-2.5 rounded-lg text-center no-underline text-xs hover:border-gem-border-subtle transition-colors"
              >
                Lihat Transaksi
              </a>
            </div>

            <div className="bg-gem-amber/10 border border-gem-amber/30 rounded-lg p-3 mb-4">
              <div className="text-gem-amber text-[11px] font-bold mb-1.5">
                Langkah Selanjutnya (Opsional)
              </div>
              <ul className="text-gem-muted text-[11px] pl-4 m-0 leading-7 list-disc">
                <li>
                  Metadata sudah on-chain via Metaplex — nama, logo, deskripsi sudah tersimpan
                </li>
                <li>
                  Tambah likuiditas di <strong className="text-gem-text">Raydium</strong> atau{' '}
                  <strong className="text-gem-text">Meteora</strong>
                </li>
                <li>Simpan Mint Address — ini adalah &quot;CA&quot; token kamu</li>
              </ul>
            </div>

            <button
              onClick={() => {
                setIsCreated(false);
                setCreatedTokenAddress('');
                setCreatedTokenATA('');
                setCreatedSignature('');
                setLogoFile(null);
                setLogoPreview('');
              }}
              className="w-full bg-transparent border-none text-gem-subtle text-sm cursor-pointer py-2"
            >
              Buat Token Lain
            </button>
          </div>
        ) : (
          <div className="create-token-grid">
            {/* Form */}
            <div className="bg-gem-card border border-gem-border-subtle border-t-[3px] border-t-gem-amber rounded-xl p-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Token Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Solana Gem"
                    className="w-full bg-[#111] border border-gem-border text-gem-text px-3.5 py-2.5 text-sm outline-none focus:border-gem-amber"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Symbol * (Max 8)
                  </label>
                  <input
                    type="text"
                    name="symbol"
                    value={formData.symbol}
                    onChange={handleChange}
                    placeholder="GEM"
                    className="w-full bg-[#111] border border-gem-border text-gem-text px-3.5 py-2.5 text-sm outline-none focus:border-gem-amber"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Total Supply *
                  </label>
                  <input
                    type="number"
                    name="totalSupply"
                    value={formData.totalSupply}
                    onChange={handleChange}
                    placeholder="1000000000"
                    className="w-full bg-[#111] border border-gem-border text-gem-text px-3.5 py-2.5 text-sm outline-none focus:border-gem-amber"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Decimals
                  </label>
                  <input
                    type="number"
                    name="decimals"
                    value={formData.decimals}
                    onChange={handleChange}
                    min="0"
                    max="9"
                    className="w-full bg-[#111] border border-gem-border text-gem-text px-3.5 py-2.5 text-sm outline-none focus:border-gem-amber"
                  />
                </div>
              </div>

              <div className="space-y-2 mb-6">
                <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Tell the world about your token..."
                  rows={3}
                  className="w-full bg-[#111] border border-[#444] text-white px-4 py-3 rounded-xl focus:outline-none focus:border-[#f5a623] transition-all resize-none text-sm"
                />
              </div>

              <div className="space-y-2 mb-6">
                <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                  Token Logo (PNG/JPG) *
                </label>
                <div className="flex gap-3 items-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="hidden"
                    id="logo-upload"
                  />
                  <label
                    htmlFor="logo-upload"
                    className="flex-1 bg-[#111] border border-dashed border-gem-border text-gem-muted text-xs cursor-pointer text-center py-3 rounded-lg"
                  >
                    {logoFile ? logoFile.name : 'Klik untuk pilih gambar logo'}
                  </label>
                  {logoPreview && (
                    <img
                      src={logoPreview}
                      alt="Preview"
                      className="w-11 h-11 rounded-lg object-cover border border-gem-border"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Website
                  </label>
                  <input
                    type="url"
                    name="website"
                    value={formData.website}
                    onChange={handleChange}
                    placeholder="https://..."
                    className="w-full bg-[#111] border border-[#444] text-white px-4 py-2 rounded-xl text-xs focus:outline-none focus:border-[#f5a623] transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Twitter
                  </label>
                  <input
                    type="text"
                    name="twitter"
                    value={formData.twitter}
                    onChange={handleChange}
                    placeholder="@handle"
                    className="w-full bg-[#111] border border-[#444] text-white px-4 py-2 rounded-xl text-xs focus:outline-none focus:border-[#f5a623] transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                    Telegram
                  </label>
                  <input
                    type="text"
                    name="telegram"
                    value={formData.telegram}
                    onChange={handleChange}
                    placeholder="t.me/..."
                    className="w-full bg-[#111] border border-[#444] text-white px-4 py-2 rounded-xl text-xs focus:outline-none focus:border-[#f5a623] transition-all"
                  />
                </div>
              </div>

              {/* Security Options */}
              <div className="mt-5 mb-6">
                <div className="flex justify-between items-center mb-3">
                  <div className="font-semibold text-gem-amber text-sm">Security Options</div>
                  <div
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${isFullySecure ? 'text-gem-green bg-gem-green/10' : 'text-gem-red bg-gem-red/10'}`}
                  >
                    {isFullySecure ? 'SAFE' : 'RISK'}
                  </div>
                </div>
                <div className="flex gap-4 flex-wrap">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-gem-muted">
                    <input
                      type="checkbox"
                      checked={revokeMint}
                      onChange={(e) => setRevokeMint(e.target.checked)}
                    />
                    Revoke Mint (+0.01)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-gem-muted">
                    <input
                      type="checkbox"
                      checked={revokeFreeze}
                      onChange={(e) => setRevokeFreeze(e.target.checked)}
                    />
                    Revoke Freeze (+0.01)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-gem-muted">
                    <input
                      type="checkbox"
                      checked={makeImmutable}
                      onChange={(e) => setMakeImmutable(e.target.checked)}
                    />
                    Immutable Metadata (+0.01)
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-gem-border">
                <div className="flex items-center justify-between mb-4 px-1">
                  <span className="text-sm font-bold text-gem-muted">Biaya Pembuatan</span>
                  <span className="bg-gem-amber/10 text-gem-amber border border-gem-amber/30 px-3 py-1 rounded-full text-xs font-black">
                    {creationFee} SOL
                  </span>
                </div>
                <button
                  onClick={handleCreate}
                  disabled={
                    !formData.name ||
                    !formData.symbol ||
                    !formData.totalSupply ||
                    !logoFile ||
                    !connected ||
                    isLoading
                  }
                  style={{
                    width: '100%',
                    padding: '16px',
                    background:
                      !formData.name ||
                      !formData.symbol ||
                      !formData.totalSupply ||
                      !logoFile ||
                      !connected ||
                      isLoading
                        ? 'var(--gem-card-hover)'
                        : 'linear-gradient(135deg, var(--gem-amber), var(--gem-amber-dim))',
                    color:
                      !formData.name ||
                      !formData.symbol ||
                      !formData.totalSupply ||
                      !logoFile ||
                      !connected ||
                      isLoading
                        ? 'var(--gem-subtle)'
                        : 'var(--gem-bg)',
                    borderRadius: 12,
                    fontWeight: 'bold',
                    fontSize: 16,
                    cursor:
                      !formData.name ||
                      !formData.symbol ||
                      !formData.totalSupply ||
                      !logoFile ||
                      !connected ||
                      isLoading
                        ? 'not-allowed'
                        : 'pointer',
                    border: 'none',
                    transition: 'all 0.2s',
                    boxShadow: isLoading ? 'none' : '0 4px 15px rgba(245, 166, 35, 0.2)',
                  }}
                >
                  {isLoading
                    ? `${statusMsg || 'Memproses...'}`
                    : connected
                      ? 'Create Token with Logo'
                      : 'Connect Wallet to Create'}
                </button>
                <p className="text-[10px] text-center text-gray-600 mt-4 font-medium">
                  Token akan dibuat di Solana Mainnet. Pastikan data sudah benar sebelum konfirmasi.
                </p>
              </div>
            </div>

            {/* Preview */}
            <div className="space-y-6">
              <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest px-1">
                Live Preview
              </label>
              <div className="bg-gem-card border border-gem-border-subtle rounded-2xl p-8 relative overflow-hidden border-t-[2px] border-t-gem-amber">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gem-amber opacity-5 blur-3xl" />

                <div className="flex items-start justify-between mb-8">
                  <div className="flex items-center gap-5">
                    {logoPreview ? (
                      <img
                        src={logoPreview}
                        alt="Logo"
                        className="w-20 h-20 rounded-2xl border-2 border-gem-border-subtle shadow-2xl object-cover"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-gem-surface border-2 border-gem-border-subtle flex items-center justify-center text-2xl text-gem-amber font-bold">
                        SPL
                      </div>
                    )}
                    <div>
                      <h3 className="text-2xl font-black text-white leading-tight">
                        {formData.name || 'Token Name'}
                      </h3>
                      <span className="text-gem-green font-mono font-bold tracking-wider">
                        {formData.symbol || 'SYMBOL'}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gem-amber/10 border border-gem-amber/20 px-3 py-1 rounded-lg">
                    <span className="text-[10px] font-black text-gem-amber uppercase">
                      SPL Token
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6 mb-8">
                  <div className="bg-gem-surface p-4 rounded-2xl border border-gem-border-subtle/5">
                    <div className="text-[10px] uppercase font-black text-gray-500 mb-1">
                      Total Supply
                    </div>
                    <div className="text-lg font-mono font-bold text-gray-200">
                      {formData.totalSupply ? Number(formData.totalSupply).toLocaleString() : '0'}
                    </div>
                  </div>
                  <div className="bg-gem-surface p-4 rounded-2xl border border-gem-border-subtle/5">
                    <div className="text-[10px] uppercase font-black text-gray-500 mb-1">
                      Decimals
                    </div>
                    <div className="text-lg font-mono font-bold text-gray-200">
                      {formData.decimals}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] uppercase font-black text-gray-500 mb-2">
                      Description
                    </div>
                    <p className="text-sm text-gray-400 leading-relaxed min-h-[60px]">
                      {formData.description || 'No description provided.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-4 border-t border-gem-border-subtle/5">
                    {formData.website && (
                      <div className="w-8 h-8 rounded-lg bg-gem-surface flex items-center justify-center text-[10px] font-bold text-gray-400">
                        WEB
                      </div>
                    )}
                    {formData.twitter && (
                      <div className="w-8 h-8 rounded-lg bg-gem-surface flex items-center justify-center text-[10px] font-bold text-gray-400">
                        TWT
                      </div>
                    )}
                    {formData.telegram && (
                      <div className="w-8 h-8 rounded-lg bg-gem-surface flex items-center justify-center text-[10px] font-bold text-gray-400">
                        TG
                      </div>
                    )}
                    {!formData.website && !formData.twitter && !formData.telegram && (
                      <span className="text-[10px] text-gray-600 font-bold italic">
                        No social links
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-gem-amber/5 border border-gem-amber/20 p-6 rounded-2xl">
                <h4 className="text-gem-amber font-black text-xs uppercase mb-2">Penting</h4>
                <ul className="text-[11px] text-gray-400 space-y-2 list-disc pl-4">
                  <li>Logo akan diunggah ke IPFS (Pinata) secara permanen.</li>
                  <li>Metadata token akan disimpan secara on-chain (Metaplex).</li>
                  <li>Biaya pembuatan mencakup biaya sewa akun Solana + Biaya Platform.</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {isSwapOpen && <SwapModal token={null} onClose={() => setIsSwapOpen(false)} />}
    </div>
  );
}
