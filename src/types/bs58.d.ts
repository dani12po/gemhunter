// Local type declaration for bs58 (no @types/bs58 package available).
// bs58 exports a base-x encoder/decoder for the Bitcoin base58 alphabet.
declare module 'bs58' {
  const bs58: {
    encode(buffer: Uint8Array | Buffer): string;
    decode(str: string): Uint8Array;
  };
  export default bs58;
}
