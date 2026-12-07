"""Add the standard inventory units."""
from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

INITIAL_UNITS = [("Pieza", False), ("Caja", False), ("Paquete", False), ("Metro", True), ("Kilo", True), ("Litro", True)]


def upgrade():
    units = sa.table("units", sa.column("name"), sa.column("name_key"), sa.column("decimal_allowed"))
    op.bulk_insert(units, [
        {"name": name, "name_key": name.casefold(), "decimal_allowed": decimal_allowed}
        for name, decimal_allowed in INITIAL_UNITS
    ])


def downgrade():
    op.execute("DELETE FROM units WHERE name_key IN ('pieza','caja','paquete','metro','kilo','litro')")

