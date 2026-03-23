import os, hmac, secrets, hashlib

def new_salt() -> str:
    return secrets.token_hex(16)

def hash_password(password: str, salt: str) -> str:
    dk = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(salt), 200_000)
    return dk.hex()

def verify_password(password: str, salt: str, password_hash: str) -> bool:
    try:
        return hmac.compare_digest(hash_password(password, salt), password_hash)
    except Exception:
        return False
