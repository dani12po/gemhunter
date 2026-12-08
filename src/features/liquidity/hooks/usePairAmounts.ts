'use client';

/**
 * Bidirectional amount/target-price calculator for the Add Liquidity form
 * (T4). Decimal.js math extracted verbatim from the monolith.
 */

import { useEffect, useState } from 'react';
import Decimal from 'decimal.js';

Decimal.set({ precision: 30 });

export function usePairAmounts(solPrice: number, resetKey = 0) {
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [targetPriceUsd, setTargetPriceUsd] = useState('');

  useEffect(() => {
    setAmountA('');
    setAmountB('');
  }, [resetKey]);

  const handleAmountAChange = (val: string) => {
    setAmountA(val);
    if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
      if (targetPriceUsd && parseFloat(targetPriceUsd) > 0) {
        try {
          const sol = new Decimal(val);
          const priceUsd = new Decimal(targetPriceUsd);
          setAmountB(sol.mul(solPrice).div(priceUsd).toFixed(0));
        } catch {
          /* ignore */
        }
      } else if (amountB && parseFloat(amountB) > 0) {
        const price = (parseFloat(val) * solPrice) / parseFloat(amountB);
        setTargetPriceUsd(price.toFixed(10).replace(/\.?0+$/, ''));
      }
    }
  };

  const handleAmountBChange = (val: string) => {
    setAmountB(val);
    if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
      if (targetPriceUsd && parseFloat(targetPriceUsd) > 0) {
        try {
          const token = new Decimal(val);
          const priceUsd = new Decimal(targetPriceUsd);
          setAmountA(token.mul(priceUsd).div(solPrice).toFixed(9).replace(/\.?0+$/, ''));
        } catch {
          /* ignore */
        }
      } else if (amountA && parseFloat(amountA) > 0) {
        const price = (parseFloat(amountA) * solPrice) / parseFloat(val);
        setTargetPriceUsd(price.toFixed(10).replace(/\.?0+$/, ''));
      }
    }
  };

  const handleTargetPriceChange = (val: string) => {
    const cleanVal = val.replace(',', '.');
    setTargetPriceUsd(cleanVal);
    if (cleanVal && !isNaN(parseFloat(cleanVal)) && parseFloat(cleanVal) > 0) {
      if (amountB && parseFloat(amountB) > 0) {
        try {
          const tokenBAmount = new Decimal(amountB);
          const tokenPriceInSol = new Decimal(cleanVal).div(solPrice);
          setAmountA(tokenBAmount.mul(tokenPriceInSol).toFixed(9).replace(/\.?0+$/, ''));
        } catch {
          /* ignore */
        }
      } else if (amountA && parseFloat(amountA) > 0) {
        try {
          const solAmount = new Decimal(amountA);
          const priceUsd = new Decimal(cleanVal);
          setAmountB(solAmount.mul(solPrice).div(priceUsd).toFixed(0));
        } catch {
          /* ignore */
        }
      }
    }
  };

  return {
    amountA,
    amountB,
    targetPriceUsd,
    handleAmountAChange,
    handleAmountBChange,
    handleTargetPriceChange,
  };
}
