# Secure DRM Player - React Native Expo App

## Overview
A secure Digital Rights Management (DRM) player built with React Native and Expo that allows users to import, decrypt, and view encrypted `.mat` files on their mobile devices.

## Features

### ✅ Core Functionality
- **Device Identification**: Displays unique device UUID/ID at the top
- **File Management**: Import, view, and delete `.mat` encrypted files
- **One File Limit**: Only one `.mat` file can be stored at a time
- **Secure Storage**: Files stored in app's internal directory (not accessible outside app)
- **Decryption**: AES-GCM encryption with PBKDF2 key derivation (200k iterations)
- **Expiry Validation**: Checks file expiry date before decryption
- **Machine Code Validation**: Verifies device authorization
- **Multi-format Support**: View images, videos, audio, text, PDFs, and documents

### 🔒 Security Features
- Screenshot prevention (on supported platforms)
- Screen recording prevention
- Secure file storage
- Password-protected decryption
- Device-specific validation
- Automatic temp file cleanup

## Tech Stack

### Frontend
- **React Native** with **Expo** framework
- **TypeScript** for type safety
- **expo-router** for navigation
- **expo-file-system** for secure file management
- **expo-application** for device identification
- **expo-screen-capture** for screenshot prevention
- **crypto-js** for PBKDF2 key derivation
- **Web Crypto API** for AES-GCM decryption

### Encryption Format
The `.mat` file format uses:
- **Magic Bytes**: `MYENC1`
- **Version**: `0x01`
- **Encryption**: AES-256-GCM
- **Key Derivation**: PBKDF2 with SHA-256 (200,000 iterations)
- **Metadata**: JSON containing salt, IV, tag length, expiry date, and machine code

## File Structure

```
/app/frontend/
├── app/
│   ├── index.tsx          # Main screen - file listing
│   ├── decrypt.tsx        # Password input & decryption
│   └── viewer.tsx         # Media viewer for decrypted content
├── utils/
│   └── crypto.ts          # Decryption utilities
└── package.json
```

## Screens

### 1. Main Screen (`index.tsx`)
- Displays device UUID
- Lists imported `.mat` files
- Import button (disabled when 1 file exists)
- Delete option for each file
- Play button to decrypt and view

### 2. Decrypt Screen (`decrypt.tsx`)
- Shows file information
- Password input with show/hide toggle
- Validates expiry date and machine code
- Decrypts file and navigates to viewer

### 3. Viewer Screen (`viewer.tsx`)
- Single file: Direct preview
- Multiple files: List view with file type icons
- Supports:
  - **Images**: PNG, JPG, JPEG, GIF, WEBP, BMP
  - **Videos**: MP4, MOV, AVI, MKV, WEBM
  - **Audio**: MP3, WAV, OGG, AAC, M4A
  - **Text**: TXT, MD, JSON, XML
  - **Documents**: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX
- Automatic cleanup on navigation back

## Installation

```bash
cd /app/frontend
yarn install
```

## Running the App

```bash
# Start development server
yarn start

# For specific platforms
yarn android  # Android
yarn ios      # iOS
yarn web      # Web browser
```

## Creating Test .mat Files

A Python script is provided to create test encrypted files:

```bash
cd /app
python create_test_mat.py
```

This creates `test_sample.mat` with:
- Password: `12345`
- Machine Code: `test-device-12345`
- Contains 2 sample text files

### Custom .mat File Creation

