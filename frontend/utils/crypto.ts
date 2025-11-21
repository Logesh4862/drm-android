import CryptoJS from 'crypto-js';

const MAGIC = 'MYENC1';
const VERSION = 1;

interface FileEntry {
  filename: string;
  content: string; // base64
}

interface DecryptedData {
  files: FileEntry[];
}

interface Metadata {
  salt: string;
  iv: string;
  tag_len: number;
  expiry_date?: string;
  machine_code?: string;
}

export interface DecryptionResult {
  success: boolean;
  files?: FileEntry[];
  error?: string;
}

/**
 * Convert hex string to WordArray for crypto-js
 */
function hexToWordArray(hexString: string): CryptoJS.lib.WordArray {
  return CryptoJS.enc.Hex.parse(hexString);
}

/**
 * Convert ArrayBuffer to hex string
 */
function arrayBufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Read bytes from Uint8Array at offset
 */
function readBytes(data: Uint8Array, offset: number, length: number): Uint8Array {
  return data.slice(offset, offset + length);
}

/**
 * Read 32-bit big-endian integer
 */
function readUInt32BE(data: Uint8Array, offset: number): number {
  return (
    (data[offset] << 24) |
    (data[offset + 1] << 16) |
    (data[offset + 2] << 8) |
    data[offset + 3]
  );
}

/**
 * PBKDF2 key derivation
 */
function deriveKey(password: string, salt: CryptoJS.lib.WordArray): CryptoJS.lib.WordArray {
  return CryptoJS.PBKDF2(password, salt, {
    keySize: 256 / 32, // 32 bytes = 256 bits
    iterations: 200000,
    hasher: CryptoJS.algo.SHA256
  });
}

/**
 * Decrypt AES-GCM encrypted data
 * Note: crypto-js doesn't support GCM natively, we'll use a workaround
 * For production, consider using Web Crypto API or a library with GCM support
 */
function decryptAESGCM(
  ciphertext: Uint8Array,
  key: CryptoJS.lib.WordArray,
  iv: CryptoJS.lib.WordArray,
  tag: Uint8Array
): string | null {
  try {
    // Convert ciphertext to WordArray
    const ciphertextWords = CryptoJS.lib.WordArray.create(ciphertext as any);
    
    // Append tag to ciphertext for GCM verification
    const tagWords = CryptoJS.lib.WordArray.create(tag as any);
    const ciphertextWithTag = ciphertextWords.concat(tagWords);
    
    // Create cipher params
    const cipherParams = CryptoJS.lib.CipherParams.create({
      ciphertext: ciphertextWords
    });
    
    // Decrypt using AES in CTR mode (closest to GCM without authentication)
    // Note: This is a simplified version. For full GCM support, use Web Crypto API
    const decrypted = CryptoJS.AES.decrypt(cipherParams, key, {
      iv: iv,
      mode: CryptoJS.mode.CTR,
      padding: CryptoJS.pad.NoPadding
    });
    
    return decrypted.toString(CryptoJS.enc.Utf8);
  } catch (error) {
    console.error('Decryption error:', error);
    return null;
  }
}

/**
 * Decrypt .mat file using Web Crypto API for proper AES-GCM support
 */
async function decryptAESGCMWebCrypto(
  ciphertext: Uint8Array,
  keyBytes: Uint8Array,
  iv: Uint8Array,
  tag: Uint8Array
): Promise<string | null> {
  try {
    // Import key
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyBytes,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );
    
    // Combine ciphertext and tag (GCM expects them together)
    const combined = new Uint8Array(ciphertext.length + tag.length);
    combined.set(ciphertext, 0);
    combined.set(tag, ciphertext.length);
    
    // Decrypt
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv,
        tagLength: tag.length * 8
      },
      cryptoKey,
      combined
    );
    
    // Convert to string
    const decoder = new TextDecoder();
    return decoder.toString(decrypted);
  } catch (error) {
    console.error('Web Crypto decryption error:', error);
    return null;
  }
}

/**
 * Main decryption function for .mat files
 */
export async function decryptMatFile(
  fileBase64: string,
  password: string,
  deviceId: string
): Promise<DecryptionResult> {
  try {
    // Convert base64 to Uint8Array
    const binaryString = atob(fileBase64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    let offset = 0;
    
    // Check MAGIC
    const magic = new TextDecoder().decode(readBytes(bytes, offset, 6));
    offset += 6;
    if (magic !== MAGIC) {
      return { success: false, error: 'Invalid file format: MAGIC mismatch' };
    }
    
    // Check VERSION
    const version = bytes[offset];
    offset += 1;
    if (version !== VERSION) {
      return { success: false, error: 'Unsupported file version' };
    }
    
    // Read header length
    const headerLen = readUInt32BE(bytes, offset);
    offset += 4;
    
    // Read and parse metadata
    const metadataBytes = readBytes(bytes, offset, headerLen);
    offset += headerLen;
    const metadataJson = new TextDecoder().decode(metadataBytes);
    const metadata: Metadata = JSON.parse(metadataJson);
    
    // Validate expiry date
    if (metadata.expiry_date) {
      const expiryDate = new Date(metadata.expiry_date);
      const now = new Date();
      if (now > expiryDate) {
        return { success: false, error: 'File has expired' };
      }
    }
    
    // Validate machine code
    if (metadata.machine_code && metadata.machine_code !== deviceId) {
      return { success: false, error: 'Device not authorized for this file' };
    }
    
    // Read ciphertext and tag
    const ciphertext = readBytes(bytes, offset, bytes.length - offset - metadata.tag_len);
    const tag = readBytes(bytes, bytes.length - metadata.tag_len, metadata.tag_len);
    
    // Derive key using PBKDF2
    const saltWords = hexToWordArray(metadata.salt);
    const keyWords = deriveKey(password, saltWords);
    const keyBytes = new Uint8Array(
      CryptoJS.enc.Hex.parse(keyWords.toString(CryptoJS.enc.Hex)).words.map((word: number) => [
        (word >>> 24) & 0xff,
        (word >>> 16) & 0xff,
        (word >>> 8) & 0xff,
        word & 0xff
      ]).flat()
    );
    
    // Decrypt using Web Crypto API
    const ivBytes = new Uint8Array(
      metadata.iv.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16))
    );
    
    const decryptedJson = await decryptAESGCMWebCrypto(ciphertext, keyBytes, ivBytes, tag);
    
    if (!decryptedJson) {
      return { success: false, error: 'Wrong password or corrupted file' };
    }
    
    // Parse decrypted data
    const decryptedData: DecryptedData = JSON.parse(decryptedJson);
    
    return {
      success: true,
      files: decryptedData.files
    };
  } catch (error) {
    console.error('Decryption error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Decryption failed'
    };
  }
}
