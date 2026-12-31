import React, { useEffect, useRef, useState } from 'react';
import { Coins, Hammer, Sparkles, X } from 'lucide-react';
import { getShopItemsByNpc, getShopItemCost, SHOP_NPCS, ShopItemDef, ShopNpcId } from '../game/designSystems';
import { NPC_BY_ID, NPCId } from '../game/lore';

interface Props {
  npcId: NPCId;
  gold: number;
  purchasedCounts: Record<string, number>;
  onBuy: (item: ShopItemDef) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<Props> = ({
  npcId,
  gold,
  purchasedCounts,
  onBuy,
  onClose,
}) => {
  const npc = NPC_BY_ID[npcId];
  const shopId: ShopNpcId = npcId in SHOP_NPCS ? (npcId as ShopNpcId) : 'torin';
  const items = getShopItemsByNpc(shopId);

  const prevGoldRef = useRef(gold);
  const lastClickedItemRef = useRef<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const [goldFlashSeq, setGoldFlashSeq] = useState(0);
  const [pulsedItem, setPulsedItem] = useState<{ id: string; seq: number } | null>(null);

  useEffect(() => {
    const prevGold = prevGoldRef.current;
    prevGoldRef.current = gold;

    if (gold < prevGold) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const itemId = lastClickedItemRef.current;
      lastClickedItemRef.current = null;

      if (!reducedMotion) {
        setGoldFlashSeq((s) => s + 1);
        if (itemId) {
          setPulsedItem((prev) => ({ id: itemId, seq: (prev?.seq ?? 0) + 1 }));
        }
        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = window.setTimeout(() => {
          setPulsedItem(null);
          flashTimerRef.current = null;
        }, 460);
      }
    }
  }, [gold]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const handleBuy = (item: ShopItemDef) => {
    lastClickedItemRef.current = item.id;
    onBuy(item);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/74 backdrop-blur-md p-4 lex-backdrop-enter">
      <div className="lex-panel lex-panel-ornate rounded-3xl w-[min(620px,95vw)] overflow-hidden lex-modal-enter">
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-300/20">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border"
              style={{ borderColor: `${npc.color}88`, background: `${npc.color}20`, color: npc.color }}
            >
              {npcId === 'torin' ? <Hammer className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-display font-bold text-lg tracking-wider text-amber-100">
                {npc.name} — {npc.role}
              </h2>
              <p className="text-xs text-amber-100/60">{npc.shopHint ?? 'Spend gold earned from quests & combat.'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-xs font-mono-code font-bold text-amber-300 flex items-center gap-1.5">
              {goldFlashSeq > 0 && (
                <span
                  key={goldFlashSeq}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full lex-pulse-success"
                />
              )}
              <Coins className="w-3.5 h-3.5" />
              {gold}g
            </div>
            <button onClick={onClose} className="rounded-xl p-1.5 hover:bg-white/10 text-amber-100 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((item, idx) => {
            const count = purchasedCounts[item.id] ?? 0;
            const cost = getShopItemCost(item, count);
            const maxed = item.maxPurchases !== undefined && count >= item.maxPurchases;
            const canAfford = gold >= cost && !maxed;
            const isFlashing = pulsedItem?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!canAfford}
                onClick={() => handleBuy(item)}
                style={{ animationDelay: `${Math.min(idx, 7) * 45}ms` }}
                className={`relative lex-stagger-item text-left rounded-2xl p-4 border transition flex flex-col justify-between gap-2 ${
                  canAfford
                    ? 'bg-white/[0.04] border-amber-300/35 hover:border-amber-300 hover:bg-amber-400/10 cursor-pointer'
                    : 'bg-white/[0.02] border-white/10 opacity-55 cursor-not-allowed'
                }`}
              >
                {isFlashing && (
                  <span
                    key={pulsedItem.seq}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-2xl lex-pulse-success"
                  />
                )}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-display font-bold text-sm text-amber-50">{item.title}</span>
                    <span className="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-black/50 text-sky-300">
                      {item.keyword}
                    </span>
                  </div>
                  <div className="text-xs text-emerald-300 font-semibold">{item.effectText}</div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs font-mono-code">
                  <span className="text-amber-100/50">
                    {item.maxPurchases ? `Lv ${count}/${item.maxPurchases}` : `Owned: ${count}`}
                  </span>
                  <span className={maxed ? 'text-emerald-300' : canAfford ? 'text-amber-300 font-bold' : 'text-rose-300'}>
                    {maxed ? 'MAXED' : `${cost}g`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