```python
import json
import struct
import base64
from Crypto.Cipher import AES
from Crypto.Protocol.KDF import PBKDF2
from Crypto.Random import get_random_bytes
from datetime import datetime, timedelta

MAGIC = b"MYENC1"
VERSION = b"\x01"

def create_mat_file(output_path, password, machine_code, files_dict):
    # files_dict format: {"filename.txt": b"file content"}
    
    files = []
    for filename, content in files_dict.items():
        files.append({
            "filename": filename,
            "content": base64.b64encode(content).decode('utf-8')
        })
    
    payload = {"files": files}
    payload_json = json.dumps(payload).encode('utf-8')
    
    salt = get_random_bytes(16)
    iv = get_random_bytes(12)
    key = PBKDF2(password, salt, dkLen=32, count=200_000)
    
    cipher = AES.new(key, AES.MODE_GCM, nonce=iv)
    ciphertext, tag = cipher.encrypt_and_digest(payload_json)
    
    expiry_date = (datetime.now() + timedelta(days=365)).isoformat()
    metadata = {
        "salt": salt.hex(),
        "iv": iv.hex(),
        "tag_len": len(tag),
        "expiry_date": expiry_date,
        "machine_code": machine_code
    }
    
    with open(output_path, "wb") as f:
        f.write(MAGIC)
        f.write(VERSION)
        f.write(struct.pack(">I", len(json.dumps(metadata))))
        f.write(json.dumps(metadata).encode('utf-8'))
        f.write(ciphertext)
        f.write(tag)
```

## Device ID

The app generates device-specific IDs based on platform:

- **Android**: Uses `Application.getAndroidId()`
- **iOS**: Uses `Application.getIosIdForVendorAsync()`
- **Web/Other**: Generates and persists UUID in file system

## Security Considerations

### Implemented
✅ Screenshot prevention
✅ Encrypted file storage
✅ Password-based decryption
✅ Device authorization
✅ Expiry validation
✅ Secure temp file cleanup
✅ One file limit enforcement

### Platform Limitations
- Screenshot prevention may not work on all platforms (web/desktop)
- File system security depends on device OS security
- Root/jailbroken devices may bypass protections

## Usage Flow

1. **Launch App** → Device ID displayed
2. **Import File** → Select `.mat` file from device
3. **Tap Play** → Navigate to decrypt screen
4. **Enter Password** → Decrypt and validate
5. **View Content** → Single file or file list
6. **Navigate Back** → Temp files automatically cleaned up
7. **Delete File** → Remove from secure storage

## Testing

### Test File
A test `.mat` file is available at `/app/test_sample.mat`
- Password: `12345`
- Machine Code: `test-device-12345` (or match your device ID)
- Contains: 2 sample text files

### Steps to Test
1. Copy `test_sample.mat` to your device
2. Open the app
3. Tap "Import .mat File"
4. Select the test file
5. Tap play icon
6. Enter password: `12345`
7. View decrypted content

**Note**: If machine code doesn't match, you'll need to regenerate the file with your device's UUID or use "test-device-12345" (you can temporarily modify validation for testing).

## Known Issues

1. **expo-av deprecation**: Using deprecated expo-av. Will migrate to expo-audio and expo-video in future updates.
2. **Shadow props**: Using deprecated shadow props. Will migrate to boxShadow in future updates.
3. **Web platform**: Limited functionality on web (file system access, screenshot prevention)
4. **PDF viewing**: PDF viewing not fully implemented (requires additional library setup)

## Future Enhancements

- [ ] Audio player controls
- [ ] PDF viewer integration
- [ ] Document viewer for Office files
- [ ] Offline mode indicator
- [ ] File size limits
- [ ] Multiple file support
- [ ] Cloud sync integration
- [ ] Biometric authentication
- [ ] Watermarking for screenshots (where allowed)

## Dependencies

```json
{
  "expo": "^54.0.25",
  "react-native": "0.79.5",
  "expo-router": "~5.1.4",
  "expo-file-system": "19.0.19",
  "expo-document-picker": "14.0.7",
  "expo-application": "7.0.7",
  "expo-screen-capture": "8.0.8",
  "expo-av": "16.0.7",
  "expo-crypto": "15.0.7",
  "crypto-js": "4.2.0",
  "react-native-get-random-values": "2.0.0",
  "react-native-pdf": "7.0.3",
  "react-native-blob-util": "0.23.2"
}
```

## License

This is a demonstration project for secure media playback with DRM capabilities.

## Support

For issues or questions, please refer to the documentation or contact support.
