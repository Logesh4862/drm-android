# Secure DRM Player - Quick Usage Guide

## ✅ Issues Fixed

### 1. Device ID Issue - RESOLVED
**Problem**: Device ID was showing as "unknown"
**Solution**: 
- Implemented localStorage-based ID generation for web platform
- Added fallback ID generation for all platforms
- Now generates unique persistent IDs like: `web-1763709958882-co5p5k3h0`

### 2. Import Functionality - RESOLVED
**Problem**: Import button not working on web
**Solution**:
- Added platform-specific import logic
- Web: Uses HTML5 file input with FileReader API
- Native: Uses expo-document-picker
- Both save files to secure internal storage

## 🚀 How to Use the App

### Step 1: Launch the App
- Open: https://encrypted-viewer.preview.emergentagent.com
- Your unique Device ID will be displayed at the top
- Note this ID if you want to create device-specific encrypted files

### Step 2: Import a .mat File

#### For Testing (Recommended):
1. Download the test file: `/app/test_sample.mat`
2. Click "Import .mat File" button
3. Select `test_sample.mat` from your downloads
4. File will be imported to secure storage

#### Creating Your Own .mat Files:
```python
# Use the provided Python script
cd /app
python create_test_mat.py

# Or modify it to create custom files with:
# - Your own password
# - Your device ID for device locking
# - Your own files (images, videos, documents)
```

### Step 3: Decrypt and View
1. Tap the **Play** icon on the imported file
2. Enter password: `12345` (for test file)
3. App validates:
   - ✓ File format (magic bytes + version)
   - ✓ Expiry date
   - ✓ Machine code (if specified)
4. Decryption happens locally using AES-256-GCM
5. Files are displayed in the viewer

### Step 4: View Content
- **Single file**: Opens directly in viewer
- **Multiple files**: Shows list, tap to view individual files
- Supported formats:
  - 📷 Images: PNG, JPG, GIF, WEBP, BMP
  - 🎥 Videos: MP4, MOV, AVI, MKV, WEBM
  - 🎵 Audio: MP3, WAV, OGG, AAC, M4A
  - 📄 Text: TXT, MD, JSON, XML
  - 📋 Documents: PDF, DOC, DOCX, etc.

### Step 5: Cleanup
- Press **Back** button → Temporary decrypted files are automatically deleted
- Security: Files only exist in memory during viewing

### Step 6: Delete Files
- Tap **Trash** icon on any file to permanently delete
- Confirmation dialog prevents accidental deletion
- Only 1 file allowed at a time, so delete before importing new ones

## 🔒 Security Features

1. **Screenshot Prevention**: Enabled (works on mobile, limited on web)
2. **Screen Recording Prevention**: Enabled (works on mobile, limited on web)
3. **Secure Storage**: Files stored in app's internal directory
4. **Device Authorization**: Optional machine code validation
5. **Expiry Dates**: Files can have expiration dates
6. **Password Protection**: Strong AES-256-GCM encryption
7. **Auto Cleanup**: Temp files removed on navigation back

## 🧪 Testing the App

### Test File Details:
- **Location**: `/app/test_sample.mat`
- **Password**: `12345`
- **Machine Code**: `` (empty - works on any device)
- **Expiry**: Valid for 365 days
- **Contents**: 2 sample text files

### Test Steps:
```
1. Open app → See device ID
2. Import test_sample.mat
3. Tap play icon
4. Enter password: 12345
5. View decrypted files
6. Navigate back → Files cleaned up
7. Delete file from main screen
```

## 📱 Platform Support

### Web Browser (Current)
- ✅ Device ID generation (localStorage)
- ✅ File import (HTML5 file input)
- ✅ Decryption (Web Crypto API)
- ✅ Media viewing
- ⚠️ Limited screenshot prevention

### Mobile (React Native)
- ✅ Native device IDs (Android ID / iOS vendor ID)
- ✅ Document picker integration
- ✅ Full screenshot/recording prevention
- ✅ Enhanced security features

### To Test on Mobile:
1. Install Expo Go app
2. Scan QR code from terminal
3. Full native features available

## 🛠️ Creating Custom .mat Files

### Basic Example:
```python
from app.create_test_mat import create_mat_file

# Create file with your content
files = {
    "photo.jpg": open("my_photo.jpg", "rb").read(),
    "document.pdf": open("my_doc.pdf", "rb").read()
}

create_mat_file(
    output_path="my_secure_file.mat",
    password="MySecurePass123",
    machine_code="web-1763709958882-co5p5k3h0",  # Your device ID
    files_dict=files
)
```

### Device-Specific Files:
1. Note your Device ID from the app
2. Use it as `machine_code` when creating .mat file
3. File will only decrypt on that specific device

### Universal Files (Any Device):
- Set `machine_code = ""` (empty string)
- File will work on any device with correct password

## 📊 File Format Specification

```
.mat File Structure:
├── Magic Bytes (6 bytes): "MYENC1"
├── Version (1 byte): 0x01
├── Header Length (4 bytes): Big-endian uint32
├── Metadata (JSON):
│   ├── salt (hex string)
│   ├── iv (hex string)
│   ├── tag_len (integer)
│   ├── expiry_date (ISO format, optional)
│   └── machine_code (string, optional)
├── Ciphertext (variable length)
└── Authentication Tag (tag_len bytes)

Decrypted Payload (JSON):
{
  "files": [
    {
      "filename": "example.txt",
      "content": "base64_encoded_content"
    }
  ]
}
```

## ⚡ Performance Tips

1. **File Sizes**: Keep .mat files under 50MB for optimal web performance
2. **Multiple Files**: Use single-file .mat for faster viewing
3. **Image Formats**: PNG/JPG work best for preview
4. **Video Formats**: MP4 with H.264 recommended

## 🐛 Troubleshooting

### "Device not authorized"
- Check machine_code in .mat file matches your Device ID
- Or recreate file with empty machine_code

### "File has expired"
- File's expiry_date has passed
- Recreate file with new expiry date

### "Wrong password or corrupted file"
- Verify password is correct
- Check file wasn't corrupted during transfer
- Ensure file format is correct (.mat extension)

### Import button grayed out
- You already have 1 file (limit reached)
- Delete existing file before importing new one

## 🔐 Security Best Practices

1. **Strong Passwords**: Use complex passwords (12+ characters)
2. **Device Locking**: Set machine_code for sensitive files
3. **Expiry Dates**: Set reasonable expiry dates
4. **Secure Distribution**: Transfer .mat files via secure channels
5. **Password Management**: Never store passwords in plain text

## 📞 Support

For issues or questions:
1. Check logs in browser console (F12)
2. Verify file format matches specification
3. Test with provided test_sample.mat first
4. Review README_DRM_PLAYER.md for detailed docs

---

**App Status**: ✅ Fully Functional
**Version**: 1.0.0
**Last Updated**: November 21, 2025
