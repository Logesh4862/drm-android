import json
import struct
import base64
import os
from Crypto.Cipher import AES
from Crypto.Protocol.KDF import PBKDF2
from Crypto.Random import get_random_bytes
from datetime import datetime, timedelta

MAGIC = b"MYENC1"
VERSION = b"\x01"

def create_test_mat_file(output_path: str, password: str, machine_code: str):
    """
    Creates a test .mat encrypted file with sample content.
    """
    
    # Sample files to encrypt
    files = [
        {
            "filename": "sample_image.txt",
            "content": base64.b64encode(b"This is a sample text file content for testing!").decode('utf-8')
        },
        {
            "filename": "readme.txt",
            "content": base64.b64encode(b"Welcome to the secure DRM player!\nThis file has been decrypted successfully.").decode('utf-8')
        }
    ]
    
    # Create JSON payload
    payload = {
        "files": files
    }
    payload_json = json.dumps(payload).encode('utf-8')
    
    # Generate salt and IV
    salt = get_random_bytes(16)
    iv = get_random_bytes(12)  # GCM standard IV size
    
    # Derive key using PBKDF2
    key = PBKDF2(password, salt, dkLen=32, count=200_000)
    
    # Encrypt using AES-GCM
    cipher = AES.new(key, AES.MODE_GCM, nonce=iv)
    ciphertext, tag = cipher.encrypt_and_digest(payload_json)
    
    # Create metadata
    expiry_date = (datetime.now() + timedelta(days=365)).isoformat()
    metadata = {
        "salt": salt.hex(),
        "iv": iv.hex(),
        "tag_len": len(tag),
        "expiry_date": expiry_date,
        "machine_code": machine_code
    }
    metadata_json = json.dumps(metadata).encode('utf-8')
    
    # Write to file
    with open(output_path, "wb") as f:
        # Write MAGIC
        f.write(MAGIC)
        
        # Write VERSION
        f.write(VERSION)
        
        # Write header length (4 bytes, big-endian)
        f.write(struct.pack(">I", len(metadata_json)))
        
        # Write metadata
        f.write(metadata_json)
        
        # Write ciphertext + tag
        f.write(ciphertext)
        f.write(tag)
    
    print(f"✓ Created test .mat file: {output_path}")
    print(f"  Password: {password}")
    print(f"  Machine Code: {machine_code}")
    print(f"  Expiry Date: {expiry_date}")
    print(f"  Files inside: {len(files)}")

if __name__ == "__main__":
    # Create test file
    output_file = "/app/test_sample.mat"
    test_password = "12345"
    # Use empty machine code for testing (will skip validation)
    # Or you can set specific device ID after you see it in the app
    test_machine_code = ""  # Empty string will skip machine code validation
    
    create_test_mat_file(output_file, test_password, test_machine_code)
