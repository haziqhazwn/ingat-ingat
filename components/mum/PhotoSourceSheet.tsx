"use client";

import { Drawer } from "@base-ui/react/drawer";
import { Camera, ImagePlus } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

export type PhotoSource = "camera" | "gallery";

export default function PhotoSourceSheet({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (source: PhotoSource) => void;
}) {
  const { t } = useLanguage();

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Backdrop className="photo-backdrop" />
        <Drawer.Viewport className="photo-viewport">
          <Drawer.Popup className="photo-popup">
            <span className="photo-handle" aria-hidden="true" />
            <Drawer.Content className="space-y-3 px-4 pt-2">
              <Drawer.Title className="sr-only">{t("take_photo")}</Drawer.Title>
              <button
                type="button"
                className={`press flex min-h-16 w-full items-center gap-4 rounded-2xl bg-krim px-5 text-start ring-1 ring-teks/10 transition-colors duration-150 hover:bg-biru-lembut/50 ${FOCUS_RING}`}
                onClick={() => onPick("camera")}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-hijau-lembut text-hijau-tua">
                  <Camera className="h-7 w-7" aria-hidden="true" />
                </span>
                <span className="text-xl font-semibold text-teks">
                  {t("photo_camera")}
                </span>
              </button>
              <button
                type="button"
                className={`press flex min-h-16 w-full items-center gap-4 rounded-2xl bg-krim px-5 text-start ring-1 ring-teks/10 transition-colors duration-150 hover:bg-biru-lembut/50 ${FOCUS_RING}`}
                onClick={() => onPick("gallery")}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-biru-lembut text-biru-tua">
                  <ImagePlus className="h-7 w-7" aria-hidden="true" />
                </span>
                <span className="text-xl font-semibold text-teks">
                  {t("photo_gallery")}
                </span>
              </button>
              <Drawer.Close
                className={`flex min-h-14 w-full items-center justify-center rounded-2xl px-6 text-xl font-semibold text-teks/80 transition-colors duration-150 hover:bg-krim ${FOCUS_RING}`}
              >
                {t("cancel")}
              </Drawer.Close>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
