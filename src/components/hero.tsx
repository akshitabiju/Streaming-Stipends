import { Watch3D } from "@/components/watch";

/** The landing page's signature visual: the 3D watch on a light, softly tinted panel. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[500px] rounded-[28px] border border-line bg-[linear-gradient(135deg,#eaf1ff_0%,#f8faff_52%,#fdecf0_100%)] lg:ml-auto">
      <div className="absolute inset-[12%]"><Watch3D /></div>
    </div>
  );
}
