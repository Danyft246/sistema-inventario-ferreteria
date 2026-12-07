"""initial inventory"""
from alembic import op
import sqlalchemy as sa


revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('accounts',
    sa.Column('username', sa.String(length=60), nullable=False),
    sa.Column('password_hash', sa.String(length=255), nullable=False),
    sa.Column('first_name', sa.String(length=100), nullable=False),
    sa.Column('last_name', sa.String(length=100), nullable=False),
    sa.Column('role', sa.String(length=12), nullable=False),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("role in ('admin', 'employee')", name='valid_role'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('username')
    )
    op.create_index(op.f('ix_accounts_active'), 'accounts', ['active'], unique=False)
    op.create_index('one_administrator', 'accounts', ['role'], unique=True, postgresql_where=sa.text("role = 'admin'"))
    op.create_table('categories',
    sa.Column('name', sa.String(length=140), nullable=False),
    sa.Column('name_key', sa.String(length=180), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('name_key')
    )
    op.create_index(op.f('ix_categories_active'), 'categories', ['active'], unique=False)
    op.create_table('suppliers',
    sa.Column('name', sa.String(length=180), nullable=False),
    sa.Column('ruc', sa.String(length=11), nullable=False),
    sa.Column('address', sa.String(length=255), nullable=True),
    sa.Column('contact', sa.String(length=140), nullable=True),
    sa.Column('phone', sa.String(length=45), nullable=True),
    sa.Column('email', sa.String(length=160), nullable=True),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('ruc')
    )
    op.create_index(op.f('ix_suppliers_active'), 'suppliers', ['active'], unique=False)
    op.create_table('units',
    sa.Column('name', sa.String(length=70), nullable=False),
    sa.Column('name_key', sa.String(length=90), nullable=False),
    sa.Column('decimal_allowed', sa.Boolean(), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('name_key')
    )
    op.create_table('audit',
    sa.Column('actor_id', sa.Integer(), nullable=False),
    sa.Column('area', sa.String(length=40), nullable=False),
    sa.Column('action', sa.String(length=40), nullable=False),
    sa.Column('record_id', sa.Integer(), nullable=False),
    sa.Column('record_label', sa.String(length=180), nullable=False),
    sa.Column('changes', sa.JSON(), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['actor_id'], ['accounts.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_audit_action'), 'audit', ['action'], unique=False)
    op.create_index(op.f('ix_audit_actor_id'), 'audit', ['actor_id'], unique=False)
    op.create_index(op.f('ix_audit_area'), 'audit', ['area'], unique=False)
    op.create_table('products',
    sa.Column('name', sa.String(length=180), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('category_id', sa.Integer(), nullable=False),
    sa.Column('unit_id', sa.Integer(), nullable=False),
    sa.Column('stock', sa.Numeric(precision=15, scale=3), server_default='0', nullable=False),
    sa.Column('stock_minimum', sa.Numeric(precision=15, scale=3), nullable=False),
    sa.Column('price', sa.Numeric(precision=12, scale=2), nullable=True),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('price is null or price >= 0', name='nonnegative_price'),
    sa.CheckConstraint('stock >= 0 and stock_minimum >= 0', name='nonnegative_stock'),
    sa.ForeignKeyConstraint(['category_id'], ['categories.id'], ),
    sa.ForeignKeyConstraint(['unit_id'], ['units.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_products_active'), 'products', ['active'], unique=False)
    op.create_index(op.f('ix_products_category_id'), 'products', ['category_id'], unique=False)
    op.create_table('sessions',
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('account_id', sa.Integer(), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('revoked', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['account_id'], ['accounts.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('token_hash')
    )
    op.create_index(op.f('ix_sessions_account_id'), 'sessions', ['account_id'], unique=False)
    op.create_table('movements',
    sa.Column('product_id', sa.Integer(), nullable=False),
    sa.Column('actor_id', sa.Integer(), nullable=False),
    sa.Column('supplier_id', sa.Integer(), nullable=True),
    sa.Column('product_name', sa.String(length=180), nullable=False),
    sa.Column('unit_name', sa.String(length=70), nullable=False),
    sa.Column('kind', sa.String(length=12), nullable=False),
    sa.Column('direction', sa.String(length=10), nullable=False),
    sa.Column('quantity', sa.Numeric(precision=15, scale=3), nullable=False),
    sa.Column('stock_before', sa.Numeric(precision=15, scale=3), nullable=False),
    sa.Column('stock_after', sa.Numeric(precision=15, scale=3), nullable=False),
    sa.Column('reason', sa.String(length=90), nullable=True),
    sa.Column('note', sa.String(length=160), nullable=True),
    sa.Column('opening', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("(kind = 'entrada' and direction = 'sumar' and ((opening and supplier_id is null) or (not opening and supplier_id is not null))) or (kind = 'salida' and direction = 'restar' and not opening and supplier_id is null) or (kind = 'ajuste' and not opening and supplier_id is null and reason is not null)", name='movement_requirements'),
    sa.CheckConstraint("direction in ('sumar', 'restar')", name='valid_direction'),
    sa.CheckConstraint("kind in ('entrada', 'salida', 'ajuste')", name='valid_movement_kind'),
    sa.CheckConstraint("stock_after = stock_before + case when direction = 'sumar' then quantity else -quantity end", name='movement_balance_matches'),
    sa.CheckConstraint('quantity > 0 and stock_before >= 0 and stock_after >= 0', name='valid_movement_balance'),
    sa.ForeignKeyConstraint(['actor_id'], ['accounts.id'], ),
    sa.ForeignKeyConstraint(['product_id'], ['products.id'], ),
    sa.ForeignKeyConstraint(['supplier_id'], ['suppliers.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_movements_actor_id'), 'movements', ['actor_id'], unique=False)
    op.create_index(op.f('ix_movements_kind'), 'movements', ['kind'], unique=False)
    op.create_index(op.f('ix_movements_product_id'), 'movements', ['product_id'], unique=False)


def downgrade():
    op.drop_index(op.f('ix_movements_product_id'), table_name='movements')
    op.drop_index(op.f('ix_movements_kind'), table_name='movements')
    op.drop_index(op.f('ix_movements_actor_id'), table_name='movements')
    op.drop_table('movements')
    op.drop_index(op.f('ix_sessions_account_id'), table_name='sessions')
    op.drop_table('sessions')
    op.drop_index(op.f('ix_products_category_id'), table_name='products')
    op.drop_index(op.f('ix_products_active'), table_name='products')
    op.drop_table('products')
    op.drop_index(op.f('ix_audit_area'), table_name='audit')
    op.drop_index(op.f('ix_audit_actor_id'), table_name='audit')
    op.drop_index(op.f('ix_audit_action'), table_name='audit')
    op.drop_table('audit')
    op.drop_table('units')
    op.drop_index(op.f('ix_suppliers_active'), table_name='suppliers')
    op.drop_table('suppliers')
    op.drop_index(op.f('ix_categories_active'), table_name='categories')
    op.drop_table('categories')
    op.drop_index('one_administrator', table_name='accounts', postgresql_where=sa.text("role = 'admin'"))
    op.drop_index(op.f('ix_accounts_active'), table_name='accounts')
    op.drop_table('accounts')

