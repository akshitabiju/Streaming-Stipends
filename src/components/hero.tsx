"use client";

import { useState } from "react";
import { CoinBurst } from "@/components/money";
import { Watch3D } from "@/components/watch";

type Burst = { id: number; x: number; y: number };

/**
 * The landing page's signature visual: the 3D watch with coins in orbit, on a light,
 * softly tinted panel. Move the pointer to tilt the watch; click anywhere for coins.
 */
export function HeroVisual() {
  const [bursts, setBursts] = useState<Burst[]>([]);

  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-[500px] cursor-pointer overflow-hidden rounded-[28px] border border-line bg-[linear-gradient(135deg,#e3ecff_0%,#ffffff_55%,#eef1f8_100%)] lg:ml-auto"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setBursts((b) => [...b.slice(-3), { id: e.timeStamp, x: e.clientX - box.left, y: e.clientY - box.top }]);
        }}>
        <div className="absolute inset-[12%]"><Watch3D /></div>
        {bursts.map((b) => (
          <span key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
            <CoinBurst onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />
          </span>
        ))}
      </div>
      <p className="mx-auto mt-3 max-w-[500px] text-center text-xs text-faint lg:ml-auto">Move your pointer to tilt the clock. Click for coins.</p>
    </div>
  );
}
