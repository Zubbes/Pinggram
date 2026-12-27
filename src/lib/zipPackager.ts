import JSZip from 'jszip';
import type { PinggramSettings } from '../types/pinggram';
import { buildExtensionFiles } from './extensionFiles';
import { generateIconPngBlob } from './iconGenerator';

export async function downloadExtensionZip(settings: PinggramSettings): Promise<{
  filename: string;
  sizeBytes: number;
  fileCount: number;
}> {
  const zip = new JSZip();
  const files = buildExtensionFiles(settings);

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  let extraFiles = 0;
  if (settings.uploadedAudio) {
    zip.file(
      'custom-tone.json',
      JSON.stringify({
        name: settings.uploadedAudio.name,
        dataUrl: settings.uploadedAudio.dataUrl,
        sizeBytes: settings.uploadedAudio.sizeBytes,
        durationSec: settings.uploadedAudio.durationSec,
      })
    );
    extraFiles += 1;
  }

  const [icon16, icon48, icon128] = await Promise.all([
    generateIconPngBlob(16),
    generateIconPngBlob(48),
    generateIconPngBlob(128),
  ]);

  zip.file('icons/icon16.png', icon16);
  zip.file('icons/icon48.png', icon48);
  zip.file('icons/icon128.png', icon128);
  extraFiles += 3;

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const filename = 'pinggram-instagram-alerts-extension.zip';
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return {
    filename,
    sizeBytes: blob.size,
    fileCount: files.length + extraFiles,
  };
}
