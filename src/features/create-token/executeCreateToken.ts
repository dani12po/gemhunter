/**
 * On-chain token creation action (T3).
 * Transaction logic moved verbatim from the former page monolith, with:
 *  - supply parsed via parseSupplyToBigInt (BigInt, SEC-12)
 *  - platform fee in lamports from calculateTokenFees
 *  - errors mapped via mapSolanaError
 */

import {
  Keypair,
  Transaction,
  SystemProgram,
  PublicKey as Web3PublicKey,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import type { Connection, TransactionSignature } from '@solana/web3.js';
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
import { getPlatformFeeWallet } from '@/lib/constants';
import { mapSolanaError } from '@/lib/errors/solana';
import { platformFeeLamports } from '@/lib/token/fees';
import { parseSupplyToBigInt } from '@/lib/token/parseSupply';
import type { CreateTokenFormData, CreateTokenSecurityOptions, CreateTokenSuccess } from './types';
import type { WalletContextState } from '@solana/wallet-adapter-react';

const METADATA_PROGRAM_ID_STR = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';

export interface ExecuteCreateTokenParams {
  connection: Connection;
  wallet: WalletContextState;
  formData: CreateTokenFormData;
  options: CreateTokenSecurityOptions;
  logoFile: File | null;
  totalFeeSol: number;
  /** Returns a cached auth proof (5-min TTL) or null when unavailable. */
  getAuthProof: () => Promise<string | null>;
  onStatus: (msg: string) => void;
}

export async function executeCreateToken(
  params: ExecuteCreateTokenParams,
): Promise<CreateTokenSuccess> {
  const { connection, wallet, formData, options, logoFile, totalFeeSol, getAuthProof, onStatus } =
    params;
  const publicKey = wallet.publicKey;
  if (!publicKey || !wallet.sendTransaction) {
    throw new Error('Connect your wallet to create a token.');
  }

  const name = formData.name.trim();
  const symbol = formData.symbol.trim();
  const decimalsNum = Number(formData.decimals);
  const rawSupply = parseSupplyToBigInt(formData.totalSupply.trim(), decimalsNum);

  const feeWallet = getPlatformFeeWallet();
  if (!feeWallet) {
    throw new Error(
      'Platform fee wallet is not configured. Set NEXT_PUBLIC_PLATFORM_FEE_WALLET in .env.local.',
    );
  }

  onStatus('Uploading metadata to IPFS…');

  // Step 1: Upload logo + metadata to IPFS via the API route (phase 01 auth)
  let metadataUrl = '';
  if (logoFile) {
    const data = new FormData();
    data.append('logo', logoFile);
    data.append('name', name);
    data.append('symbol', symbol);
    data.append('description', formData.description);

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
    if (!uploadData.success) throw new Error(uploadData.error || 'Failed to upload to IPFS');
    metadataUrl = uploadData.metadataUrl;
  }

  onStatus('Building transaction…');
  const mintKeypair = Keypair.generate();
  const mintLen = MINT_SIZE;
  const mintRentLamports = await connection.getMinimumBalanceForRentExemption(mintLen);
  const ataRentLamports = await connection.getMinimumBalanceForRentExemption(165);
  const platformFee = platformFeeLamports(totalFeeSol);
  const txFeeBuffer = 20000;

  const totalRequired = mintRentLamports + ataRentLamports + Number(platformFee) + txFeeBuffer;
  const userBalance = await connection.getBalance(publicKey);

  if (userBalance < totalRequired) {
    throw new Error(
      `Insufficient SOL. Required: ~${(totalRequired / LAMPORTS_PER_SOL).toFixed(4)} SOL, ` +
        `your balance: ${(userBalance / LAMPORTS_PER_SOL).toFixed(4)} SOL.`,
    );
  }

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

  // 4. Mint supply (raw BigInt — no float)
  transaction.add(
    createMintToInstruction(mintKeypair.publicKey, userATA, publicKey, rawSupply, [], TOKEN_PROGRAM_ID),
  );

  // 5. Metaplex metadata on-chain
  if (metadataUrl) {
    const umi = createUmi(connection.rpcEndpoint);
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
      isMutable: !options.makeImmutable,
      collectionDetails: null,
    }).getInstructions()[0];
    transaction.add(toWeb3JsInstruction(umiInstruction));
  }

  // 6. Revoke Freeze Authority
  if (options.revokeFreeze) {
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
  if (options.revokeMint) {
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
  if (platformFee > 0n) {
    transaction.add(
      SystemProgram.transfer({
        fromPubkey: publicKey,
        toPubkey: new Web3PublicKey(feeWallet),
        lamports: platformFee,
      }),
    );
  }

  onStatus('Waiting for wallet signature…');
  transaction.sign(mintKeypair);
  const signature: TransactionSignature = await wallet.sendTransaction(transaction, connection);

  onStatus('Waiting for blockchain confirmation…');
  await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');

  return { mint: mintKeypair.publicKey.toString(), ata: userATA.toString(), signature };
}

/** Wraps execution errors through the centralized mapper. */
export function mapCreateTokenError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  // IPFS / config errors carry their own friendly text already
  if (msg.startsWith('Insufficient SOL') || msg.startsWith('Platform fee wallet')) return msg;
  return mapSolanaError(err);
}
