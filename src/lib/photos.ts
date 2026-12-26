import { createClient } from "./supabase/client";

const BUCKET = "part-photos";
const LARGE = 1000;
const SMALL = 320;

export const photoUrl = (photo: string, small = false) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${photo}${small ? ".small" : ""}.jpg`;

function shrink(image: ImageBitmap, side: number) {
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d")!;
  // A picture with no background would turn black as JPEG.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/jpeg", 0.8));
}

/** Makes the picture small on the device, so a phone photo of 5 MB becomes about 100 KB, and sends it. Returns its name. */
export async function sendPhoto(file: File): Promise<{ photo: string } | { problem: string }> {
  let large: Blob, small: Blob;
  try {
    const image = await createImageBitmap(file);
    [large, small] = await Promise.all([shrink(image, LARGE), shrink(image, SMALL)]);
  } catch {
    return { problem: "Não consegui abrir esta foto. Tente com uma foto JPG ou PNG." };
  }
  const photo = crypto.randomUUID();
  const bucket = createClient().storage.from(BUCKET);
  // The name never repeats, so the browser may keep the file for a year.
  const options = { contentType: "image/jpeg", cacheControl: "31536000" };
  const sent = await Promise.all([bucket.upload(`${photo}.jpg`, large, options), bucket.upload(`${photo}.small.jpg`, small, options)]);
  if (sent.some(({ error }) => error)) return { problem: "A foto não foi enviada. Confira a internet e tente de novo." };
  return { photo };
}

/** Clears the files of a photo no part uses anymore. If it fails, nothing changes for the person. */
export async function dropPhoto(photo: string) {
  await createClient().storage.from(BUCKET).remove([`${photo}.jpg`, `${photo}.small.jpg`]).catch(() => {});
}
