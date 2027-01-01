import { useLocalSearchParams } from "expo-router";
import { paletteForColor } from "@/features/appearance/palettes";
import { useApp } from "~/app-state";
import { useAccount, useMaster } from "~/data";
import { MasterPage } from "~/master-page";
import { PaletteScope } from "~/palette-scope";
import { strings } from "~/strings";
import { Loading, Notice, Offline } from "~/ui";

export default function MasterScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { locale } = useApp();
  const master = useMaster(slug);
  const mine = useAccount().data?.page?.slug;
  if (master.isPending) return <Loading />;
  if (master.data)
    return (
      <PaletteScope palette={paletteForColor(master.data.theme_color).id}>
        <MasterPage master={master.data} own={mine === master.data.slug} />
      </PaletteScope>
    );
  if (master.isError) return <Offline onRetry={() => void master.refetch()} />;
  return <Notice title={strings[locale].notFound} />;
}
