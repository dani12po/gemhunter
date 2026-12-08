/**
 * Raydium CPMM LP mint guard (T5). A token is treated as an LP token only
 * when its mint authority equals one of these program addresses.
 * This guard is mandatory — never remove (see KNOWN_LIMITATIONS, GH audit).
 */

export const RAYDIUM_CPMM_MAINNET = 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C';
export const RAYDIUM_CPMM_DEVNET = 'CPMDWBwJDtYax9qW7AyRuVC19Cc4L4Vcy4n2BHAbHkCW';
