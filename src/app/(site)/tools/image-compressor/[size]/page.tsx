import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ImageCompressorTool from "../ImageCompressorTool";
import { toolChrome } from "../../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { compressorSizes } from "@/data/toolGuides";
import { getToolGateConfig } from "@/lib/gate/server";

/**
 * /tools/image-compressor/100kb, /200kb and /1mb: the same compressor with
 * that target size preselected, plus size-specific help and FAQ. Each page
 * has its own title, H1 and self-canonical (src/data/seoKeywords.ts).
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return compressorSizes.map((s) => ({ size: s.slug }));
}

type Props = { params: Promise<{ size: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { size } = await params;
  return buildNextMetadata(`/tools/image-compressor/${size}`);
}

export default async function CompressToSizePage({ params }: Props) {
  const { size } = await params;
  const preset = compressorSizes.find((s) => s.slug === size);
  if (!preset) notFound();
  const route = `/tools/image-compressor/${preset.slug}`;
  const gate = await getToolGateConfig("image-compressor");
  return (
    <>
      <ToolJsonLd route={route} />
      <ImageCompressorTool {...toolChrome(route)} defaultTarget={preset.bytes} gate={gate} />
      <ToolGuide route={route} />
    </>
  );
}
