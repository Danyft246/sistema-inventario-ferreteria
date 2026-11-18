import hashlib
import hmac
import secrets


ITERACIONES = 260_000


def generar_hash_contrasena(contrasena: str) -> str:
    sal = secrets.token_bytes(16)
    resultado = hashlib.pbkdf2_hmac(
        "sha256", contrasena.encode("utf-8"), sal, ITERACIONES
    )
    return f"pbkdf2_sha256${ITERACIONES}${sal.hex()}${resultado.hex()}"


def verificar_contrasena(contrasena: str, valor_guardado: str) -> bool:
    try:
        algoritmo, iteraciones, sal_hex, hash_hex = valor_guardado.split("$")
        if algoritmo != "pbkdf2_sha256":
            return False
        resultado = hashlib.pbkdf2_hmac(
            "sha256",
            contrasena.encode("utf-8"),
            bytes.fromhex(sal_hex),
            int(iteraciones),
        )
        return hmac.compare_digest(resultado.hex(), hash_hex)
    except (ValueError, TypeError):
        return False


def generar_token() -> str:
    return secrets.token_urlsafe(32)


def generar_hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
