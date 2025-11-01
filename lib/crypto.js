// lib/crypto.js
// Hybrid RSA + AES encryption helpers

export async function encryptMessage(publicKeyBase64, message) {
  // Decode public key
  const binaryDer = Uint8Array.from(atob(publicKeyBase64), (c) =>
    c.charCodeAt(0)
  );
  const publicKey = await window.crypto.subtle.importKey(
    "spki",
    binaryDer.buffer,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"]
  );

  // Generate random AES key
  const aesKey = await window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );

  // Encrypt message using AES key
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encodedMsg = new TextEncoder().encode(message);
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    encodedMsg
  );

  // Export AES key & encrypt it with RSA public key
  const rawAesKey = await window.crypto.subtle.exportKey("raw", aesKey);
  const encryptedAesKey = await window.crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    rawAesKey
  );

  return {
    iv: btoa(String.fromCharCode(...iv)),
    encryptedAesKey: btoa(
      String.fromCharCode(...new Uint8Array(encryptedAesKey))
    ),
    ciphertext: btoa(String.fromCharCode(...new Uint8Array(cipherBuffer))),
  };
}

export async function decryptMessage(privateKeyBase64, encrypted) {
  const { iv, encryptedAesKey, ciphertext } = encrypted;

  // Import private RSA key
  const binaryDer = Uint8Array.from(atob(privateKeyBase64), (c) =>
    c.charCodeAt(0)
  );
  const privateKey = await window.crypto.subtle.importKey(
    "pkcs8",
    binaryDer.buffer,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["decrypt"]
  );

  // Decrypt AES key
  const aesKeyBuffer = await window.crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    privateKey,
    Uint8Array.from(atob(encryptedAesKey), (c) => c.charCodeAt(0))
  );

  const aesKey = await window.crypto.subtle.importKey(
    "raw",
    aesKeyBuffer,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  // Decrypt ciphertext
  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: Uint8Array.from(atob(iv), (c) => c.charCodeAt(0)) },
    aesKey,
    Uint8Array.from(atob(ciphertext), (c) => c.charCodeAt(0))
  );

  return new TextDecoder().decode(decryptedBuffer);
}
