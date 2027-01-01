import { normalizeCandidate, type Candidate } from "./model";
import type { InspectionPhoto } from "./inspection";
import { imageExtension, prepareInspectionImage } from "./image";
import { PHOTO_BUCKET, supabase } from "./supabase";

type SupabaseError = { message?: string; statusCode?: string } | null;

function assertNoError(error: SupabaseError): void {
  if (error) throw new Error(error.message || "การเชื่อมต่อ Supabase ไม่สำเร็จ");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cloudErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "เชื่อมต่อคลาวด์ไม่สำเร็จ กรุณาลองอีกครั้ง";
}

export async function fetchCandidates(): Promise<Candidate[]> {
  const { data, error } = await supabase
    .from("properties")
    .select("id, data, updated_at")
    .order("updated_at", { ascending: false });
  assertNoError(error);

  const candidates: Candidate[] = [];
  for (const row of data ?? []) {
    const raw = isRecord(row) && isRecord(row.data) ? row.data : {};
    const candidate = normalizeCandidate({ ...raw, id: row.id });
    if (candidate) candidates.push(candidate);
  }
  return candidates;
}

export async function saveCandidate(candidate: Candidate): Promise<Candidate> {
  const updatedAt = new Date().toISOString();
  const next: Candidate = { ...candidate, updatedAt };
  const { error } = await supabase
    .from("properties")
    .upsert({ id: next.id, data: next, updated_at: updatedAt }, { onConflict: "id" })
    .select("id")
    .single();
  assertNoError(error);
  return next;
}

async function listPhotoStoragePaths(propertyId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("inspection_photos")
    .select("storage_path, thumb_path")
    .eq("property_id", propertyId);
  assertNoError(error);
  return (data ?? []).flatMap((row) => [row.storage_path, row.thumb_path].filter(Boolean)) as string[];
}

export async function deleteCandidate(candidateId: string): Promise<void> {
  const paths = await listPhotoStoragePaths(candidateId);
  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    assertNoError(storageError);
  }
  const { error } = await supabase.from("properties").delete().eq("id", candidateId);
  assertNoError(error);
}

type PhotoRow = {
  id: string;
  property_id: string;
  item_key: string;
  storage_path: string;
  thumb_path: string | null;
  file_name: string;
  mime_type: string;
  width: number;
  height: number;
  size_bytes: number;
  caption: string;
  created_at: string;
};

async function signedUrlMap(paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, 60 * 60);
  assertNoError(error);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
  }
  return map;
}

function photoFromRow(row: PhotoRow, urls: Map<string, string>): InspectionPhoto {
  return {
    id: row.id,
    propertyId: row.property_id,
    itemKey: row.item_key,
    storagePath: row.storage_path,
    thumbPath: row.thumb_path ?? row.storage_path,
    fileName: row.file_name,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    sizeBytes: row.size_bytes,
    caption: row.caption,
    createdAt: row.created_at,
    url: urls.get(row.storage_path),
    thumbUrl: urls.get(row.thumb_path ?? row.storage_path),
  };
}

export async function listInspectionPhotos(propertyId: string): Promise<InspectionPhoto[]> {
  const { data, error } = await supabase
    .from("inspection_photos")
    .select("id, property_id, item_key, storage_path, thumb_path, file_name, mime_type, width, height, size_bytes, caption, created_at")
    .eq("property_id", propertyId)
    .order("created_at", { ascending: true });
  assertNoError(error);

  const rows = (data ?? []) as PhotoRow[];
  const paths = rows.flatMap((row) => [row.storage_path, row.thumb_path].filter(Boolean)) as string[];
  const urls = await signedUrlMap(paths);
  return rows.map((row) => photoFromRow(row, urls));
}

export async function uploadInspectionPhoto(
  userId: string,
  propertyId: string,
  itemKey: string,
  file: File,
): Promise<void> {
  const prepared = await prepareInspectionImage(file);
  const photoId = crypto.randomUUID();
  const extension = imageExtension(prepared.mimeType);
  const storagePath = `${userId}/${propertyId}/${photoId}.${extension}`;
  const thumbPath = `${userId}/${propertyId}/${photoId}.thumb.${extension}`;
  let uploadedPaths: string[] = [];

  try {
    const fullUpload = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(storagePath, prepared.fullBlob, { contentType: prepared.mimeType, upsert: false });
    assertNoError(fullUpload.error);
    uploadedPaths = [storagePath];

    const thumbUpload = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(thumbPath, prepared.thumbBlob, { contentType: prepared.mimeType, upsert: false });
    assertNoError(thumbUpload.error);
    uploadedPaths.push(thumbPath);

    const { error } = await supabase.from("inspection_photos").insert({
      id: photoId,
      property_id: propertyId,
      item_key: itemKey,
      storage_path: storagePath,
      thumb_path: thumbPath,
      file_name: file.name || `photo.${extension}`,
      mime_type: prepared.mimeType,
      width: prepared.width,
      height: prepared.height,
      size_bytes: prepared.fullBlob.size,
    });
    assertNoError(error);
  } catch (error) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
    }
    throw error;
  }
}

export async function deleteInspectionPhoto(photo: InspectionPhoto): Promise<void> {
  const paths = [photo.storagePath, photo.thumbPath].filter(Boolean);
  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    assertNoError(storageError);
  }
  const { error } = await supabase.from("inspection_photos").delete().eq("id", photo.id);
  assertNoError(error);
}
