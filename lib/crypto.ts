import * as ed from '@noble/ed25519'

const MULTICODEC_ED25519_PREFIX = new Uint8Array([0xed, 0x01])
const MULTIBASE_BASE58BTC_PREFIX = 'z'

function toBase58(bytes: Uint8Array): string {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  let n = BigInt('0x' + Buffer.from(bytes).toString('hex'))
  let result = ''
  const base = BigInt(58)
  while (n > 0n) {
    result = ALPHABET[Number(n % base)] + result
    n /= base
  }
  for (const b of bytes) {
    if (b !== 0) break
    result = '1' + result
  }
  return result
}

function fromBase58(s: string): Uint8Array {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  let n = 0n
  for (const c of s) {
    n = n * 58n + BigInt(ALPHABET.indexOf(c))
  }
  const hex = n.toString(16).padStart(2, '0')
  const bytes = Buffer.from(hex.length % 2 ? '0' + hex : hex, 'hex')
  const leadingZeros = [...s].filter(c => c === '1').length
  return new Uint8Array([...new Uint8Array(leadingZeros), ...bytes])
}

export function publicKeyToDid(publicKeyBytes: Uint8Array): string {
  const prefixed = new Uint8Array([...MULTICODEC_ED25519_PREFIX, ...publicKeyBytes])
  return `did:key:${MULTIBASE_BASE58BTC_PREFIX}${toBase58(prefixed)}`
}

export function didToPublicKey(did: string): Uint8Array {
  if (!did.startsWith('did:key:z')) throw new Error('Invalid did:key')
  const encoded = did.slice('did:key:z'.length)
  const bytes = fromBase58(encoded)
  if (bytes[0] !== 0xed || bytes[1] !== 0x01) throw new Error('Not an Ed25519 did:key')
  return bytes.slice(2)
}

export async function generateKeyPair(): Promise<{
  privateKeyHex: string
  publicKeyHex: string
  did: string
}> {
  const privateKey = ed.utils.randomSecretKey()
  const publicKey = await ed.getPublicKeyAsync(privateKey)
  const did = publicKeyToDid(publicKey)
  return {
    privateKeyHex: Buffer.from(privateKey).toString('hex'),
    publicKeyHex: Buffer.from(publicKey).toString('hex'),
    did,
  }
}

export async function verifySignature(
  did: string,
  message: string,
  signatureHex: string
): Promise<boolean> {
  try {
    const publicKey = didToPublicKey(did)
    const signature = Buffer.from(signatureHex, 'hex')
    const msgBytes = new TextEncoder().encode(message)
    return await ed.verifyAsync(signature, msgBytes, publicKey)
  } catch {
    return false
  }
}
