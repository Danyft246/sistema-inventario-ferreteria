from alembic import context
from sqlalchemy import create_engine, pool

from app import models
from app.db import database_url


def migrate() -> None:
    if context.is_offline_mode():
        context.configure(url=database_url(), target_metadata=models.Base.metadata, literal_binds=True)
        with context.begin_transaction():
            context.run_migrations()
    else:
        engine = create_engine(database_url(), poolclass=pool.NullPool)
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=models.Base.metadata)
            with context.begin_transaction():
                context.run_migrations()


migrate()

