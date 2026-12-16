import { DriveFileItem } from '../types';

export type DriveErrorCode =
  | 'invalid_link'
  | 'missing_api_key'
  | 'private_folder'
  | 'not_a_folder'
  | 'api_error'
  | 'network_error';

export class DriveApiError extends Error {
  code: DriveErrorCode;

  constructor(code: DriveErrorCode, message: string) {
    super(message);
    this.name = 'DriveApiError';
    this.code = code;
  }
}

export interface DriveFolderScanResult {
  folderId: string;
  folderName: string;
  files: DriveFileItem[];
}

export function extractDriveFolderId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;

  // Match /folders/ID or /folder/d/ID
  const folderPathMatch = input.match(/\/folders?\/(?:d\/)?([a-zA-Z0-9_-]{10,128})/);
  if (folderPathMatch?.[1]) {
    return folderPathMatch[1];
  }

  // Match ?id=ID or &id=ID
  const queryIdMatch = input.match(/[?&]id=([a-zA-Z0-9_-]{10,128})/);
  if (queryIdMatch?.[1]) {
    return queryIdMatch[1];
  }

  return null;
}

export function getDriveThumbnailUrl(fileId: string, width = 800): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`;
}

export async function fetchDriveFolderImages(
  folderId: string,
  onPageProgress?: (loadedCount: number) => void
): Promise<DriveFolderScanResult> {
  const apiKey = (import.meta.env.VITE_GOOGLE_API_KEY || '').trim();

  if (!apiKey || apiKey === 'MY_GOOGLE_API_KEY') {
    throw new DriveApiError(
      'missing_api_key',
      'Google Drive API key (VITE_GOOGLE_API_KEY) is not configured. Add VITE_GOOGLE_API_KEY in your environment secrets to scan folders.'
    );
  }

  let folderName = 'Wedding Gallery Folder';

  // 1. Verify folder visibility & type before listing children
  try {
    const metaUrl = new URL(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}`
    );
    metaUrl.searchParams.set('fields', 'id,name,mimeType');
    metaUrl.searchParams.set('supportsAllDrives', 'true');
    metaUrl.searchParams.set('key', apiKey);

    const metaRes = await fetch(metaUrl.toString());
    if (!metaRes.ok) {
      const errBody = await metaRes.json().catch(() => null);
      const reason = errBody?.error?.errors?.[0]?.reason || '';
      const message = errBody?.error?.message || '';

      if (
        reason === 'keyInvalid' ||
        reason === 'accessNotConfigured' ||
        message.toLowerCase().includes('api key')
      ) {
        throw new DriveApiError(
          'api_error',
          'The configured VITE_GOOGLE_API_KEY is invalid or lacks Google Drive API access.'
        );
      }

      if (metaRes.status === 403 || metaRes.status === 404) {
        throw new DriveApiError(
          'private_folder',
          'This folder is private. Change sharing to Anyone with the link: Viewer'
        );
      }

      throw new DriveApiError(
        'api_error',
        message || `Google Drive returned status ${metaRes.status}.`
      );
    }

    const metaData = (await metaRes.json()) as {
      id?: string;
      name?: string;
      mimeType?: string;
    };

    if (
      metaData.mimeType &&
      metaData.mimeType !== 'application/vnd.google-apps.folder'
    ) {
      throw new DriveApiError(
        'not_a_folder',
        'That link points to a single file instead of a Google Drive folder. Please paste the folder URL.'
      );
    }

    if (metaData.name) {
      folderName = metaData.name;
    }
  } catch (error) {
    if (error instanceof DriveApiError) throw error;
    throw new DriveApiError(
      'network_error',
      'Could not connect to Google Drive. Check your network connection and retry.'
    );
  }

  // 2. Paginate files.list with pageSize=1000 and nextPageToken support
  const collected: DriveFileItem[] = [];
  let pageToken: string | undefined;

  try {
    do {
      const listUrl = new URL('https://www.googleapis.com/drive/v3/files');
      listUrl.searchParams.set(
        'q',
        `'${folderId}' in parents and mimeType contains 'image/'`
      );
      listUrl.searchParams.set('fields', 'nextPageToken,files(id,name,mimeType)');
      listUrl.searchParams.set('pageSize', '1000');
      listUrl.searchParams.set('supportsAllDrives', 'true');
      listUrl.searchParams.set('includeItemsFromAllDrives', 'true');
      listUrl.searchParams.set('key', apiKey);
      if (pageToken) {
        listUrl.searchParams.set('pageToken', pageToken);
      }

      const listRes = await fetch(listUrl.toString());
      if (!listRes.ok) {
        const errBody = await listRes.json().catch(() => null);
        const msg = errBody?.error?.message;
        if (listRes.status === 403 || listRes.status === 404) {
          throw new DriveApiError(
            'private_folder',
            'This folder is private. Change sharing to Anyone with the link: Viewer'
          );
        }
        throw new DriveApiError(
          'api_error',
          msg || 'Unable to list image files from this Google Drive folder.'
        );
      }

      const data = (await listRes.json()) as {
        nextPageToken?: string;
        files?: DriveFileItem[];
      };

      const batchFiles = Array.isArray(data.files) ? data.files : [];
      for (const file of batchFiles) {
        if (file.id && file.name) {
          collected.push({
            id: file.id,
            name: file.name,
            mimeType: file.mimeType || 'image/jpeg',
          });
        }
      }

      onPageProgress?.(collected.length);
      pageToken = data.nextPageToken;
    } while (pageToken);
  } catch (error) {
    if (error instanceof DriveApiError) throw error;
    throw new DriveApiError(
      'network_error',
      'Connection interrupted while listing Google Drive photos. Please retry.'
    );
  }

  return {
    folderId,
    folderName,
    files: collected,
  };
}
