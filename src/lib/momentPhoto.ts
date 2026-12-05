import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { PARTY_MOMENT_MAX_BYTES } from '@/domain/rules';
import { PartyError } from '@/domain/services/partyService';

export interface PreparedMomentPhoto {
  body: Blob | ArrayBuffer;
  contentType: string;
}

async function compressWebImage(uri: string): Promise<Blob> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    const response = await fetch(uri);
    return response.blob();
  }

  return new Promise<Blob>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxEdge = 960;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height, 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new PartyError('moment_upload_failed', 'Canvas context unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new PartyError('moment_upload_failed', 'Image encoding failed.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        0.72,
      );
    };
    img.onerror = () => {
      reject(new PartyError('moment_upload_failed', 'Could not decode image.'));
    };
    img.src = uri;
  });
}

/**
 * Captures a moment photo via camera on mobile (falls back to library if chosen)
 * or opens the file picker on web. Compresses the image before upload.
 * Returns null if the user cancels.
 */
export async function pickMomentPhoto(mode: 'camera' | 'library'): Promise<PreparedMomentPhoto | null> {
  const useCamera = mode === 'camera' && Platform.OS !== 'web';

  if (useCamera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new PartyError('moment_upload_failed', 'Camera permission denied.');
    }
  } else if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new PartyError('moment_upload_failed', 'Photo library permission denied.');
    }
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.45,
  };

  const result = useCamera
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets[0]?.uri) {
    return null;
  }

  const asset = result.assets[0];

  if (Platform.OS === 'web') {
    const blob = await compressWebImage(asset.uri);
    if (blob.size > PARTY_MOMENT_MAX_BYTES) {
      throw new PartyError('moment_upload_failed', 'Compressed image exceeds 2 MB limit.');
    }
    return { body: blob, contentType: 'image/jpeg' };
  }

  const response = await fetch(asset.uri);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > PARTY_MOMENT_MAX_BYTES) {
    throw new PartyError('moment_upload_failed', 'Image exceeds 2 MB limit.');
  }
  return {
    body: buffer,
    contentType: asset.mimeType ?? 'image/jpeg',
  };
}
