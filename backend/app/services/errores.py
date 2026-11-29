class ReglaNegocioError(Exception):
    """Regla del inventario incumplida, independiente de HTTP."""

    def __init__(self, mensaje: str, codigo: int = 400):
        super().__init__(mensaje)
        self.codigo = codigo
